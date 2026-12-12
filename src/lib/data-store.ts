import fs from "node:fs/promises";
import path from "node:path";
import type {
  AggregatedQuestionResponse,
  FilterFacets,
  MCQQuestion,
  ProgressData,
  PromptTemplateData,
  StudyPlan,
  SubjectKey,
  TopicAnalysisData,
  WeekData,
  WeekSummary,
} from "./types";
import { DEFAULT_PROGRESS, normalizeProgress } from "./progress-utils";
import { COLLECTIONS, CONTENT_DOCS } from "./firestore-codec";
import { readCollection, readDocument } from "./firestore-server";

const DATA_DIR = path.join(process.cwd(), "data");
const PROGRESS_PATH = path.join(DATA_DIR, "progress.json");

// Simple per-file mutex queue to prevent concurrent JSON write corruption
const writeQueues = new Map<string, Promise<void>>();

function enqueueWrite<T>(filePath: string, task: () => Promise<T>): Promise<T> {
  const prev = writeQueues.get(filePath) ?? Promise.resolve();
  const next = prev.then(task, task);
  const tail = next.then(
    () => undefined,
    () => undefined
  );
  writeQueues.set(filePath, tail);
  return next;
}

async function readJsonFile<T>(filePath: string): Promise<T> {
  const raw = await fs.readFile(filePath, "utf8");
  return JSON.parse(raw) as T;
}

async function writeJsonFile(filePath: string, data: unknown): Promise<void> {
  return enqueueWrite(filePath, async () => {
    await fs.mkdir(path.dirname(filePath), { recursive: true });
    const serialized = JSON.stringify(data, null, 2) + "\n";
    const tmpPath = `${filePath}.${Date.now()}.tmp`;
    await fs.writeFile(tmpPath, serialized, "utf8");
    try {
      await fs.rename(tmpPath, filePath);
    } catch {
      // Windows fallback if rename hits transient lock
      await fs.writeFile(filePath, serialized, "utf8");
      await fs.unlink(tmpPath).catch(() => undefined);
    }
  });
}

async function requireContent<T>(id: string): Promise<T> {
  const data = await readDocument<T>(COLLECTIONS.content, id);
  if (!data) {
    throw new Error(
      `Firestore-এ content/${id} পাওয়া যায়নি। অ্যাডমিন ড্যাশবোর্ড থেকে ডেটা সিড করুন।`
    );
  }
  return data;
}

export async function getStudyPlan(): Promise<StudyPlan> {
  return requireContent<StudyPlan>(CONTENT_DOCS.studyPlan);
}

export async function getPromptTemplate(): Promise<PromptTemplateData> {
  return requireContent<PromptTemplateData>(CONTENT_DOCS.promptTemplate);
}

export async function getTopicAnalysis(): Promise<TopicAnalysisData> {
  return requireContent<TopicAnalysisData>(CONTENT_DOCS.topicAnalysis);
}

export async function getWeek(weekNumber: number): Promise<WeekData | null> {
  if (!Number.isInteger(weekNumber) || weekNumber < 1 || weekNumber > 100) {
    return null;
  }
  return readDocument<WeekData>(COLLECTIONS.weeks, String(weekNumber));
}

export async function listAllWeeks(): Promise<WeekData[]> {
  const weeks = await readCollection<WeekData>(COLLECTIONS.weeks);
  return weeks.sort((a, b) => a.week - b.week);
}

export async function listWeekSummaries(): Promise<WeekSummary[]> {
  const weeks = await listAllWeeks();
  return weeks.map((w) => {
    const mcqCount = w.sections.reduce((acc, s) => acc + (s.mcqs?.length ?? 0), 0);
    return {
      week: w.week,
      month: w.month,
      theme: w.theme,
      title: w.title,
      status: w.status,
      focus: w.focus,
      sectionCount: w.sections.length,
      mcqCount,
      modelTestCount: w.modelTest?.questions?.length ?? 0,
      sections: w.sections.map((s) => ({
        key: s.key,
        title: s.title,
        topic: s.topic,
        mcqCount: s.mcqs?.length ?? 0,
      })),
    };
  });
}

export async function getAllQuestions(includeModelTest = true): Promise<AggregatedQuestionResponse> {
  const weeks = await listAllWeeks();
  const plan = await getStudyPlan();
  const questions: MCQQuestion[] = [];
  const topicMap = new Map<string, SubjectKey>();
  const yearSet = new Set<number>();
  const categorySet = new Set<string>(plan.examCategories);
  const orgSet = new Set<string>();
  const weekSet = new Set<number>();

  for (const w of weeks) {
    for (const s of w.sections) {
      for (const q of s.mcqs ?? []) {
        const normalized: MCQQuestion = { ...q, week: w.week, isModelTest: false };
        questions.push(normalized);
        topicMap.set(`${normalized.subject}::${normalized.topic}`, normalized.subject);
        if (normalized.year) yearSet.add(Number(normalized.year));
        if (normalized.examCategory) categorySet.add(normalized.examCategory);
        if (normalized.examOrg) orgSet.add(normalized.examOrg);
        weekSet.add(w.week);
      }
    }
    if (includeModelTest && w.modelTest?.questions) {
      for (const q of w.modelTest.questions) {
        const normalized: MCQQuestion = { ...q, week: w.week, isModelTest: true };
        questions.push(normalized);
        topicMap.set(`${normalized.subject}::${normalized.topic}`, normalized.subject);
        if (normalized.year) yearSet.add(Number(normalized.year));
        if (normalized.examCategory) categorySet.add(normalized.examCategory);
        if (normalized.examOrg) orgSet.add(normalized.examOrg);
        weekSet.add(w.week);
      }
    }
  }

  const subjects = Object.values(plan.subjectMeta).map((m) => ({
    key: m.key,
    label: m.label,
  }));

  const facets: FilterFacets = {
    subjects,
    topics: Array.from(topicMap.entries()).map(([k, subject]) => ({
      topic: k.split("::").slice(1).join("::"),
      subject,
    })),
    years: Array.from(yearSet).sort((a, b) => b - a),
    examCategories: Array.from(categorySet),
    examOrgs: Array.from(orgSet).sort((a, b) => a.localeCompare(b, "bn")),
    weeks: Array.from(weekSet).sort((a, b) => a - b),
  };

  return {
    questions,
    total: questions.length,
    facets,
  };
}

export async function getProgress(): Promise<ProgressData> {
  try {
    const data = await readJsonFile<ProgressData>(PROGRESS_PATH);
    return normalizeProgress(data);
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export async function saveProgress(progress: ProgressData): Promise<ProgressData> {
  await writeJsonFile(PROGRESS_PATH, progress);
  return progress;
}
