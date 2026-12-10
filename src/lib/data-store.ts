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
  UserSettings,
  WeekData,
  WeekSummary,
} from "./types";

const DATA_DIR = path.join(process.cwd(), "data");
const WEEKS_DIR = path.join(DATA_DIR, "weeks");
const STUDY_PLAN_PATH = path.join(DATA_DIR, "study-plan.json");
const PROMPT_TEMPLATE_PATH = path.join(DATA_DIR, "prompt-template.json");
const PROGRESS_PATH = path.join(DATA_DIR, "progress.json");
const ANALYSIS_PATH = path.join(DATA_DIR, "topic-analysis.json");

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

function weekFilePath(weekNumber: number): string {
  const padded = String(weekNumber).padStart(2, "0");
  return path.join(WEEKS_DIR, `week-${padded}.json`);
}

export async function getStudyPlan(): Promise<StudyPlan> {
  return readJsonFile<StudyPlan>(STUDY_PLAN_PATH);
}

export async function getPromptTemplate(): Promise<PromptTemplateData> {
  return readJsonFile<PromptTemplateData>(PROMPT_TEMPLATE_PATH);
}

export async function getTopicAnalysis(): Promise<TopicAnalysisData> {
  return readJsonFile<TopicAnalysisData>(ANALYSIS_PATH);
}

export async function getWeek(weekNumber: number): Promise<WeekData | null> {
  if (!Number.isInteger(weekNumber) || weekNumber < 1 || weekNumber > 100) {
    return null;
  }
  try {
    return await readJsonFile<WeekData>(weekFilePath(weekNumber));
  } catch {
    return null;
  }
}

export async function saveWeek(weekNumber: number, data: WeekData): Promise<WeekData> {
  const normalized: WeekData = {
    ...data,
    week: weekNumber,
  };
  await writeJsonFile(weekFilePath(weekNumber), normalized);
  return normalized;
}

export async function listAllWeeks(): Promise<WeekData[]> {
  let entries: string[] = [];
  try {
    entries = await fs.readdir(WEEKS_DIR);
  } catch {
    return [];
  }
  const jsonFiles = entries.filter((f) => /^week-\d+\.json$/i.test(f)).sort();
  const weeks = await Promise.all(
    jsonFiles.map((f) => readJsonFile<WeekData>(path.join(WEEKS_DIR, f)))
  );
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

export async function addQuestion(
  weekNumber: number,
  target: "section" | "modelTest",
  sectionKey: SubjectKey,
  questionInput: Omit<MCQQuestion, "id" | "week"> & { id?: string }
): Promise<MCQQuestion> {
  const weekData = await getWeek(weekNumber);
  if (!weekData) {
    throw new Error(`সপ্তাহ ${weekNumber} খুঁজে পাওয়া যায়নি।`);
  }

  const prefixMap: Record<SubjectKey, string> = {
    bangla: "bn",
    english: "en",
    math: "ma",
    gk_and_ict: "gk",
    focus: "fc",
  };

  const generatedId =
    questionInput.id?.trim() ||
    `w${weekNumber}-${target === "modelTest" ? "mt" : prefixMap[sectionKey]}-${Date.now().toString(36)}`;

  const newQuestion: MCQQuestion = {
    ...questionInput,
    id: generatedId,
    week: weekNumber,
    subject: questionInput.subject || sectionKey,
    year: Number(questionInput.year) || new Date().getFullYear(),
    isModelTest: target === "modelTest",
  };

  if (target === "modelTest") {
    weekData.modelTest.questions.push(newQuestion);
  } else {
    const section = weekData.sections.find((s) => s.key === sectionKey);
    if (!section) {
      throw new Error(`সেকশন '${sectionKey}' পাওয়া যায়নি।`);
    }
    section.mcqs.push(newQuestion);
  }

  await saveWeek(weekNumber, weekData);
  return newQuestion;
}

export async function updateQuestion(
  weekNumber: number,
  questionId: string,
  updates: Partial<MCQQuestion>
): Promise<MCQQuestion | null> {
  const weekData = await getWeek(weekNumber);
  if (!weekData) return null;

  let updatedQuestion: MCQQuestion | null = null;

  for (const section of weekData.sections) {
    const idx = section.mcqs.findIndex((q) => q.id === questionId);
    if (idx !== -1) {
      const existing = section.mcqs[idx];
      updatedQuestion = {
        ...existing,
        ...updates,
        id: existing.id,
        week: weekNumber,
        year: updates.year !== undefined ? Number(updates.year) : existing.year,
        options: updates.options ? { ...existing.options, ...updates.options } : existing.options,
      };
      section.mcqs[idx] = updatedQuestion;
      break;
    }
  }

  if (!updatedQuestion && weekData.modelTest?.questions) {
    const mtIdx = weekData.modelTest.questions.findIndex((q) => q.id === questionId);
    if (mtIdx !== -1) {
      const existing = weekData.modelTest.questions[mtIdx];
      updatedQuestion = {
        ...existing,
        ...updates,
        id: existing.id,
        week: weekNumber,
        year: updates.year !== undefined ? Number(updates.year) : existing.year,
        options: updates.options ? { ...existing.options, ...updates.options } : existing.options,
        isModelTest: true,
      };
      weekData.modelTest.questions[mtIdx] = updatedQuestion;
    }
  }

  if (!updatedQuestion) return null;

  await saveWeek(weekNumber, weekData);
  return updatedQuestion;
}

export async function deleteQuestion(weekNumber: number, questionId: string): Promise<boolean> {
  const weekData = await getWeek(weekNumber);
  if (!weekData) return false;

  let removed = false;

  for (const section of weekData.sections) {
    const before = section.mcqs.length;
    section.mcqs = section.mcqs.filter((q) => q.id !== questionId);
    if (section.mcqs.length !== before) {
      removed = true;
    }
  }

  if (weekData.modelTest?.questions) {
    const before = weekData.modelTest.questions.length;
    weekData.modelTest.questions = weekData.modelTest.questions.filter((q) => q.id !== questionId);
    if (weekData.modelTest.questions.length !== before) {
      removed = true;
    }
  }

  if (!removed) return false;
  await saveWeek(weekNumber, weekData);
  return true;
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

const DEFAULT_SETTINGS: UserSettings = {
  theme: "light",
  fontSize: "md",
  fontFamily: "noto-serif",
  layoutWidth: "comfortable",
  dashboardLayout: "grid",
  optionColumns: 2,
  showAnswersByDefault: true,
  autoMarkAsRead: true,
};

const DEFAULT_PROGRESS: ProgressData = {
  topics: {},
  weeks: {},
  bookmarks: [],
  modelTestAttempts: [],
  typingLogs: [],
  settings: DEFAULT_SETTINGS,
  bankModules: {},
  bankChecklist: {},
  bankTestAttempts: [],
  analysisCompleted: {},
};

export async function getProgress(): Promise<ProgressData> {
  try {
    const data = await readJsonFile<ProgressData>(PROGRESS_PATH);
    return {
      ...DEFAULT_PROGRESS,
      ...data,
      bankModules: data.bankModules ?? {},
      bankChecklist: data.bankChecklist ?? {},
      bankTestAttempts: data.bankTestAttempts ?? [],
      analysisCompleted: data.analysisCompleted ?? {},
      settings: {
        ...DEFAULT_SETTINGS,
        ...(data.settings ?? {}),
      },
    };
  } catch {
    return DEFAULT_PROGRESS;
  }
}

export async function saveProgress(progress: ProgressData): Promise<ProgressData> {
  await writeJsonFile(PROGRESS_PATH, progress);
  return progress;
}
