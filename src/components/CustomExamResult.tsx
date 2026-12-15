"use client";

import { Award, CheckCircle2, RotateCcw, SlidersHorizontal, XCircle } from "lucide-react";
import Link from "next/link";
import { useMemo, useState } from "react";
import { formatClock, type ExamQuestion } from "@/lib/custom-exam";
import { getSubjectLabel, toBanglaDigits } from "@/lib/format";
import type { CustomTestAttempt, OptionKey } from "@/lib/types";

const OPTION_KEYS: OptionKey[] = ["ক", "খ", "গ", "ঘ"];

type ReviewFilter = "all" | "wrong" | "unanswered" | "correct";

function formatScore(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return toBanglaDigits(String(rounded));
}

export function CustomExamResult({
  attempt,
  questions,
  answers,
  savedToCloud,
  onRetrySame,
  onRetryWrong,
  onNewSetup,
}: {
  attempt: CustomTestAttempt;
  questions: ExamQuestion[];
  answers: Record<string, OptionKey>;
  savedToCloud: boolean;
  onRetrySame: () => void;
  onRetryWrong: (wrongQuestions: ExamQuestion[]) => void;
  onNewSetup: () => void;
}) {
  const [filter, setFilter] = useState<ReviewFilter>("all");

  const statusOf = (q: ExamQuestion): Exclude<ReviewFilter, "all"> => {
    const chosen = answers[q.id];
    if (!chosen) return "unanswered";
    return chosen === q.correctAnswer ? "correct" : "wrong";
  };

  const wrongOrSkipped = useMemo(
    () => questions.filter((q) => statusOf(q) !== "correct"),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [questions, answers]
  );

  const visible = useMemo(
    () => (filter === "all" ? questions : questions.filter((q) => statusOf(q) === filter)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [questions, answers, filter]
  );

  const filters: { key: ReviewFilter; label: string; count: number }[] = [
    { key: "all", label: "সব", count: questions.length },
    { key: "wrong", label: "ভুল", count: attempt.wrong },
    { key: "unanswered", label: "উত্তরহীন", count: attempt.unanswered },
    { key: "correct", label: "সঠিক", count: attempt.correct },
  ];

  return (
    <div className="space-y-5">
      <div
        className="rounded-lg border border-l-4 p-4 sm:p-5 space-y-4"
        style={{
          backgroundColor: "var(--answer-bg)",
          borderColor: "var(--border-subtle)",
          borderLeftColor: "var(--answer-border)",
          color: "var(--answer-text)",
        }}
      >
        <div className="flex items-center gap-3 sm:gap-4">
          <Award className="w-9 h-9 sm:w-10 sm:h-10 shrink-0" />
          <div className="min-w-0">
            <div className="text-xl sm:text-2xl font-bold">
              {formatScore(attempt.finalScore)} / {toBanglaDigits(attempt.total)}
              <span className="text-base font-semibold ml-2">({toBanglaDigits(attempt.percentage)}%)</span>
            </div>
            <div className="text-xs sm:text-sm opacity-90">
              {attempt.negativeMark > 0
                ? `প্রতিটি ভুলে ${formatScore(attempt.negativeMark)} নম্বর কাটা হয়েছে`
                : "নেগেটিভ মার্কিং ছিল না"}
              {" • "}
              সময় লেগেছে {toBanglaDigits(formatClock(attempt.durationSeconds))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 text-center text-sm">
          <div className="rounded-md px-2 py-2" style={{ backgroundColor: "var(--bg-surface)" }}>
            <div className="text-lg font-bold">{toBanglaDigits(attempt.correct)}</div>
            <div className="text-xs">সঠিক</div>
          </div>
          <div className="rounded-md px-2 py-2" style={{ backgroundColor: "var(--bg-surface)" }}>
            <div className="text-lg font-bold" style={{ color: "#dc2626" }}>
              {toBanglaDigits(attempt.wrong)}
            </div>
            <div className="text-xs">ভুল</div>
          </div>
          <div className="rounded-md px-2 py-2" style={{ backgroundColor: "var(--bg-surface)" }}>
            <div className="text-lg font-bold">{toBanglaDigits(attempt.unanswered)}</div>
            <div className="text-xs">উত্তরহীন</div>
          </div>
        </div>

        <Link href="/results" className="inline-block text-sm font-semibold underline">
          সব ফলাফল দেখুন
        </Link>

        <p className="text-xs opacity-90">
          {savedToCloud
            ? "ফলাফল আপনার Firebase অ্যাকাউন্টে সংরক্ষিত হয়েছে।"
            : "ফলাফল এই ডিভাইসে সংরক্ষিত হয়েছে। লগইন করলে ক্লাউডে সেভ থাকবে।"}
        </p>
      </div>

      {/* Subject breakdown */}
      <section
        className="rounded-lg border p-4 sm:p-5 space-y-3"
        style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <h3 className="font-bold text-base">বিষয়ভিত্তিক ফলাফল</h3>
        <div className="space-y-3">
          {attempt.breakdown.map((row) => {
            const pct = row.total > 0 ? Math.round((row.correct / row.total) * 100) : 0;
            return (
              <div key={row.subject} className="space-y-1">
                <div className="flex items-baseline justify-between gap-2 text-sm">
                  <span className="font-semibold min-w-0">{getSubjectLabel(row.subject)}</span>
                  <span className="shrink-0 text-xs" style={{ color: "var(--text-secondary)" }}>
                    {toBanglaDigits(row.correct)}/{toBanglaDigits(row.total)} সঠিক • ভুল{" "}
                    {toBanglaDigits(row.wrong)} ({toBanglaDigits(pct)}%)
                  </span>
                </div>
                <div className="h-2 rounded-sm overflow-hidden" style={{ backgroundColor: "var(--bg-surface-alt)" }}>
                  <div className="h-full" style={{ width: `${pct}%`, backgroundColor: "var(--accent)" }} />
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Actions */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onRetrySame}
          className="inline-flex items-center gap-1.5 whitespace-nowrap px-4 py-2 rounded-md text-sm font-semibold text-white cursor-pointer"
          style={{ backgroundColor: "var(--accent)" }}
        >
          <RotateCcw className="w-4 h-4" />
          <span>একই সেটিংসে নতুন প্রশ্ন</span>
        </button>
        {wrongOrSkipped.length > 0 && (
          <button
            type="button"
            onClick={() => onRetryWrong(wrongOrSkipped)}
            className="inline-flex items-center gap-1.5 whitespace-nowrap px-4 py-2 rounded-md border text-sm font-semibold cursor-pointer"
            style={{
              backgroundColor: "var(--accent-soft)",
              borderColor: "var(--accent)",
              color: "var(--accent-text)",
            }}
          >
            <XCircle className="w-4 h-4" />
            <span>ভুল ও বাদ পড়া {toBanglaDigits(wrongOrSkipped.length)}টি আবার দিন</span>
          </button>
        )}
        <button
          type="button"
          onClick={onNewSetup}
          className="inline-flex items-center gap-1.5 whitespace-nowrap px-4 py-2 rounded-md border text-sm font-medium cursor-pointer"
          style={{ backgroundColor: "var(--bg-surface-alt)", borderColor: "var(--border-subtle)" }}
        >
          <SlidersHorizontal className="w-4 h-4" />
          <span>সেটআপ বদলান</span>
        </button>
      </div>

      {/* Review */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="font-bold text-base mr-1">উত্তর পর্যালোচনা</h3>
          {filters.map((f) => (
            <button
              key={f.key}
              type="button"
              onClick={() => setFilter(f.key)}
              className="whitespace-nowrap px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer"
              style={
                filter === f.key
                  ? {
                      backgroundColor: "var(--accent-soft)",
                      borderColor: "var(--accent)",
                      color: "var(--accent-text)",
                    }
                  : { backgroundColor: "var(--bg-surface-alt)", borderColor: "var(--border-subtle)" }
              }
            >
              {f.label} ({toBanglaDigits(f.count)})
            </button>
          ))}
        </div>

        {visible.length === 0 && (
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>
            এই তালিকায় কোনো প্রশ্ন নেই।
          </p>
        )}

        {visible.map((q) => {
          const chosen = answers[q.id];
          const number = questions.indexOf(q) + 1;
          return (
            <div
              key={q.id}
              className="rounded-lg border p-4 space-y-3"
              style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
            >
              <div className="text-xs font-semibold">
                প্রশ্ন {toBanglaDigits(number)} • {getSubjectLabel(q.subject)}
                {q.examOrg ? ` • ${q.examOrg}` : ""}
                {q.year ? ` (${toBanglaDigits(q.year)})` : ""}
              </div>
              <div className="font-semibold text-base leading-relaxed whitespace-pre-line">{q.question}</div>
              <div className="grid grid-cols-1 gap-2">
                {OPTION_KEYS.map((opt) => {
                  const isCorrect = q.correctAnswer === opt;
                  const isChosen = chosen === opt;
                  let style: React.CSSProperties = {
                    backgroundColor: "var(--bg-surface-alt)",
                    borderColor: "var(--border-subtle)",
                  };
                  if (isCorrect) {
                    style = {
                      backgroundColor: "var(--answer-bg)",
                      borderColor: "var(--answer-border)",
                      color: "var(--answer-text)",
                    };
                  } else if (isChosen) {
                    style = {
                      backgroundColor: "rgba(239, 68, 68, 0.12)",
                      borderColor: "rgba(239, 68, 68, 0.45)",
                      color: "#dc2626",
                    };
                  }
                  return (
                    <div
                      key={opt}
                      className="px-3 py-2 rounded-md border text-sm sm:text-base flex items-start justify-between gap-2"
                      style={style}
                    >
                      <span className="min-w-0 break-words">
                        <span className="font-bold mr-1.5">{opt})</span>
                        {q.options[opt]}
                        {isChosen && <span className="text-xs ml-2 font-semibold">(আপনার উত্তর)</span>}
                      </span>
                      {isCorrect && <CheckCircle2 className="w-4 h-4 shrink-0 mt-1" />}
                      {isChosen && !isCorrect && <XCircle className="w-4 h-4 shrink-0 mt-1" />}
                    </div>
                  );
                })}
              </div>
              {!chosen && (
                <p className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
                  এই প্রশ্নের উত্তর দেননি।
                </p>
              )}
              {q.explanation && (
                <div
                  className="rounded-r-md border border-l-4 px-3.5 py-2.5 text-sm sm:text-base"
                  style={{
                    backgroundColor: "var(--answer-bg)",
                    borderColor: "var(--border-subtle)",
                    borderLeftColor: "var(--answer-border)",
                    color: "var(--answer-text)",
                  }}
                >
                  <strong>ব্যাখ্যা:</strong> {q.explanation}
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
