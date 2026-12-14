"use client";

import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentReference,
  type Firestore,
} from "firebase/firestore";
import { getFirebaseDb } from "./firebase";
import {
  COLLECTIONS,
  CONTENT_DOCS,
  decodeFromFirestore,
  encodeForFirestore,
} from "./firestore-codec";
import { examSetDisplayTitle } from "./format";
import { invalidateExamCache } from "./exam-client";
import {
  fetchWithSessionCache,
  getCached,
  invalidateCache,
  setCached,
} from "./session-cache";
import type {
  ChangelogEntry,
  Exam,
  ExamSet,
  OptionKey,
  BankModelTest,
  BankModule,
  MCQQuestion,
  QuestionReport,
  ReportReason,
  ReportStatus,
  SubjectKey,
  WeekData,
} from "./types";

function requireDb(): Firestore {
  const db = getFirebaseDb();
  if (!db) throw new Error("Firebase কনফিগার করা হয়নি।");
  return db;
}

// ---------------------------------------------------------------------------
// Admin check
// ---------------------------------------------------------------------------

// "New content available" flag
//
// Every admin write below ends by updating content/contentStatus. The Android app reads
// just that one small document to learn whether the cloud has anything new, instead of
// re-downloading or scanning collections. `contentVersion` changes on every update, so each
// device can compare it with the version it last synced.

const CONTENT_STATUS_DOC = "contentStatus";
let contentChangeSuspended = 0;
let contentChangeDirty = false;

/** Marks that the cloud content changed. Batched while inside asOneContentChange(). */
export async function markContentChanged(): Promise<void> {
  if (contentChangeSuspended > 0) {
    contentChangeDirty = true;
    return;
  }
  const db = requireDb();
  const version = Date.now();
  try {
    await setDoc(
      doc(db, COLLECTIONS.content, CONTENT_STATUS_DOC),
      {
        newContentAvailable: true,
        contentVersion: version,
        updatedAt: new Date(version).toISOString(),
      },
      { merge: true }
    );
  } catch {
    throw new Error(
      "কন্টেন্ট সেভ হয়েছে, কিন্তু 'নতুন কন্টেন্ট আছে' ফ্ল্যাগ আপডেট করা যায়নি। আবার চেষ্টা করুন।"
    );
  }
}

/** Runs several writes (e.g. a whole bundle import) and flags the change only once at the end. */
async function asOneContentChange<T>(fn: () => Promise<T>): Promise<T> {
  contentChangeSuspended += 1;
  let result: T;
  try {
    result = await fn();
  } finally {
    contentChangeSuspended -= 1;
  }
  if (contentChangeSuspended === 0 && contentChangeDirty) {
    contentChangeDirty = false;
    await markContentChanged();
  }
  return result;
}

const ADMIN_REPORTS_KEY = "admin:reports";
const ADMIN_ALL_QUESTIONS_KEY = "admin:allQuestions";
const CHANGELOG_KEY = "changelog:entries";

export function getCachedQuestionReports(): QuestionReport[] | undefined {
  return getCached<QuestionReport[]>(ADMIN_REPORTS_KEY);
}

export function getCachedAllQuestions(): EditableQuestion[] | undefined {
  return getCached<EditableQuestion[]>(ADMIN_ALL_QUESTIONS_KEY);
}

export function getCachedChangelog(): ChangelogEntry[] | undefined {
  return getCached<ChangelogEntry[]>(CHANGELOG_KEY);
}

export function setCachedChangelog(entries: ChangelogEntry[]): void {
  setCached(CHANGELOG_KEY, entries);
}

export async function checkIsAdmin(uid: string): Promise<boolean> {
  const db = getFirebaseDb();
  if (!db) return false;
  return fetchWithSessionCache(`admin:check:${uid}`, async () => {
    try {
      const snap = await getDoc(doc(db, COLLECTIONS.admins, uid));
      return snap.exists();
    } catch {
      return false;
    }
  });
}

// ---------------------------------------------------------------------------
// Question editing
// ---------------------------------------------------------------------------

/** Any question the app shows: weekly (week > 0) or bank preparation (week 0). */
export type EditableQuestion = MCQQuestion & { moduleSlug?: string };

