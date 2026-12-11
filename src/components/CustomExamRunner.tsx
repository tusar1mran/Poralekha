"use client";

import { ChevronLeft, ChevronRight, Clock, Flag, Grid3x3, Send, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { useAppShell } from "./AppShell";
import { formatClock, type ExamQuestion, type ExamSession } from "@/lib/custom-exam";
import { getSubjectLabel, toBanglaDigits } from "@/lib/format";
import type { OptionKey } from "@/lib/types";

const OPTION_KEYS: OptionKey[] = ["ক", "খ", "গ", "ঘ"];

export function CustomExamRunner({
  session,
  questions,
  onChange,
  onSubmit,
  onAbandon,
}: {
  session: ExamSession;
  questions: ExamQuestion[];
  onChange: (next: ExamSession) => void;
  onSubmit: (elapsedSeconds: number) => void;
  onAbandon: () => void;
}) {
  const { settings } = useAppShell();
  const [now, setNow] = useState(() => Date.now());
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [confirming, setConfirming] = useState<"submit" | "leave" | null>(null);
  const submittedRef = useRef(false);

  const total = questions.length;
  const index = Math.min(Math.max(session.index, 0), total - 1);
  const question = questions[index];
  const chosen = session.answers[question.id];
  const flaggedSet = useMemo(() => new Set(session.flagged), [session.flagged]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const elapsedSeconds = Math.max(0, Math.floor((now - session.startedAt) / 1000));
  const remainingSeconds =
    session.timeLimitSeconds === null ? null : Math.max(0, session.timeLimitSeconds - elapsedSeconds);

  const submit = () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    const limit = session.timeLimitSeconds;
    onSubmit(limit === null ? elapsedSeconds : Math.min(elapsedSeconds, limit));
  };

  useEffect(() => {
    if (remainingSeconds === 0) submit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [remainingSeconds]);

  const goTo = (next: number) => {
    onChange({ ...session, index: Math.min(Math.max(next, 0), total - 1) });
  };

  const choose = (opt: OptionKey) => {
    const answers = { ...session.answers };
    if (answers[question.id] === opt) {
      delete answers[question.id];
    } else {
      answers[question.id] = opt;
    }
    onChange({ ...session, answers });
  };

  const toggleFlag = () => {
    const flagged = flaggedSet.has(question.id)
      ? session.flagged.filter((id) => id !== question.id)
      : [...session.flagged, question.id];
    onChange({ ...session, flagged });
  };

  const answeredCount = Object.keys(session.answers).length;
  const unansweredCount = total - answeredCount;
  const lowTime = remainingSeconds !== null && remainingSeconds <= 60;

  return (
    <div className="space-y-4">
      {/* Timer and progress bar */}
      <div
        className="sticky top-[calc(var(--header-h,4.5rem)+0.5rem)] z-20 rounded-md border px-3 sm:px-4 py-2.5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 shadow-sm"
        style={{ backgroundColor: "var(--bg-elevated)", borderColor: "var(--border-strong)" }}
      >
        <div
          className="flex items-center gap-2 text-sm font-bold tabular-nums"
          style={{ color: lowTime ? "var(--highlight-text)" : "var(--accent-text)" }}
        >
          <Clock className="w-4 h-4" />
          <span>
            {remainingSeconds === null
              ? `সময়: ${toBanglaDigits(formatClock(elapsedSeconds))}`
              : `বাকি: ${toBanglaDigits(formatClock(remainingSeconds))}`}
          </span>
        </div>
        <div className="text-xs sm:text-sm">
          উত্তর: {toBanglaDigits(answeredCount)}/{toBanglaDigits(total)}
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setPaletteOpen((open) => !open)}
            aria-expanded={paletteOpen}
            className="inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-1.5 rounded-md border text-xs font-semibold cursor-pointer"
            style={{
              backgroundColor: paletteOpen ? "var(--accent-soft)" : "var(--bg-surface-alt)",
              borderColor: paletteOpen ? "var(--accent)" : "var(--border-subtle)",
            }}
          >
            <Grid3x3 className="w-3.5 h-3.5" />
            <span>প্রশ্ন তালিকা</span>
          </button>
          <button
            type="button"
            onClick={() => setConfirming("submit")}
            className="inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold text-white cursor-pointer"
            style={{ backgroundColor: "var(--accent)" }}
          >
            <Send className="w-3.5 h-3.5" />
            <span>জমা দিন</span>
          </button>
        </div>
      </div>

      {confirming && (
        <div
          role="alertdialog"
          className="rounded-lg border p-4 space-y-3"
          style={{ backgroundColor: "var(--highlight-bg)", borderColor: "var(--border-strong)" }}
        >
          {confirming === "submit" ? (
            <p className="text-sm font-medium">
              {unansweredCount > 0
                ? `${toBanglaDigits(unansweredCount)}টি প্রশ্নের উত্তর দেননি। `
                : "সব প্রশ্নের উত্তর দিয়েছেন। "}
              {session.flagged.length > 0 &&
                `${toBanglaDigits(session.flagged.length)}টি প্রশ্ন রিভিউয়ের জন্য মার্ক করা আছে। `}
              এখনই জমা দেবেন?
            </p>
          ) : (
            <p className="text-sm font-medium">
              পরীক্ষা বাতিল করলে এখনকার উত্তরগুলো মুছে যাবে এবং ফলাফল সেভ হবে না। বাতিল করবেন?
            </p>
          )}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                if (confirming === "submit") submit();
                else onAbandon();
              }}
              className="whitespace-nowrap px-3.5 py-2 rounded-md text-sm font-semibold text-white cursor-pointer"
              style={{ backgroundColor: confirming === "submit" ? "var(--accent)" : "#dc2626" }}
            >
              {confirming === "submit" ? "হ্যাঁ, জমা দিন" : "হ্যাঁ, বাতিল করুন"}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(null)}
              className="whitespace-nowrap px-3.5 py-2 rounded-md border text-sm font-medium cursor-pointer"
              style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
            >
              ফিরে যান
            </button>
          </div>
        </div>
      )}

      {paletteOpen && (
        <div
          className="rounded-lg border p-3 sm:p-4 space-y-3"
          style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs" style={{ color: "var(--text-secondary)" }}>
            <span className="inline-flex items-center gap-1.5">
              <i className="w-3 h-3 rounded-sm border" style={{ backgroundColor: "var(--accent-soft)", borderColor: "var(--accent)" }} />
              উত্তর দেওয়া
            </span>
            <span className="inline-flex items-center gap-1.5">
              <i className="w-3 h-3 rounded-sm border" style={{ backgroundColor: "var(--bg-surface-alt)", borderColor: "var(--border-strong)" }} />
              বাকি
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Flag className="w-3 h-3" style={{ color: "var(--highlight-text)" }} />
              রিভিউ মার্ক
            </span>
          </div>
          <div className="grid grid-cols-6 sm:grid-cols-8 md:grid-cols-10 gap-1.5">
            {questions.map((q, i) => {
              const answered = Boolean(session.answers[q.id]);
              const flagged = flaggedSet.has(q.id);
              const current = i === index;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => {
                    goTo(i);
                    setPaletteOpen(false);
                  }}
                  aria-label={`প্রশ্ন ${i + 1}`}
                  aria-current={current ? "true" : undefined}
                  className="relative h-10 rounded-md border text-sm font-semibold cursor-pointer"
                  style={{
                    backgroundColor: answered ? "var(--accent-soft)" : "var(--bg-surface-alt)",
                    borderColor: current ? "var(--text-primary)" : answered ? "var(--accent)" : "var(--border-subtle)",
                    borderWidth: current ? 2 : 1,
                    color: answered ? "var(--accent-text)" : "var(--text-primary)",
                  }}
                >
                  {toBanglaDigits(i + 1)}
                  {flagged && (
                    <Flag
                      className="absolute -top-1 -right-1 w-3 h-3"
                      style={{ color: "var(--highlight-text)", fill: "var(--highlight-text)" }}
                    />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Question */}
      <div
        className="rounded-lg border p-4 sm:p-5 space-y-4"
        style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold">
            প্রশ্ন {toBanglaDigits(index + 1)} / {toBanglaDigits(total)} • {getSubjectLabel(question.subject)}
          </span>
          <button
            type="button"
            onClick={toggleFlag}
            className="inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-1.5 rounded-md border font-semibold cursor-pointer"
            style={
              flaggedSet.has(question.id)
                ? {
                    backgroundColor: "var(--highlight-bg)",
                    borderColor: "var(--highlight-text)",
                    color: "var(--highlight-text)",
                  }
                : { backgroundColor: "var(--bg-surface-alt)", borderColor: "var(--border-subtle)" }
            }
          >
            <Flag className="w-3.5 h-3.5" />
            <span>{flaggedSet.has(question.id) ? "রিভিউ মার্ক সরান" : "রিভিউয়ের জন্য মার্ক"}</span>
          </button>
        </div>

        <div className="font-semibold text-base sm:text-lg leading-relaxed whitespace-pre-line">
          {question.question}
        </div>

        <div
          className={
            settings.optionColumns === 1
              ? "grid grid-cols-1 gap-2.5"
              : "grid grid-cols-1 sm:grid-cols-2 gap-2.5"
          }
        >
          {OPTION_KEYS.map((opt) => {
            const isChosen = chosen === opt;
            return (
              <button
                key={opt}
                type="button"
                onClick={() => choose(opt)}
                aria-pressed={isChosen}
                className="text-left px-3.5 py-3 rounded-md border text-base flex items-start gap-2 cursor-pointer"
                style={{
                  backgroundColor: isChosen ? "var(--accent-soft)" : "var(--bg-surface-alt)",
                  borderColor: isChosen ? "var(--accent)" : "var(--border-subtle)",
                  borderWidth: isChosen ? 2 : 1,
                  color: isChosen ? "var(--accent-text)" : "var(--text-primary)",
                }}
              >
                <span className="font-bold shrink-0">{opt})</span>
                <span className="min-w-0 break-words">{question.options[opt]}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            disabled={index === 0}
            onClick={() => goTo(index - 1)}
            className="inline-flex items-center gap-1 whitespace-nowrap px-3.5 py-2 rounded-md border text-sm font-medium cursor-pointer disabled:opacity-40 disabled:cursor-default"
            style={{ backgroundColor: "var(--bg-surface-alt)", borderColor: "var(--border-subtle)" }}
          >
            <ChevronLeft className="w-4 h-4" />
            <span>আগের</span>
          </button>

          {index === total - 1 ? (
            <button
              type="button"
              onClick={() => setConfirming("submit")}
              className="inline-flex items-center gap-1.5 whitespace-nowrap px-4 py-2 rounded-md text-sm font-semibold text-white cursor-pointer"
              style={{ backgroundColor: "var(--accent)" }}
            >
              <Send className="w-4 h-4" />
              <span>জমা দিন</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => goTo(index + 1)}
              className="inline-flex items-center gap-1 whitespace-nowrap px-4 py-2 rounded-md text-sm font-semibold text-white cursor-pointer"
              style={{ backgroundColor: "var(--accent)" }}
            >
              <span>পরের</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      <div className="flex justify-center">
        <button
          type="button"
          onClick={() => setConfirming("leave")}
          className="inline-flex items-center gap-1.5 text-xs font-medium cursor-pointer hover:underline"
          style={{ color: "var(--text-muted)" }}
        >
          <X className="w-3.5 h-3.5" />
          <span>পরীক্ষা বাতিল করুন</span>
        </button>
      </div>
    </div>
  );
}
