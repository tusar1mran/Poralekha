import type {
  AnySubjectKey,
  BankMCQQuestion,
  CustomTestSubjectResult,
  MCQQuestion,
  OptionKey,
} from "./types";

export type ExamQuestion = MCQQuestion | BankMCQQuestion;
export type ExamSource = "govt" | "bank" | "all";
export type ExamOrder = "mixed" | "grouped";

export const GOVT_SUBJECTS: AnySubjectKey[] = ["bangla", "english", "math", "gk_and_ict", "focus"];
export const BANK_SUBJECTS: AnySubjectKey[] = [
  "banking_economy",
  "bank_math",
  "bank_english",
  "analytical",
  "bank_ict",
  "bank_bangla",
  "written_viva",
];

export const ACTIVE_EXAM_STORAGE_KEY = "poralekha_custom_exam_active";

/** A running exam. Stored in localStorage so a reload or app switch does not lose it. */
export interface ExamSession {
  id: string;
  title: string;
  questionIds: string[];
  answers: Record<string, OptionKey>;
  flagged: string[];
  index: number;
  startedAt: number;
  /** Seconds allowed; null means no timer. */
  timeLimitSeconds: number | null;
  negativeMark: number;
}

export interface ExamScore {
  correct: number;
  wrong: number;
  unanswered: number;
  finalScore: number;
  percentage: number;
  total: number;
  breakdown: CustomTestSubjectResult[];
}

export function shuffle<T>(items: readonly T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function sourceSubjects(source: ExamSource): AnySubjectKey[] {
  if (source === "govt") return GOVT_SUBJECTS;
  if (source === "bank") return BANK_SUBJECTS;
  return [...GOVT_SUBJECTS, ...BANK_SUBJECTS];
}

/**
 * Splits `total` across `keys` as evenly as possible without exceeding each key's cap.
 * Remainders go to the earlier keys. If the caps cannot hold `total`, everything fills up.
 */
export function distributeEvenly(
  total: number,
  keys: string[],
  caps: Record<string, number>
): Record<string, number> {
  const result: Record<string, number> = {};
  for (const key of keys) result[key] = 0;

  let remaining = Math.max(0, Math.floor(total));
  let progressed = true;
  while (remaining > 0 && progressed) {
    progressed = false;
    for (const key of keys) {
      if (remaining === 0) break;
      if (result[key] < (caps[key] ?? 0)) {
        result[key] += 1;
        remaining -= 1;
        progressed = true;
      }
    }
  }
  return result;
}

/** Picks `counts[subject]` random questions per subject, then orders them. */
export function pickQuestions(
  pool: Map<string, ExamQuestion[]>,
  counts: Record<string, number>,
  order: ExamOrder
): ExamQuestion[] {
  const groups: ExamQuestion[][] = [];
  for (const [subject, count] of Object.entries(counts)) {
    if (count <= 0) continue;
    groups.push(shuffle(pool.get(subject) ?? []).slice(0, count));
  }
  return order === "grouped" ? groups.flat() : shuffle(groups.flat());
}

export function scoreExam(
  questions: ExamQuestion[],
  answers: Record<string, OptionKey>,
  negativeMark: number
): ExamScore {
  let correct = 0;
  let wrong = 0;
  let unanswered = 0;
  const bySubject = new Map<AnySubjectKey, CustomTestSubjectResult>();

  for (const q of questions) {
    const row =
      bySubject.get(q.subject) ?? { subject: q.subject, total: 0, correct: 0, wrong: 0 };
    row.total += 1;
    const chosen = answers[q.id];
    if (!chosen) {
      unanswered += 1;
    } else if (chosen === q.correctAnswer) {
      correct += 1;
      row.correct += 1;
    } else {
      wrong += 1;
      row.wrong += 1;
    }
    bySubject.set(q.subject, row);
  }

  const total = questions.length;
  const finalScore = Math.max(0, Math.round((correct - wrong * negativeMark) * 100) / 100);
  const percentage = total > 0 ? Math.round((finalScore / total) * 100) : 0;

  return {
    correct,
    wrong,
    unanswered,
    finalScore,
    percentage,
    total,
    breakdown: Array.from(bySubject.values()),
  };
}

export function readActiveSession(): ExamSession | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(ACTIVE_EXAM_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ExamSession;
    if (!parsed || !Array.isArray(parsed.questionIds) || parsed.questionIds.length === 0) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeActiveSession(session: ExamSession | null): void {
  if (typeof window === "undefined") return;
  try {
    if (session) {
      window.localStorage.setItem(ACTIVE_EXAM_STORAGE_KEY, JSON.stringify(session));
    } else {
      window.localStorage.removeItem(ACTIVE_EXAM_STORAGE_KEY);
    }
  } catch {
    // storage unavailable: the exam still works, it just cannot be resumed after a reload
  }
}

export function formatClock(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const mm = String(mins).padStart(2, "0");
  const ss = String(secs).padStart(2, "0");
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}