const ID_PREFIX: Record<SubjectKey, string> = {
  bangla: "bn",
  english: "en",
  math: "ma",
  gk_and_ict: "gk",
  focus: "fc",
};

function merge(existing: EditableQuestion, updates: Partial<EditableQuestion>): EditableQuestion {
  return {
    ...existing,
    ...updates,
    id: existing.id,
    week: existing.week,
    year: updates.year !== undefined ? Number(updates.year) : existing.year,
    options: updates.options ? { ...existing.options, ...updates.options } : existing.options,
  };
}

function weekRef(db: Firestore, week: number) {
  return doc(db, COLLECTIONS.weeks, String(week));
}
function moduleRef(db: Firestore, slug: string) {
  return doc(db, COLLECTIONS.bankModules, slug);
}
function modelTestsRef(db: Firestore) {
  return doc(db, COLLECTIONS.content, CONTENT_DOCS.bankModelTests);
}

/** Applies `edit` to the question list(s) of one stored document, inside a transaction. */
async function editInDoc<T>(
  db: Firestore,
  ref: DocumentReference,
  edit: (data: T) => boolean
): Promise<boolean> {
  return runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    if (!snap.exists()) return false;
    const data = decodeFromFirestore<T>(snap.data());
    const changed = edit(data);
    if (changed) tx.set(ref, encodeForFirestore(data) as Record<string, unknown>);
    return changed;
  });
}

export async function updateQuestion(
  question: EditableQuestion,
  updates: Partial<EditableQuestion>
): Promise<EditableQuestion> {
  const db = requireDb();
  let result: EditableQuestion | null = null;

  const patchList = (list: EditableQuestion[] | undefined, isModelTest: boolean) => {
    const idx = list?.findIndex((q) => q.id === question.id) ?? -1;
    if (!list || idx === -1) return false;
    result = merge(list[idx], updates);
    if (isModelTest) result.isModelTest = true;
    list[idx] = result;
    return true;
  };

  if (question.examSetId) {
    await editInDoc<{ questions: EditableQuestion[] }>(
      db,
      examSetQuestionsRef(db, question.examSetId),
      (data) => patchList(data.questions, false)
    );
  } else if (question.week > 0) {
    await editInDoc<WeekData>(db, weekRef(db, question.week), (week) => {
      for (const s of week.sections) {
        if (patchList(s.mcqs, false)) return true;
      }
      return patchList(week.modelTest?.questions, true);
    });
  } else {
    // Bank question: first its module, then the model tests document.
    if (question.moduleSlug) {
      await editInDoc<BankModule>(db, moduleRef(db, question.moduleSlug), (m) =>
        patchList(m.mcqs as unknown as EditableQuestion[], false)
      );
    }
    if (!result) {
      const all = await getDocs(collection(db, COLLECTIONS.bankModules));
      for (const d of all.docs) {
        const done = await editInDoc<BankModule>(db, d.ref, (m) =>
          patchList(m.mcqs as unknown as EditableQuestion[], false)
        );
        if (done) break;
      }
    }
    if (!result) {
      await editInDoc<{ modelTests: BankModelTest[] }>(db, modelTestsRef(db), (data) =>
        data.modelTests.some((t) => patchList(t.questions as unknown as EditableQuestion[], true))
      );
    }
  }

  if (!result) throw new Error("প্রশ্নটি পাওয়া যায়নি।");
  invalidateCache(ADMIN_ALL_QUESTIONS_KEY);
  if (question.examSetId) invalidateExamCache({ setId: question.examSetId });
  await markContentChanged();
  return result;
}

