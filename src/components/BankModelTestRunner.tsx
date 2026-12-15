"use client";

import Link from "next/link";
import React, { useEffect, useMemo, useState } from "react";
import { Award, CheckCircle2, Clock, Play, RotateCcw, XCircle } from "lucide-react";
import { useAppShell } from "./AppShell";
import { useAuth } from "./AuthProvider";
import { useProgress } from "./ProgressProvider";
import { QuestionCard } from "./QuestionCard";
import {
  ConfirmDialog,
  QuestionJumpGrid,
  confirmLeaveExam,
  examQuestionDomId,
  useExamLeaveGuard,
} from "./ExamGuards";
import { getSubjectLabel, toBanglaDigits } from "@/lib/format";
import type {
  BankMCQQuestion,
  BankModelTest,
  BankModelTestAttempt,
  BankSubjectKey,
  OptionKey,
} from "@/lib/types";

const OPTION_KEYS: OptionKey[] = ["ক", "খ", "গ", "ঘ"];

function formatScore(num: number): string {
  const rounded = Math.round(num * 100) / 100;
  return toBanglaDigits(Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2));
}

export function BankModelTestRunner({
  modelTest,
  bookmarks,
  attempts,
  onToggleBookmark,
  onAttemptSaved,
  onEditQuestion,
  onDeleteQuestion,
  onRunningChange,
}: {
  modelTest: BankModelTest;
  bookmarks: string[];
  attempts: BankModelTestAttempt[];
  onToggleBookmark: (id: string) => void;
  onAttemptSaved: (attempt: BankModelTestAttempt) => void;
  /** Admin-only controls; QuestionCard hides them for everyone else. */
  onEditQuestion?: (q: BankMCQQuestion) => void;
  onDeleteQuestion?: (q: BankMCQQuestion) => void;
  /** Called when a live exam starts or ends, so the parent can guard its own navigation. */
  onRunningChange?: (running: boolean) => void;
}) {
  const { settings } = useAppShell();
  const { user } = useAuth();
  const { dispatchProgress } = useProgress();
  const [viewMode, setViewMode] = useState<"study" | "exam">("study");
  const [examStarted, setExamStarted] = useState(false);
  const [examSubmitted, setExamSubmitted] = useState(false);
  const [applyNegativeMark, setApplyNegativeMark] = useState(true);
  const [answers, setAnswers] = useState<Record<string, OptionKey>>({});
  const [secondsLeft, setSecondsLeft] = useState((modelTest.durationMinutes || 25) * 60);
  const [confirmSubmit, setConfirmSubmit] = useState(false);
  const [jumpOpen, setJumpOpen] = useState(false);

  const examRunning = examStarted && !examSubmitted;
  useExamLeaveGuard(examRunning);
  useEffect(() => {
    onRunningChange?.(examRunning);
    return () => onRunningChange?.(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [examRunning]);

  const questions = modelTest.questions ?? [];
  const testAttempts = attempts.filter((a) => a.testId === modelTest.id);
  const activePenalty = applyNegativeMark ? modelTest.negativeMark ?? 0.25 : 0;

  useEffect(() => {
    setViewMode("study");
    setExamStarted(false);
    setExamSubmitted(false);
    setAnswers({});
    setSecondsLeft((modelTest.durationMinutes || 25) * 60);
  }, [modelTest.id, modelTest.durationMinutes]);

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
    if (examRunning && !confirmLeaveExam()) return;
    setConfirmSubmit(false);
    setJumpOpen(false);
    setAnswers({});
    setExamSubmitted(false);
    setSecondsLeft((modelTest.durationMinutes || 25) * 60);
    setExamStarted(true);
    setViewMode("exam");
  };

  const submitExam = async () => {
    let correct = 0;
    let wrong = 0;
    let unanswered = 0;
    const mistakeIds: string[] = [];
    for (const q of questions) {
      const chosen = answers[q.id];
      if (!chosen) {
        unanswered += 1;
        mistakeIds.push(q.id);
      } else if (chosen === q.correctAnswer) {
        correct += 1;
      } else {
        wrong += 1;
        mistakeIds.push(q.id);
      }
    }
    const total = questions.length;
    const finalScore = Math.max(0, Math.round((correct - wrong * activePenalty) * 100) / 100);
    const percentage = total > 0 ? Math.max(0, Math.round((finalScore / total) * 100)) : 0;

    const attempt: BankModelTestAttempt = {
      id: `bmt-${modelTest.id}-${Date.now()}`,
      testId: modelTest.id,
      title: modelTest.title,
      correct,
      wrong,
      unanswered,
      negativeMark: activePenalty,
      finalScore,
      total,
      percentage,
      takenAt: new Date().toISOString(),
      answers,
      mistakeIds,
    };

    setConfirmSubmit(false);
    setJumpOpen(false);
    setExamSubmitted(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
    try {
      await dispatchProgress({ action: "saveBankTestAttempt", attempt });
      onAttemptSaved(attempt);
    } catch {
      // keep result visible even if persistence fails
    }
  };

  const resultStats = useMemo(() => {
    let correct = 0;
    let wrong = 0;
    let unanswered = 0;
    const bySubject = new Map<
      BankSubjectKey,
      { total: number; correct: number; wrong: number }
    >();

    for (const q of questions) {
      const current = bySubject.get(q.subject) ?? { total: 0, correct: 0, wrong: 0 };
      current.total += 1;
      const chosen = answers[q.id];
      if (!chosen) {
        unanswered += 1;
      } else if (chosen === q.correctAnswer) {
        correct += 1;
        current.correct += 1;
      } else {
        wrong += 1;
        current.wrong += 1;
      }
      bySubject.set(q.subject, current);
    }

    const penalty = wrong * activePenalty;
    const finalScore = Math.round((correct - penalty) * 100) / 100;
    return {
      correct,
      wrong,
      unanswered,
      penalty,
      finalScore,
      bySubject: Array.from(bySubject.entries()),
    };
  }, [questions, answers, activePenalty]);

  const mins = Math.floor(secondsLeft / 60);
  const secs = secondsLeft % 60;

  return (
    <div className="space-y-5">
      {/* Control Banner */}
      <div
        className="no-print rounded-lg border p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="space-y-1.5">
          <div className="text-xs font-semibold" style={{ color: "var(--accent-text)" }}>
            {modelTest.examType}
          </div>
          <h3 className="font-bold text-lg">{modelTest.title}</h3>
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            {modelTest.description}
          </p>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
            মোট প্রশ্ন: {toBanglaDigits(questions.length)}টি • পূর্ণমান:{" "}
            {toBanglaDigits(modelTest.totalMarks)} • সময়:{" "}
            {toBanglaDigits(modelTest.durationMinutes)} মিনিট • নেগেটিভ মার্ক: -
            {formatScore(modelTest.negativeMark)}
          </p>
          {testAttempts.length > 0 && (
            <p className="text-xs font-semibold" style={{ color: "var(--accent-text)" }}>
              সর্বশেষ স্কোর: {formatScore(testAttempts[0].finalScore)}/
              {toBanglaDigits(testAttempts[0].total)} ({toBanglaDigits(testAttempts[0].percentage)}%)
              • সঠিক {toBanglaDigits(testAttempts[0].correct)}, ভুল{" "}
              {toBanglaDigits(testAttempts[0].wrong)}
            </p>
          )}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 shrink-0">
          <label
            className="inline-flex items-center gap-2 px-3 py-2 rounded-md border text-xs font-medium cursor-pointer"
            style={{
              backgroundColor: "var(--bg-surface-alt)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
          >
            <input
              type="checkbox"
              checked={applyNegativeMark}
              disabled={examStarted && !examSubmitted}
              onChange={(e) => setApplyNegativeMark(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            <span>-{formatScore(modelTest.negativeMark)} নেগেটিভ মার্ক চালু</span>
          </label>

          <button
            type="button"
            onClick={() => {
              if (examRunning && !confirmLeaveExam()) return;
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
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-md text-sm font-semibold text-white cursor-pointer"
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
            className="sticky top-[calc(var(--header-h,4.5rem)+0.5rem)] z-20 rounded-md border px-4 py-3 flex flex-wrap items-center justify-between gap-2 shadow-sm"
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
            {!examSubmitted && (
              <QuestionJumpGrid
                total={questions.length}
                isAnswered={(i) => Boolean(answers[questions[i].id])}
                open={jumpOpen}
                onToggle={() => setJumpOpen((v) => !v)}
              />
            )}
            {!examSubmitted ? (
              <button
                type="button"
                onClick={() => setConfirmSubmit(true)}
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
              className="rounded-lg border border-l-4 p-5 space-y-4"
              style={{
                backgroundColor: "var(--answer-bg)",
                borderColor: "var(--border-subtle)",
                borderLeftColor: "var(--answer-border)",
                color: "var(--answer-text)",
              }}
            >
              <div className="flex items-start gap-4">
                <Award className="w-10 h-10 shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="text-lg font-bold">
                    আপনার নিট স্কোর: {formatScore(resultStats.finalScore)} /{" "}
                    {toBanglaDigits(questions.length)}
                  </div>
                  <div className="text-sm opacity-95">
                    সঠিক: {toBanglaDigits(resultStats.correct)}টি • ভুল:{" "}
                    {toBanglaDigits(resultStats.wrong)}টি • উত্তরহীন:{" "}
                    {toBanglaDigits(resultStats.unanswered)}টি
                    {activePenalty > 0
                      ? ` • নেগেটিভ কাটা: −${formatScore(resultStats.penalty)} নম্বর`
                      : " • নেগেটিভ মার্ক বন্ধ ছিল"}
                  </div>
                  <div className="text-xs opacity-80">
                    {user
                      ? "ফলাফল আপনার Firebase অ্যাকাউন্টে সংরক্ষিত হয়েছে।"
                      : "ফলাফল লোকাল স্টোরেজে সংরক্ষিত হয়েছে — লগইন করলে ক্লাউডে সেভ থাকবে।"}
                  </div>
                </div>
              </div>

              {/* Subject-wise breakdown */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 pt-2 border-t border-current/15">
                {resultStats.bySubject.map(([subj, stat]) => (
                  <div
                    key={subj}
                    className="rounded-md px-3 py-2 text-xs flex items-center justify-between gap-2"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <span className="font-semibold">{getSubjectLabel(subj)}</span>
                    <span style={{ color: "var(--text-secondary)" }}>
                      সঠিক {toBanglaDigits(stat.correct)}/{toBanglaDigits(stat.total)}
                      {stat.wrong > 0 ? ` (ভুল ${toBanglaDigits(stat.wrong)})` : ""}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {examSubmitted && (
            <Link
              href="/results"
              className="inline-block text-sm font-semibold hover:underline"
              style={{ color: "var(--accent-text)" }}
            >
              সব ফলাফল দেখুন
            </Link>
          )}

          {questions.map((q, idx) => {
            const chosen = answers[q.id];
            return (
              <div
                key={q.id}
                id={examQuestionDomId(idx)}
                className="rounded-lg border p-4 sm:p-5 space-y-3 scroll-mt-40"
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
                        {examSubmitted && isCorrect && (
                          <CheckCircle2 className="w-4 h-4 shrink-0" />
                        )}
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
      <ConfirmDialog
        open={confirmSubmit}
        title="পরীক্ষা জমা দেবেন?"
        message={
          questions.length - Object.keys(answers).length > 0
            ? `${toBanglaDigits(questions.length - Object.keys(answers).length)}টি প্রশ্নের উত্তর দেননি। জমা দিলে আর বদলানো যাবে না।`
            : "সব প্রশ্নের উত্তর দিয়েছেন। জমা দিলে আর বদলানো যাবে না।"
        }
        confirmLabel="হ্যাঁ, জমা দিন"
        onConfirm={() => void submitExam()}
        onCancel={() => setConfirmSubmit(false)}
      />
    </div>
  );
}
