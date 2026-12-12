"use client";

import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import { getFirebaseDb } from "./firebase";
import { COLLECTIONS, decodeFromFirestore } from "./firestore-codec";
import { shuffle } from "./custom-exam";
import {
  fetchWithSessionCache,
  getCached,
  invalidateCache,
  invalidateCachePrefix,
  setCached,
} from "./session-cache";
import type { Exam, ExamSet, MCQQuestion } from "./types";

const EXAMS_KEY = "exams:list";
const EXAM_SETS_KEY = "examSets:list";
const examKey = (examId: string) => `exam:${examId}`;
const examSetKey = (setId: string) => `examSet:${setId}`;
const setQuestionsKey = (setId: string) => `examSetQuestions:${setId}`;

function db() {
  const d = getFirebaseDb();
  if (!d) throw new Error("Firebase কনফিগার করা হয়নি।");
  return d;
}

export function sortSets(sets: ExamSet[]): ExamSet[] {
  return [...sets].sort((a, b) => {
    if (a.kind !== b.kind) return a.kind === "past" ? -1 : 1;
    if (a.kind === "past") return (b.year ?? 0) - (a.year ?? 0) || a.order - b.order;
    return a.order - b.order;
  });
}

export function getCachedExams(): Exam[] | undefined {
  return getCached<Exam[]>(EXAMS_KEY);
}

export function getCachedExam(examId: string): Exam | null | undefined {
  const direct = getCached<Exam | null>(examKey(examId));
  if (direct !== undefined) return direct;
  const list = getCachedExams();
  if (list !== undefined) {
    return list.find((e) => e.id === examId) ?? null;
  }
  return undefined;
}

export function getCachedExamSets(): ExamSet[] | undefined {
  return getCached<ExamSet[]>(EXAM_SETS_KEY);
}

export function getCachedExamSet(setId: string): ExamSet | null | undefined {
  const direct = getCached<ExamSet | null>(examSetKey(setId));
  if (direct !== undefined) return direct;
  const list = getCachedExamSets();
  if (list !== undefined) {
    return list.find((s) => s.id === setId) ?? null;
  }
  return undefined;
}

export function getCachedSetQuestions(setId: string): MCQQuestion[] | undefined {
  return getCached<MCQQuestion[]>(setQuestionsKey(setId));
}

export function setCachedSetQuestions(setId: string, questions: MCQQuestion[]): void {
  setCached(setQuestionsKey(setId), questions);
}

export function invalidateExamCache(opts?: {
  examId?: string;
  setId?: string;
  all?: boolean;
}): void {
  if (!opts || opts.all) {
    invalidateCache(EXAMS_KEY);
    invalidateCache(EXAM_SETS_KEY);
    invalidateCachePrefix("exam:");
    invalidateCachePrefix("examSet:");
    invalidateCachePrefix("examSetQuestions:");
    return;
  }
  if (opts.examId) {
    invalidateCache(EXAMS_KEY);
    invalidateCache(examKey(opts.examId));
  }
  if (opts.setId) {
    invalidateCache(EXAM_SETS_KEY);
    invalidateCache(examSetKey(opts.setId));
    invalidateCache(setQuestionsKey(opts.setId));
  }
}

export async function fetchExams(force = false): Promise<Exam[]> {
  return fetchWithSessionCache(
    EXAMS_KEY,
    async () => {
      const snap = await getDocs(collection(db(), COLLECTIONS.exams));
      const exams = snap.docs
        .map((d) => decodeFromFirestore<Exam>(d.data()))
        .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, "bn"));
      for (const e of exams) {
        setCached(examKey(e.id), e);
      }
      return exams;
    },
    { force }
  );
}

export async function fetchExam(examId: string, force = false): Promise<Exam | null> {
  if (!force) {
    const hit = getCachedExam(examId);
    if (hit !== undefined) return hit;
  }
  return fetchWithSessionCache(
    examKey(examId),
    async () => {
      const snap = await getDoc(doc(db(), COLLECTIONS.exams, examId));
      return snap.exists() ? decodeFromFirestore<Exam>(snap.data()) : null;
    },
    { force }
  );
}

export async function fetchExamSets(force = false): Promise<ExamSet[]> {
  return fetchWithSessionCache(
    EXAM_SETS_KEY,
    async () => {
      const snap = await getDocs(collection(db(), COLLECTIONS.examSets));
      const sets = sortSets(snap.docs.map((d) => decodeFromFirestore<ExamSet>(d.data())));
      for (const s of sets) {
        setCached(examSetKey(s.id), s);
      }
      return sets;
    },
    { force }
  );
}

export async function fetchExamSet(setId: string, force = false): Promise<ExamSet | null> {
  if (!force) {
    const hit = getCachedExamSet(setId);
    if (hit !== undefined) return hit;
  }
  return fetchWithSessionCache(
    examSetKey(setId),
    async () => {
      const snap = await getDoc(doc(db(), COLLECTIONS.examSets, setId));
      return snap.exists() ? decodeFromFirestore<ExamSet>(snap.data()) : null;
    },
    { force }
  );
}

export async function fetchSetQuestions(setId: string, force = false): Promise<MCQQuestion[]> {
  return fetchWithSessionCache(
    setQuestionsKey(setId),
    async () => {
      const snap = await getDoc(doc(db(), COLLECTIONS.examSetQuestions, setId));
      if (!snap.exists()) return [];
      return decodeFromFirestore<{ questions: MCQQuestion[] }>(snap.data()).questions ?? [];
    },
    { force }
  );
}

/** Random questions drawn from the chosen papers. */
export async function buildRandomPool(setIds: string[], count: number): Promise<{
  questions: MCQQuestion[];
  available: number;
}> {
  const pools = await Promise.all(setIds.map((id) => fetchSetQuestions(id)));
  const all = pools.flat();
  return { questions: shuffle(all).slice(0, count), available: all.length };
}