export async function deleteQuestion(question: EditableQuestion): Promise<void> {
  const db = requireDb();
  let removed = false;

  const drop = (list: EditableQuestion[] | undefined, set: (next: EditableQuestion[]) => void) => {
    if (!list) return false;
    const next = list.filter((q) => q.id !== question.id);
    if (next.length === list.length) return false;
    set(next);
    removed = true;
    return true;
  };

  if (question.examSetId) {
    let remaining = 0;
    await editInDoc<{ questions: EditableQuestion[] }>(
      db,
      examSetQuestionsRef(db, question.examSetId),
      (data) => {
        const changed = drop(data.questions, (n) => (data.questions = n));
        remaining = data.questions.length;
        return changed;
      }
    );
    if (removed) await syncQuestionCount(db, question.examSetId, remaining);
  } else if (question.week > 0) {
    await editInDoc<WeekData>(db, weekRef(db, question.week), (week) => {
      let changed = false;
      for (const s of week.sections) {
        changed = drop(s.mcqs, (n) => (s.mcqs = n)) || changed;
      }
      if (week.modelTest) {
        changed =
          drop(week.modelTest.questions, (n) => (week.modelTest.questions = n)) || changed;
      }
      return changed;
    });
  } else {
    const all = await getDocs(collection(db, COLLECTIONS.bankModules));
    for (const d of all.docs) {
      const done = await editInDoc<BankModule>(db, d.ref, (m) =>
        drop(m.mcqs as unknown as EditableQuestion[], (n) => (m.mcqs = n as never))
      );
      if (done) break;
    }
    if (!removed) {
      await editInDoc<{ modelTests: BankModelTest[] }>(db, modelTestsRef(db), (data) => {
        let changed = false;
        for (const t of data.modelTests) {
          changed = drop(t.questions as unknown as EditableQuestion[], (n) => (t.questions = n as never)) || changed;
        }
        return changed;
      });
    }
  }

  if (!removed) throw new Error("প্রশ্নটি পাওয়া যায়নি।");
  invalidateCache(ADMIN_ALL_QUESTIONS_KEY);
  if (question.examSetId) invalidateExamCache({ setId: question.examSetId });
  await markContentChanged();
}

export async function createWeekQuestion(
  weekNumber: number,
  target: "section" | "modelTest",
  sectionKey: SubjectKey,
  input: Omit<MCQQuestion, "id" | "week">
): Promise<MCQQuestion> {
  const db = requireDb();
  const id = `w${weekNumber}-${target === "modelTest" ? "mt" : ID_PREFIX[sectionKey]}-${Date.now().toString(36)}`;
  const created: MCQQuestion = {
    ...input,
    id,
    week: weekNumber,
    subject: input.subject || sectionKey,
    year: Number.isFinite(Number(input.year)) ? Number(input.year) : new Date().getFullYear(),
    isModelTest: target === "modelTest",
  };

  const ok = await editInDoc<WeekData>(db, weekRef(db, weekNumber), (week) => {
    if (target === "modelTest") {
      week.modelTest.questions.push(created);
      return true;
    }
    const section = week.sections.find((s) => s.key === sectionKey);
    if (!section) throw new Error(`সেকশন '${sectionKey}' পাওয়া যায়নি।`);
    section.mcqs.push(created);
    return true;
  });
  if (!ok) throw new Error(`সপ্তাহ ${weekNumber} খুঁজে পাওয়া যায়নি।`);
  invalidateCache(ADMIN_ALL_QUESTIONS_KEY);
  await markContentChanged();
  return created;
}

export async function saveWeekDocument(weekNumber: number, data: WeekData): Promise<WeekData> {
  const db = requireDb();
  const normalized: WeekData = { ...data, week: weekNumber };
  await setDoc(weekRef(db, weekNumber), encodeForFirestore(normalized) as Record<string, unknown>);
  invalidateCache(ADMIN_ALL_QUESTIONS_KEY);
  setCached(`week:json:${weekNumber}`, normalized);
  await markContentChanged();
  return normalized;
}

// ---------------------------------------------------------------------------
// Question reports
// ---------------------------------------------------------------------------

export async function submitQuestionReport(input: {
  question: EditableQuestion;
  reporterUid: string;
  reporterName: string;
  reason: ReportReason;
  note: string;
}): Promise<void> {
  const db = requireDb();
  const q = input.question;
  await addDoc(collection(db, COLLECTIONS.reports), {
    questionId: q.id,
    week: q.week ?? 0,
    moduleSlug: q.moduleSlug ?? null,
    questionText: q.question.slice(0, 300),
    reason: input.reason,
    note: input.note.trim().slice(0, 1000),
    reporterUid: input.reporterUid,
    reporterName: input.reporterName.slice(0, 80),
    status: "open",
    createdAt: serverTimestamp(),
  });
  invalidateCache(ADMIN_REPORTS_KEY);
}

