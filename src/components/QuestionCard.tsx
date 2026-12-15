"use client";

import React, { useEffect, useState } from "react";
import { Bookmark, CheckCircle2, ExternalLink, Eye, Flag, Pencil, Sparkles, Trash2, XCircle } from "lucide-react";
import { useAppShell } from "./AppShell";
import { useAuth } from "./AuthProvider";
import { ReportQuestionModal } from "./ReportQuestionModal";
import type { EditableQuestion } from "@/lib/content-admin";
import { getSubjectBadgeClass, getSubjectLabel, toBanglaDigits } from "@/lib/format";
import type { AnySubjectKey, MCQQuestion, OptionKey } from "@/lib/types";

const OPTION_KEYS: OptionKey[] = ["ক", "খ", "গ", "ঘ"];

/** Questions from this year onward get the "সর্বশেষ" badge. */
export const LATEST_EXAM_YEAR = 2024;

/** "[খাদ্য অধিদপ্তর - ২০২৩]" for exam questions, "[অনুশীলনী]" for practice ones (year 0). */
export function formatExamTag(q: Pick<MCQQuestion, "examOrg" | "year">) {
  if (!q.year) return `[${q.examOrg || "অনুশীলনী"}]`;
  return `[${q.examOrg} - ${toBanglaDigits(q.year)}]`;
}

function isUrl(value: string) {
  return /^https?:\/\//i.test(value);
}

function hostnameOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
}

export function QuestionCard<
  T extends Omit<MCQQuestion, "subject"> & { subject: AnySubjectKey }
