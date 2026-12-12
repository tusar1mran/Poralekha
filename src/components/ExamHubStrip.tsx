"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Folder, GraduationCap, Plus, Upload } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { ExamImportModal } from "./ExamImportModal";
import { Skeleton } from "./PageSkeleton";
import { ViewToggle, useViewMode } from "./ViewToggle";
import {
  fetchExamSets,
  fetchExams,
  getCachedExamSets,
  getCachedExams,
} from "@/lib/exam-client";
import { toBanglaDigits } from "@/lib/format";
import type { Exam, ExamSet } from "@/lib/types";

const card = { backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" } as const;

/** "Pick an exam" cards shown at the top of the question bank. */
export function ExamHubStrip() {
  const { isAdmin } = useAuth();
  const [exams, setExams] = useState<Exam[] | null>(() => getCachedExams() ?? null);
  const [sets, setSets] = useState<ExamSet[]>(() => getCachedExamSets() ?? []);
  const [error, setError] = useState("");
  const [importOpen, setImportOpen] = useState(false);
  const [view, setView] = useViewMode();

  const load = useCallback(async (force = false) => {
    try {
      const [e, s] = await Promise.all([fetchExams(force), fetchExamSets(force)]);
      setExams(e);
      setSets(s);
    } catch {
      setError("পরীক্ষার তালিকা লোড করা যায়নি।");
      setExams([]);
    }
  }, []);

  useEffect(() => {
    const cachedExams = getCachedExams();
    const cachedSets = getCachedExamSets();
    if (cachedExams !== undefined && cachedSets !== undefined) {
      setExams(cachedExams);
      setSets(cachedSets);
      return;
    }
    void load();
  }, [load]);

  if (exams && exams.length === 0 && !isAdmin) return null;

  return (
    <section className="rounded-lg border p-4 sm:p-5 space-y-4" style={card}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg sm:text-xl font-bold flex items-center gap-2">
            <GraduationCap className="w-5 h-5" style={{ color: "var(--accent-text)" }} />
            পরীক্ষা অনুযায়ী প্রশ্ন
          </h2>
          <p className="text-sm mt-0.5" style={{ color: "var(--text-secondary)" }}>
            পরীক্ষা বেছে নিয়ে বছরভিত্তিক প্রশ্ন পড়ুন, প্র্যাকটিস করুন বা মডেল টেস্ট দিন।
          </p>
        </div>
        <div className="flex items-center gap-2">
          <ViewToggle mode={view} onChange={setView} />
          {isAdmin && (
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs sm:text-sm font-semibold text-white cursor-pointer"
            style={{ backgroundColor: "var(--accent)" }}
          >
            <Upload className="w-4 h-4" /> পরীক্ষা / প্রশ্ন ইমপোর্ট
          </button>
          )}
        </div>
      </div>

      {exams === null && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      )}
      {error && <p className="text-sm text-rose-600">{error}</p>}
      {exams && exams.length === 0 && isAdmin && (
        <p className="text-sm flex items-center gap-1.5" style={{ color: "var(--text-secondary)" }}>
          <Plus className="w-4 h-4" /> এখনো কোনো পরীক্ষা নেই। উপরের বাটন থেকে JSON ইমপোর্ট করে শুরু করুন।
        </p>
      )}

      {exams && exams.length > 0 && (
        <div
          className={
            view === "grid" ? "grid gap-3 grid-cols-2 sm:grid-cols-3 lg:grid-cols-4" : "space-y-2"
          }
        >
          {exams.map((exam) => {
            const mine = sets.filter((s) => s.examId === exam.id);
            const qCount = mine.reduce((n, s) => n + (s.questionCount || 0), 0);
            return (
              <Link
                key={exam.id}
                href={`/questions/exam/${exam.id}`}
                className={
                  view === "grid"
                    ? "group rounded-xl border p-4 flex flex-col items-center text-center gap-2 transition-colors hover:border-[var(--accent)]"
                    : "group rounded-lg border px-3.5 py-3 flex items-center gap-3 transition-colors hover:border-[var(--accent)]"
                }
                style={card}
              >
                <Folder
                  className={
                    view === "grid"
                      ? "w-14 h-14 group-hover:scale-105 transition-transform"
                      : "w-8 h-8 shrink-0"
                  }
                  strokeWidth={1.4}
                  style={{ color: "var(--accent)", fill: "var(--accent-soft)" }}
                />
                <div className={view === "grid" ? "flex flex-col gap-1" : "min-w-0 flex-1"}>
                  <span className="font-bold text-sm sm:text-base leading-snug">{exam.name}</span>
                  <span className="block text-xs" style={{ color: "var(--text-muted)" }}>
                    {toBanglaDigits(mine.length)}টি পরীক্ষা • {toBanglaDigits(qCount)}টি প্রশ্ন
                  </span>
                </div>
                {view === "list" && <ChevronRight className="w-4 h-4 shrink-0 opacity-60" />}
              </Link>
            );
          })}
        </div>
      )}

      {importOpen && (
        <ExamImportModal
          exams={exams ?? []}
          onClose={() => setImportOpen(false)}
          onDone={() => void load(true)}
        />
      )}
    </section>
  );
}