export async function listQuestionReports(
  status?: ReportStatus,
  force = false
): Promise<QuestionReport[]> {
  const key = status ? `${ADMIN_REPORTS_KEY}:${status}` : ADMIN_REPORTS_KEY;
  return fetchWithSessionCache(
    key,
    async () => {
      const db = requireDb();
      const base = collection(db, COLLECTIONS.reports);
      const q = status
        ? query(base, where("status", "==", status))
        : query(base, orderBy("createdAt", "desc"));
      const snap = await getDocs(q);
      const rows = snap.docs.map((d) => {
        const data = d.data();
        return {
          ...data,
          id: d.id,
          createdAt: data.createdAt?.toMillis?.() ?? 0,
        } as QuestionReport;
      });
      return rows.sort((a, b) => b.createdAt - a.createdAt);
    },
    { force }
  );
}

export async function setReportStatus(
  reportId: string,
  status: ReportStatus,
  adminNote?: string
): Promise<void> {
  const db = requireDb();
  await updateDoc(doc(db, COLLECTIONS.reports, reportId), {
    status,
    adminNote: adminNote ?? "",
    resolvedAt: status === "open" ? null : serverTimestamp(),
  });
  invalidateCache(ADMIN_REPORTS_KEY);
}

export async function deleteReport(reportId: string): Promise<void> {
  const db = requireDb();
  await deleteDoc(doc(db, COLLECTIONS.reports, reportId));
  invalidateCache(ADMIN_REPORTS_KEY);
}

// ---------------------------------------------------------------------------
// Question lookup for the dashboard (all weekly + bank questions)
// ---------------------------------------------------------------------------

export async function fetchAllQuestions(force = false): Promise<EditableQuestion[]> {
  return fetchWithSessionCache(
    ADMIN_ALL_QUESTIONS_KEY,
    async () => {
      const db = requireDb();
      const out: EditableQuestion[] = [];
      const weeks = await getDocs(collection(db, COLLECTIONS.weeks));
      for (const d of weeks.docs) {
        const w = decodeFromFirestore<WeekData>(d.data());
        for (const s of w.sections) {
          for (const q of s.mcqs ?? []) out.push({ ...q, week: w.week, isModelTest: false });
        }
        for (const q of w.modelTest?.questions ?? []) out.push({ ...q, week: w.week, isModelTest: true });
      }
      const modules = await getDocs(collection(db, COLLECTIONS.bankModules));
      for (const d of modules.docs) {
        const m = decodeFromFirestore<BankModule>(d.data());
        for (const q of m.mcqs ?? []) {
          out.push({ ...(q as unknown as EditableQuestion), week: 0, moduleSlug: q.moduleSlug ?? m.slug });
        }
      }
      const mt = await getDoc(modelTestsRef(db));
      if (mt.exists()) {
        const data = decodeFromFirestore<{ modelTests: BankModelTest[] }>(mt.data());
        for (const t of data.modelTests ?? []) {
          for (const q of t.questions ?? []) {
            out.push({ ...(q as unknown as EditableQuestion), week: 0, isModelTest: true });
          }
        }
      }
      return out;
    },
    { force }
  );
}

// ---------------------------------------------------------------------------
// Exam-wise question bank (exams, papers, their questions)
// ---------------------------------------------------------------------------

function examSetRef(db: Firestore, setId: string) {
  return doc(db, COLLECTIONS.examSets, setId);
}
function examSetQuestionsRef(db: Firestore, setId: string) {
  return doc(db, COLLECTIONS.examSetQuestions, setId);
}

export function slugify(input: string): string {
  const s = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return s || `x${Date.now().toString(36)}`;
}

/** Keeps `examSets/{id}.questionCount` equal to the stored question list. */
async function syncQuestionCount(db: Firestore, setId: string, count: number) {
  await updateDoc(examSetRef(db, setId), { questionCount: count });
}

export async function saveExam(exam: Exam): Promise<void> {
  const db = requireDb();
  await setDoc(doc(db, COLLECTIONS.exams, exam.id), encodeForFirestore(exam) as Record<string, unknown>);
  invalidateExamCache({ examId: exam.id });
  await markContentChanged();
}