>({
  question,
  index,
  mode,
  isBookmarked = false,
  onToggleBookmark,
  onEdit,
  onDelete,
  showSubjectBadge = false,
  onAnswered,
}: {
  question: T;
  index: number;
  mode: "guide" | "practice";
  isBookmarked?: boolean;
  onToggleBookmark?: (questionId: string) => void;
  onEdit?: (question: T) => void;
  onDelete?: (question: T) => void;
  showSubjectBadge?: boolean;
  /** Practice mode: called each time an option is picked. */
  onAnswered?: (questionId: string, chosen: OptionKey) => void;
}) {
  const { settings, showToast } = useAppShell();
  const { user, isAdmin, openAuthModal } = useAuth();
  const [reportOpen, setReportOpen] = useState(false);
  const [selected, setSelected] = useState<OptionKey | null>(null);
  const [revealed, setRevealed] = useState(mode === "guide");

  useEffect(() => {
    setRevealed(mode === "guide");
    if (mode === "guide") {
      setSelected(null);
    }
  }, [mode]);

  const handleOptionClick = (opt: OptionKey) => {
    if (mode !== "practice") return;
    setSelected(opt);
    setRevealed(true);
    onAnswered?.(question.id, opt);
  };

  const showAnswerBox = mode === "guide" || revealed;

  return (
    <article
      className="print-avoid-break rounded-lg border p-4 sm:p-5"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-subtle)",
      }}
    >
      {/* Header row */}
      <div className="flex items-start justify-between gap-3 mb-3">
        <div className="space-y-2 flex-1">
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span
              className="px-2 py-0.5 rounded-sm border font-bold"
              style={{
                backgroundColor: "var(--bg-surface-alt)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            >
              প্রশ্ন {toBanglaDigits(index + 1)}
            </span>
            {showSubjectBadge && (
              <span
                className={`px-2 py-0.5 rounded-sm border font-medium ${getSubjectBadgeClass(
                  question.subject
                )}`}
              >
                {getSubjectLabel(question.subject)}
              </span>
            )}
            {question.year >= LATEST_EXAM_YEAR && (
              <span
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-sm border font-bold"
                style={{
                  backgroundColor: "var(--highlight-bg)",
                  borderColor: "var(--highlight-border)",
                  color: "var(--highlight-text)",
                }}
              >
                <Sparkles className="w-3 h-3" />
                সর্বশেষ
              </span>
            )}
            {question.subtopic && (
              <span
                className="px-2 py-0.5 rounded-sm border"
                style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
              >
                {question.subtopic}
              </span>
            )}
            <span style={{ color: "var(--text-muted)" }}>
              {question.week > 0
                ? `সপ্তাহ ${toBanglaDigits(question.week)}`
                : (question as { examSetId?: string }).examSetId
                  ? "পরীক্ষাভিত্তিক"
                  : "ব্যাংক প্রস্তুতি"}
              {question.examCategory ? ` • ${question.examCategory}` : ""}
            </span>
          </div>

          <h4
            className="font-semibold text-lg leading-relaxed"
            style={{ color: "var(--text-primary)" }}
          >
            {question.question}{" "}
            <span
              className="font-medium text-base inline break-words"
              style={{ color: "var(--accent-text)" }}
            >
              {formatExamTag(question)}
            </span>
          </h4>
        </div>

        {/* Action buttons */}
        <div className="no-print flex items-center gap-1.5 shrink-0">
          {onToggleBookmark && (
            <button
              type="button"
              onClick={() => onToggleBookmark(question.id)}
              title={isBookmarked ? "বুকমার্ক সরান" : "বুকমার্ক করুন"}
              className="p-1.5 rounded-md border transition-colors cursor-pointer"
              style={{
                borderColor: isBookmarked ? "var(--accent)" : "var(--border-subtle)",
                backgroundColor: isBookmarked ? "var(--accent-soft)" : "transparent",
                color: isBookmarked ? "var(--accent-text)" : "var(--text-muted)",
              }}
            >
              <Bookmark className="w-4 h-4" fill={isBookmarked ? "currentColor" : "none"} />
            </button>
          )}
          {!isAdmin && (
            <button
              type="button"
              onClick={() => (user ? setReportOpen(true) : openAuthModal("login"))}
              title="প্রশ্নে ভুল থাকলে অ্যাডমিনকে জানান"
              className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md border text-xs font-medium transition-colors cursor-pointer"
              style={{ borderColor: "var(--border-subtle)", color: "var(--text-muted)" }}
            >
              <Flag className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">রিপোর্ট</span>
            </button>
          )}
          {isAdmin && onEdit && (
            <button
              type="button"
              onClick={() => onEdit(question)}
              title="প্রশ্ন, অপশন, উত্তর বা ব্যাখ্যা এডিট করুন"
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs font-medium transition-colors cursor-pointer"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-surface-alt)",
                color: "var(--text-primary)",
              }}
            >
              <Pencil className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">এডিট</span>
            </button>
          )}
          {isAdmin && onDelete && (
            <button
              type="button"
              onClick={() => onDelete(question)}
              title="প্রশ্ন মুছে ফেলুন"
              className="p-1.5 rounded-md border text-rose-700 hover:bg-rose-500/10 transition-colors cursor-pointer"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              <Trash2 className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Options Grid (1 or 2 columns from Settings) */}
      <div
        className={
          settings.optionColumns === 1
            ? "grid grid-cols-1 gap-2.5 my-3"
            : "grid grid-cols-1 sm:grid-cols-2 gap-2.5 my-3"
        }
      >
        {OPTION_KEYS.map((opt) => {
          const isCorrect = question.correctAnswer === opt;
          const isSelected = selected === opt;

          let optionStyle: React.CSSProperties = {
            backgroundColor: "var(--bg-surface-alt)",
            borderColor: "var(--border-subtle)",
            color: "var(--text-primary)",
          };

          if (showAnswerBox && isCorrect) {
            optionStyle = {
              backgroundColor: "var(--answer-bg)",
              borderColor: "var(--answer-border)",
              color: "var(--answer-text)",
            };
          } else if (mode === "practice" && revealed && isSelected && !isCorrect) {
            optionStyle = {
              backgroundColor: "rgba(185, 28, 28, 0.1)",
              borderColor: "rgba(185, 28, 28, 0.45)",
              color: "#991b1b",
            };
          }

          return (
            <button
              key={opt}
              type="button"
              disabled={mode === "guide"}
              onClick={() => handleOptionClick(opt)}
              className={`text-left px-3.5 py-2.5 rounded-md border text-base leading-relaxed flex items-center justify-between gap-2 transition-all break-words ${
                mode === "practice" ? "cursor-pointer hover:opacity-90" : "cursor-default"
              }`}
              style={optionStyle}
            >
              <span>
                <span className="font-bold mr-1.5">{opt})</span>
                {question.options[opt]}
              </span>
              {showAnswerBox && isCorrect && (
                <CheckCircle2 className="w-4 h-4 shrink-0" />
              )}
              {mode === "practice" && revealed && isSelected && !isCorrect && (
                <XCircle className="w-4 h-4 shrink-0" />
              )}
            </button>
          );
        })}
      </div>

      {/* Practice mode reveal trigger */}
      {mode === "practice" && !showAnswerBox && (
        <div className="no-print mt-2">
          <button
            type="button"
            onClick={() => setRevealed(true)}
            className="inline-flex items-center gap-1.5 text-sm font-semibold px-3 py-1.5 rounded-md border cursor-pointer"
            style={{
              borderColor: "var(--border-subtle)",
              backgroundColor: "var(--bg-surface-alt)",
              color: "var(--accent-text)",
            }}
          >
            <Eye className="w-4 h-4" />
            <span>উত্তর ও ব্যাখ্যা দেখুন</span>
          </button>
        </div>
      )}

      {/* Guide-book left-bordered Answer & Explanation strip */}
      {showAnswerBox && (
        <div
          className="mt-3 rounded-r-md border border-l-4 px-4 py-3 text-base leading-relaxed"
          style={{
            backgroundColor: "var(--answer-bg)",
            borderColor: "var(--border-subtle)",
            borderLeftColor: "var(--answer-border)",
            color: "var(--answer-text)",
          }}
        >
          <div className="font-bold mb-1">
            সঠিক উত্তর: {question.correctAnswer}) {question.options[question.correctAnswer]}
          </div>
          {question.explanation && (
            <div className="opacity-95">
              <span className="font-semibold">ব্যাখ্যা: </span>
              {question.explanation}
            </div>
          )}
          {question.source && (
            <div className="mt-1.5 text-xs opacity-80 break-all">
              <span className="font-semibold">সূত্র: </span>
              {isUrl(question.source) ? (
                <a
                  href={question.source}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 underline"
                >
                  {hostnameOf(question.source)}
                  <ExternalLink className="w-3 h-3 no-print" />
                </a>
              ) : (
                question.source
              )}
            </div>
          )}
        </div>
      )}
      {reportOpen && (
        <ReportQuestionModal
          question={question as unknown as EditableQuestion}
          onClose={() => setReportOpen(false)}
          onDone={() => showToast("রিপোর্ট অ্যাডমিনের কাছে পাঠানো হয়েছে। ধন্যবাদ!")}
        />
      )}
    </article>
  );
}
