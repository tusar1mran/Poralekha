"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronRight, Target } from "lucide-react";
import { Skeleton } from "./PageSkeleton";
import { fetchExamSets, fetchExams, getCachedExamSets, getCachedExams } from "@/lib/exam-client";
import { toBanglaDigits } from "@/lib/format";
import type { Exam, ExamSet } from "@/lib/types";

const card = { backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" } as const;

/** One preparation page per exam organisation, like the bank preparation hub. */
export function PrepareHubClient() {
  const [exams, setExams] = useState<Exam[] | null>(() => getCachedExams() ?? null);
  const [sets, setSets] = useState<ExamSet[]>(() => getCachedExamSets() ?? []);
  const [error, setError] = useState("");

  useEffect(() => {
    Promise.all([fetchExams(), fetchExamSets()])
      .then(([e, s]) => {
        setExams(e);
        setSets(s);
      })
      .catch(() => {
        setError("তালিকা লোড করা যায়নি।");
        setExams([]);
      });
  }, []);

  return (
    <div className="space-y-6">
      <div className="rounded-lg border p-5" style={card}>
        <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
          <Target className="w-5 h-5" style={{ color: "var(--accent-text)" }} />
          <span>পরীক্ষাভিত্তিক প্রস্তুতি</span>
        </h1>
        <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
          যে পরীক্ষার জন্য প্রস্তুতি নিচ্ছেন সেটি বেছে নিন। বিগত বছরের প্রশ্ন থেকে বিষয় ও টপিক অনুযায়ী অনুশীলন, বারবার আসা
          টপিক এবং মডেল টেস্ট পাবেন।
        </p>
      </div>
      {error && <p className="text-sm text-rose-600">{error}</p>}
      {exams === null && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      )}
      {exams && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {exams.map((exam) => {
            const mine = sets.filter((s) => s.examId === exam.id);
            const qCount = mine.reduce((n, s) => n + (s.questionCount || 0), 0);
            return (
              <Link
                key={exam.id}
                href={exam.id === "bank" ? "/bank" : `/prepare/${exam.id}`}
                className="group rounded-xl border p-4 flex items-center gap-3 transition-colors hover:border-[var(--accent)]"
                style={card}
              >
                <div className="min-w-0 flex-1">
                  <div className="font-bold leading-snug">{exam.name}</div>
                  {exam.id === "bank" && (
                    <div className="text-xs mt-0.5" style={{ color: "var(--accent-text)" }}>
                      মডিউল, নোট ও মডেল টেস্টসহ বিস্তারিত প্রস্তুতি
                    </div>
                  )}
                  <div className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
                    {toBanglaDigits(mine.length)}টি পরীক্ষা • {toBanglaDigits(qCount)}টি প্রশ্ন
                  </div>
                </div>
                <ChevronRight className="w-4 h-4 shrink-0 opacity-60" />
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