export async function saveExamSet(set: ExamSet): Promise<void> {
  const db = requireDb();
  const normalized: ExamSet =
    set.kind === "past" && set.year
      ? { ...set, title: examSetDisplayTitle({ title: set.title.trim(), year: set.year }) }
      : { ...set, title: set.title.trim() };
  const ref = examSetRef(db, normalized.id);
  const existing = await getDoc(ref);
  await setDoc(ref, encodeForFirestore(normalized) as Record<string, unknown>);
  if (!existing.exists()) {
    await setDoc(examSetQuestionsRef(db, normalized.id), { questions: [] });
  }
  invalidateExamCache({ examId: normalized.examId, setId: normalized.id });
  await markContentChanged();
}

export async function deleteExamSet(setId: string): Promise<void> {
  const db = requireDb();
  await deleteDoc(examSetQuestionsRef(db, setId));
  await deleteDoc(examSetRef(db, setId));
  invalidateExamCache({ setId, all: true });
  await markContentChanged();
}

const OPTION_KEYS_ALL = ["ক", "খ", "গ", "ঘ"] as const;
const LATIN_TO_BN: Record<string, OptionKey> = {
  a: "ক", b: "খ", c: "গ", d: "ঘ", "1": "ক", "2": "খ", "3": "গ", "4": "ঘ",
};

/** Accepts the loose shapes people paste in; returns a clean question or an error message. */
export function normalizeImportedQuestion(
  raw: unknown,
  ctx: { exam: Pick<Exam, "name" | "shortName">; set: Pick<ExamSet, "id" | "year">; index: number }
): { question?: MCQQuestion; error?: string } {
  const r = raw as Record<string, unknown>;
  const label = `প্রশ্ন ${ctx.index + 1}`;
  if (!r || typeof r !== "object") return { error: `${label}: অবৈধ ফরম্যাট` };
  const text = String(r.question ?? "").trim();
  if (!text) return { error: `${label}: question খালি` };

  const rawOpts = r.options;
  let opts: string[] = [];
  if (Array.isArray(rawOpts)) opts = rawOpts.map((o) => String(o ?? "").trim());
  else if (rawOpts && typeof rawOpts === "object") {
    const o = rawOpts as Record<string, unknown>;
    const latin = ["a", "b", "c", "d"];
    opts = OPTION_KEYS_ALL.map((k, i) => String(o[k] ?? o[latin[i]] ?? o[latin[i].toUpperCase()] ?? "").trim());
  }
  if (opts.length !== 4 || opts.some((o) => !o)) return { error: `${label}: ঠিক ৪টি অপশন লাগবে` };

  const ansRaw = String(r.correctAnswer ?? "").trim();
  const ans: OptionKey | undefined = (OPTION_KEYS_ALL as readonly string[]).includes(ansRaw)
    ? (ansRaw as OptionKey)
    : LATIN_TO_BN[ansRaw.toLowerCase()];
  if (!ans) return { error: `${label}: correctAnswer ক/খ/গ/ঘ (বা A-D) হতে হবে` };

  const subjectRaw = String(r.subject ?? "gk_and_ict");
  const subject = (["bangla", "english", "math", "gk_and_ict", "focus"].includes(subjectRaw)
    ? subjectRaw
    : "gk_and_ict") as SubjectKey;

  return {
    question: {
      id: `${ctx.set.id}-${Date.now().toString(36)}-${ctx.index}`,
      week: 0,
      subject,
      topic: String(r.topic ?? "সাধারণ").trim() || "সাধারণ",
      question: text,
      options: { ক: opts[0], খ: opts[1], গ: opts[2], ঘ: opts[3] },
      correctAnswer: ans,
      explanation: String(r.explanation ?? "").trim(),
      examOrg: ctx.exam.name,
      examCategory: ctx.exam.shortName || ctx.exam.name,
      year: ctx.set.year ?? 0,
      subtopic: r.subtopic ? String(r.subtopic) : undefined,
      source: r.source ? String(r.source) : undefined,
      examSetId: ctx.set.id,
    },
  };
}

