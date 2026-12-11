"use client";

import React, { useEffect, useState } from "react";
import { Award, Clock, Play, RotateCcw, CheckCircle2, XCircle } from "lucide-react";
import { useAppShell } from "./AppShell";
import { useAuth } from "./AuthProvider";
import { useProgress } from "./ProgressProvider";
import { QuestionCard } from "./QuestionCard";
import { getSubjectLabel, toBanglaDigits } from "@/lib/format";
import type { MCQQuestion, ModelTest, ModelTestAttempt, OptionKey } from "@/lib/types";

const OPTION_KEYS: OptionKey[] = ["ক", "খ", "গ", "ঘ"];

export function ModelTestRunner({
  week,
  modelTest,
  bookmarks,
  attempts,
  onToggleBookmark,
  onEditQuestion,
  onDeleteQuestion,
  onAttemptSaved,
}: {
  week: number;
  modelTest: ModelTest;
  bookmarks: string[];
  attempts: ModelTestAttempt[];
  onToggleBookmark: (id: string) => void;
  onEditQuestion: (q: MCQQuestion) => void;
  onDeleteQuestion: (q: MCQQuestion) => void;
  onAttemptSaved: (attempt: ModelTestAttempt) => void;
}) {
  const { settings } = useAppShell();
  const { user } = useAuth();
  const { dispatchProgress } = useProgress();
  const [viewMode, setViewMode] = useState<"study" | "exam">("study");
  const [examStarted, setExamStarted] = useState(false);
  const [examSubmitted, setExamSubmitted] = useState(false);
  const [answers, setAnswers] = useState<Record<string, OptionKey>>({});
  const [secondsLeft, setSecondsLeft] = useState(modelTest.durationMinutes * 60);

  const questions = modelTest.questions ?? [];
  const weekAttempts = attempts.filter((a) => a.week === week);

  useEffect(() => {
    if (!examStarted || examSubmitted) return;
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          clearInterval(id);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [examStarted, examSubmitted]);

  useEffect(() => {
    if (examStarted && !examSubmitted && secondsLeft === 0) {
      void submitExam();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [secondsLeft, examStarted, examSubmitted]);

  const startExam = () => {
    setAnswers({});
    setExamSubmitted(false);
    setSecondsLeft((modelTest.durationMinutes || 20) * 60);
    setExamStarted(true);
    setViewMode("exam");
  };

  const submitExam = async () => {
    let score = 0;
    for (const q of questions) {
      if (answers[q.id] === q.correctAnswer) {
        score += 1;
      }
    }
    const total = questions.length;
    const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
    const attempt: ModelTestAttempt = {
      id: `mt-${week}-${Date.now()}`,
      week,
      score,
      total,
      percentage,
      takenAt: new Date().toISOString(),
      answers,
    };
    setExamSubmitted(true);
    try {
      await dispatchProgress({ action: "saveModelTestAttempt", attempt });
      onAttemptSaved(attempt);
    } catch {
      // ignore
    }
  };

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  if (questions.length === 0) {
    return (
      <div
        className="rounded-lg border p-6 text-center space-y-2"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <p className="font-semibold">এই সপ্তাহে এখনো মডেল টেস্টের প্রশ্ন যুক্ত করা হয়নি।</p>
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          উপরের "+ নতুন প্রশ্ন" বাটনে ক্লিক করে অথবা "ডাটা ও প্রম্পট" পেজ থেকে JSON ইমপোর্ট করে ২০টি প্রশ্ন যোগ করুন।
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Control Banner */}
      <div
        className="no-print rounded-lg border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div>
          <h3 className="font-bold text-lg">{modelTest.title}</h3>
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            মোট প্রশ্ন: {toBanglaDigits(questions.length)}টি • পূর্ণমান:{" "}
            {toBanglaDigits(modelTest.totalMarks)} • সময়:{" "}
            {toBanglaDigits(modelTest.durationMinutes)} মিনিট
          </p>
          {weekAttempts.length > 0 && (
            <p className="text-xs mt-1 font-medium" style={{ color: "var(--accent-text)" }}>
              সর্বশেষ স্কোর: {toBanglaDigits(weekAttempts[0].score)}/{toBanglaDigits(weekAttempts[0].total)}{" "}
              ({toBanglaDigits(weekAttempts[0].percentage)}%)
            </p>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              setViewMode("study");
              setExamStarted(false);
            }}
            className="px-3.5 py-2 rounded-md border text-sm font-medium cursor-pointer"
            style={
              viewMode === "study"
                ? {
                    backgroundColor: "var(--accent-soft)",
                    borderColor: "var(--accent)",
                    color: "var(--accent-text)",
                  }
                : {
                    backgroundColor: "var(--bg-surface-alt)",
                    borderColor: "var(--border-subtle)",
                  }
            }
          >
            উত্তরমালাসহ পড়ুন
          </button>

          <button
            type="button"
            onClick={startExam}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-sm font-semibold text-white cursor-pointer"
            style={{ backgroundColor: "var(--accent)" }}
          >
            <Play className="w-4 h-4" />
            <span>{examStarted ? "নতুন করে পরীক্ষা দিন" : "লাইভ পরীক্ষা দিন"}</span>
          </button>
        </div>
      </div>

      {/* Study / Answer Sheet mode */}
      {viewMode === "study" && (
        <div className="space-y-4">
          {questions.map((q, idx) => (
            <QuestionCard
              key={q.id}
              question={q}
              index={idx}
              mode="guide"
              showSubjectBadge
              isBookmarked={bookmarks.includes(q.id)}
              onToggleBookmark={onToggleBookmark}
              onEdit={onEditQuestion}
              onDelete={onDeleteQuestion}
            />
          ))}
        </div>
      )}

      {/* Interactive Exam Mode */}
      {viewMode === "exam" && examStarted && (
        <div className="space-y-4">
          {/* Timer & Score Bar */}
          <div
            className="sticky top-[calc(var(--header-h,4.5rem)+0.5rem)] z-20 rounded-md border px-4 py-3 flex items-center justify-between shadow-sm"
            style={{
              backgroundColor: "var(--bg-elevated)",
              borderColor: "var(--border-strong)",
            }}
          >
            <div className="flex items-center gap-2 text-sm font-semibold">
              <Clock className="w-4 h-4" style={{ color: "var(--accent-text)" }} />
              <span>
                অবশিষ্ট সময়: {toBanglaDigits(String(mins).padStart(2, "0"))}:
                {toBanglaDigits(String(secs).padStart(2, "0"))}
              </span>
            </div>
            <div className="text-sm">
              উত্তর দিয়েছেন: {toBanglaDigits(Object.keys(answers).length)} /{" "}
              {toBanglaDigits(questions.length)}
            </div>
            {!examSubmitted ? (
              <button
                type="button"
                onClick={submitExam}
                className="px-4 py-1.5 rounded-md text-sm font-semibold text-white cursor-pointer"
                style={{ backgroundColor: "var(--accent)" }}
              >
                জমা দিন
              </button>
            ) : (
              <button
                type="button"
                onClick={startExam}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-surface-alt)",
                }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>আবার দিন</span>
              </button>
            )}
          </div>

          {examSubmitted && (
            <div
              className="rounded-lg border border-l-4 p-5 flex items-center gap-4"
              style={{
                backgroundColor: "var(--answer-bg)",
                borderColor: "var(--border-subtle)",
                borderLeftColor: "var(--answer-border)",
                color: "var(--answer-text)",
              }}
            >
              <Award className="w-10 h-10 shrink-0" />
              <div>
                <div className="text-lg font-bold">
                  আপনার প্রাপ্ত নম্বর:{" "}
                  {toBanglaDigits(
                    questions.filter((q) => answers[q.id] === q.correctAnswer).length
                  )}{" "}
                  / {toBanglaDigits(questions.length)}
                </div>
                <div className="text-sm opacity-90">
                  সঠিক উত্তর:{" "}
                  {toBanglaDigits(
                    questions.filter((q) => answers[q.id] === q.correctAnswer).length
                  )}
                  টি • ভুল/উত্তরহীন:{" "}
                  {toBanglaDigits(
                    questions.length -
                      questions.filter((q) => answers[q.id] === q.correctAnswer).length
                  )}
                  টি (
                  {user
                    ? "ফলাফল আপনার Firebase অ্যাকাউন্টে সংরক্ষিত হয়েছে"
                    : "রেজাল্ট লোকাল স্টোরেজে সংরক্ষিত হয়েছে — লগইন করলে ক্লাউডে সেভ থাকবে"}
                  )
                </div>
              </div>
            </div>
          )}

          {questions.map((q, idx) => {
            const chosen = answers[q.id];
            return (
              <div
                key={q.id}
                className="rounded-lg border p-4 sm:p-5 space-y-3"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold">
                    প্রশ্ন {toBanglaDigits(idx + 1)} • {getSubjectLabel(q.subject)}
                  </span>
                </div>
                <div className="font-semibold text-lg">{q.question}</div>
                <div
                  className={
                    settings.optionColumns === 1
                      ? "grid grid-cols-1 gap-2.5"
                      : "grid grid-cols-1 sm:grid-cols-2 gap-2.5"
                  }
                >
                  {OPTION_KEYS.map((opt) => {
                    const isChosen = chosen === opt;
                    const isCorrect = q.correctAnswer === opt;
                    let style: React.CSSProperties = {
                      backgroundColor: isChosen ? "var(--accent-soft)" : "var(--bg-surface-alt)",
                      borderColor: isChosen ? "var(--accent)" : "var(--border-subtle)",
                      color: isChosen ? "var(--accent-text)" : "var(--text-primary)",
                    };

                    if (examSubmitted) {
                      if (isCorrect) {
                        style = {
                          backgroundColor: "var(--answer-bg)",
                          borderColor: "var(--answer-border)",
                          color: "var(--answer-text)",
                        };
                      } else if (isChosen && !isCorrect) {
                        style = {
                          backgroundColor: "rgba(239, 68, 68, 0.12)",
                          borderColor: "rgba(239, 68, 68, 0.45)",
                          color: "#dc2626",
                        };
                      }
                    }

                    return (
                      <button
                        key={opt}
                        type="button"
                        disabled={examSubmitted}
                        onClick={() => setAnswers((prev) => ({ ...prev, [q.id]: opt }))}
                        className="text-left px-3.5 py-2.5 rounded-md border text-base flex items-center justify-between gap-2 cursor-pointer disabled:cursor-default"
                        style={style}
                      >
                        <span>
                          <span className="font-bold mr-1.5">{opt})</span>
                          {q.options[opt]}
                        </span>
                        {examSubmitted && isCorrect && <CheckCircle2 className="w-4 h-4 shrink-0" />}
                        {examSubmitted && isChosen && !isCorrect && (
                          <XCircle className="w-4 h-4 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>
                {examSubmitted && q.explanation && (
                  <div
                    className="rounded-r-md border border-l-4 px-3.5 py-2.5 text-base"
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
        </div>
      )}
    </div>
  );
}
