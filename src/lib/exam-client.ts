"use client";

import { collection, doc, getDoc, getDocs } from "firebase/firestore";
import { getFirebaseDb } from "./firebase";
import { COLLECTIONS, decodeFromFirestore } from "./firestore-codec";
import { shuffle } from "./custom-exam";
import type { Exam, ExamSet, MCQQuestion } from "./types";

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

export async function fetchExams(): Promise<Exam[]> {
  const snap = await getDocs(collection(db(), COLLECTIONS.exams));
  return snap.docs
    .map((d) => decodeFromFirestore<Exam>(d.data()))
    .sort((a, b) => a.order - b.order || a.name.localeCompare(b.name, "bn"));
}

export async function fetchExam(examId: string): Promise<Exam | null> {
  const snap = await getDoc(doc(db(), COLLECTIONS.exams, examId));
  return snap.exists() ? decodeFromFirestore<Exam>(snap.data()) : null;
}

export async function fetchExamSets(): Promise<ExamSet[]> {
  const snap = await getDocs(collection(db(), COLLECTIONS.examSets));
  return sortSets(snap.docs.map((d) => decodeFromFirestore<ExamSet>(d.data())));
}

export async function fetchExamSet(setId: string): Promise<ExamSet | null> {
  const snap = await getDoc(doc(db(), COLLECTIONS.examSets, setId));
  return snap.exists() ? decodeFromFirestore<ExamSet>(snap.data()) : null;
}

export async function fetchSetQuestions(setId: string): Promise<MCQQuestion[]> {
  const snap = await getDoc(doc(db(), COLLECTIONS.examSetQuestions, setId));
  if (!snap.exists()) return [];
  return decodeFromFirestore<{ questions: MCQQuestion[] }>(snap.data()).questions ?? [];
}

/** Random questions drawn from the chosen papers. */
export async function buildRandomPool(setIds: string[], count: number): Promise<{
  questions: MCQQuestion[];
  available: number;
}> {
  const pools = await Promise.all(setIds.map(fetchSetQuestions));
  const all = pools.flat();
  return { questions: shuffle(all).slice(0, count), available: all.length };
}