/** Appends questions to a paper, skipping ones whose text is already there. */
export async function addQuestionsToSet(
  exam: Exam,
  set: ExamSet,
  rawQuestions: unknown[]
): Promise<{ added: number; skipped: number; errors: string[]; created: MCQQuestion[] }> {
  const db = requireDb();
  const errors: string[] = [];
  let created: MCQQuestion[] = [];
  const fresh: MCQQuestion[] = [];
  rawQuestions.forEach((raw, index) => {
    const { question, error } = normalizeImportedQuestion(raw, { exam, set, index });
    if (error) errors.push(error);
    else if (question) fresh.push(question);
  });

  let added = 0;
  let skipped = 0;
  let total = 0;
  const ref = examSetQuestionsRef(db, set.id);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const current: MCQQuestion[] = snap.exists()
      ? decodeFromFirestore<{ questions: MCQQuestion[] }>(snap.data()).questions ?? []
      : [];
    for (const q of current) {
      if (set.year && q.year !== set.year) q.year = set.year;
      if (!q.examOrg) q.examOrg = exam.name;
    }
    const seen = new Set(current.map((q) => q.question.trim()));
    added = 0;
    skipped = 0;
    created = [];
    for (const q of fresh) {
      if (seen.has(q.question.trim())) skipped += 1;
      else {
        seen.add(q.question.trim());
        current.push(q);
        created.push(q);
        added += 1;
      }
    }
    total = current.length;
    tx.set(ref, encodeForFirestore({ questions: current }) as Record<string, unknown>);
  });
  await syncQuestionCount(db, set.id, total);
  invalidateExamCache({ examId: exam.id, setId: set.id });
  await markContentChanged();
  return { added, skipped, errors, created };
}

/** Adds one question to a paper and returns it. */
export async function createExamQuestion(
  exam: Exam,
  set: ExamSet,
  input: Omit<MCQQuestion, "id" | "week">
): Promise<MCQQuestion> {
  const res = await addQuestionsToSet(exam, set, [input]);
  if (res.errors.length) throw new Error(res.errors[0]);
  if (res.created.length === 0) throw new Error("এই প্রশ্নটি ইতিমধ্যে এই সেটে আছে।");
  return res.created[0];
}

export interface ExamBundle {
  exam: Partial<Exam> & { name: string };
  sets: (Partial<ExamSet> & {
    title: string;
    questions?: unknown[];
  })[];
}

/** Creates or updates an exam and its papers (with questions) from one pasted JSON bundle. */
export interface ImportProgress {
  /** 0-based index of the paper inside this bundle */
  index: number;
  total: number;
  title: string;
  questions: number;
  /** false when the paper starts, true once it has been written */
  done: boolean;
}

export async function importExamBundle(
  bundle: ExamBundle,
  existingExams: Exam[],
  onProgress?: (p: ImportProgress) => void
): Promise<{ examId: string; sets: number; added: number; skipped: number; errors: string[] }> {
  // One flag update for the whole import, not one per paper.
  return asOneContentChange(() => importExamBundleInner(bundle, existingExams, onProgress));
}

async function importExamBundleInner(
  bundle: ExamBundle,
  existingExams: Exam[],
  onProgress?: (p: ImportProgress) => void
): Promise<{ examId: string; sets: number; added: number; skipped: number; errors: string[] }> {
  const examId = bundle.exam.id?.trim() || slugify(bundle.exam.shortName || bundle.exam.name);
  const prev = existingExams.find((e) => e.id === examId);
  const exam: Exam = {
    id: examId,
    name: bundle.exam.name,
    shortName: bundle.exam.shortName || prev?.shortName || bundle.exam.name,
    description: bundle.exam.description ?? prev?.description ?? "",
    order: bundle.exam.order ?? prev?.order ?? existingExams.length + 1,
    negativeMark: bundle.exam.negativeMark ?? prev?.negativeMark ?? 0.5,
  };
  await saveExam(exam);

  const db = requireDb();
  if (examId !== "example" && existingExams.some((e) => e.id === "example")) {
    try {
      await deleteDoc(examSetQuestionsRef(db, "example-2024"));
      await deleteDoc(examSetRef(db, "example-2024"));
      await deleteDoc(doc(db, COLLECTIONS.exams, "example"));
    } catch {
      // ignore cleanup failures
    }
  }
  let added = 0;
  let skipped = 0;
  const errors: string[] = [];
  const sets = bundle.sets ?? [];
  const processSet = async (s: (typeof sets)[number], index: number) => {
    const progressBase = {
      index,
      total: sets.length,
      title: s.title,
      questions: s.questions?.length ?? 0,
    };
    onProgress?.({ ...progressBase, done: false });
    const kind = s.kind === "model" ? "model" : "past";
    const year = kind === "past" ? Number(s.year) || null : null;
    const id = s.id?.trim() || slugify(`${examId}-${kind === "past" ? year ?? s.title : s.title}`);
    const prevSet = await getDoc(examSetRef(db, id));
    const set: ExamSet = {
      id,
      examId,
      title: s.title,
      year,
      kind,
      durationMinutes: s.durationMinutes ?? 60,
      totalMarks: s.totalMarks ?? (s.questions?.length ?? 0),
      negativeMark: s.negativeMark ?? exam.negativeMark,
      questionCount: prevSet.exists() ? (prevSet.data().questionCount ?? 0) : 0,
      order: s.order ?? index + 1,
    };
    await saveExamSet(set);
    if (s.questions?.length) {
      const res = await addQuestionsToSet(exam, set, s.questions);
      added += res.added;
      skipped += res.skipped;
      errors.push(...res.errors.map((e) => `${set.title}: ${e}`));
    }
    onProgress?.({ ...progressBase, done: true });
  };

  // Papers are independent documents, so write several at once instead of one by one.
  const CONCURRENCY = 6;
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(CONCURRENCY, sets.length) }, async () => {
      while (next < sets.length) {
        const i = next;
        next += 1;
        await processSet(sets[i], i);
      }
    })
  );
  invalidateExamCache({ all: true });
  return { examId, sets: bundle.sets?.length ?? 0, added, skipped, errors };
}

// ---------------------------------------------------------------------------
// Changelog (Settings > আপডেট). One document: content/changelog = { entries: [...] }
// ---------------------------------------------------------------------------

function changelogRef(db: Firestore) {
  return doc(db, COLLECTIONS.content, "changelog");
}

export function sortChangelog(entries: ChangelogEntry[]): ChangelogEntry[] {
  return [...entries].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
}

export async function fetchChangelog(force = false): Promise<ChangelogEntry[]> {
  return fetchWithSessionCache(
    CHANGELOG_KEY,
    async () => {
      const snap = await getDoc(changelogRef(requireDb()));
      if (!snap.exists()) return [];
      const data = decodeFromFirestore<{ entries?: ChangelogEntry[] }>(snap.data());
      return sortChangelog(data.entries ?? []);
    },
    { force }
  );
}

async function mutateChangelog(edit: (entries: ChangelogEntry[]) => ChangelogEntry[]) {
  const db = requireDb();
  const ref = changelogRef(db);
  await runTransaction(db, async (tx) => {
    const snap = await tx.get(ref);
    const current = snap.exists()
      ? (decodeFromFirestore<{ entries?: ChangelogEntry[] }>(snap.data()).entries ?? [])
      : [];
    tx.set(ref, encodeForFirestore({ entries: edit(current) }) as Record<string, unknown>);
  });
  invalidateCache(CHANGELOG_KEY);
  await markContentChanged();
}

export async function saveChangelogEntry(entry: ChangelogEntry): Promise<void> {
  await mutateChangelog((list) => {
    const i = list.findIndex((e) => e.id === entry.id);
    if (i === -1) return [...list, entry];
    const next = [...list];
    next[i] = entry;
    return next;
  });
}

export async function deleteChangelogEntry(id: string): Promise<void> {
  await mutateChangelog((list) => list.filter((e) => e.id !== id));
}

export async function addChangelogEntries(entries: ChangelogEntry[]): Promise<void> {
  await mutateChangelog((list) => {
    const have = new Set(list.map((e) => e.id));
    return [...list, ...entries.filter((e) => !have.has(e.id))];
  });
}
