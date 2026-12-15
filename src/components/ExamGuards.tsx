"use client";

import React, { useEffect } from "react";
import { Grid3x3 } from "lucide-react";
import { toBanglaDigits } from "@/lib/format";

const LEAVE_MESSAGE = "পরীক্ষা চলছে। এখন ছেড়ে গেলে উত্তরগুলো হারিয়ে যাবে। ছেড়ে যাবেন?";

/**
 * Warns before the page is closed, reloaded or navigated away from while `active` is true.
 * Covers the browser's own navigation (beforeunload) and in-app links (capture-phase click on
 * same-origin anchors). Browser back/forward buttons are not intercepted.
 */
export function useExamLeaveGuard(active: boolean): void {
  useEffect(() => {
    if (!active) return;

    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const anchor = (e.target as HTMLElement | null)?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor || anchor.target === "_blank" || anchor.hasAttribute("download")) return;
      const url = new URL(anchor.href, window.location.href);
      if (url.origin !== window.location.origin) return;
      if (url.pathname === window.location.pathname && url.search === window.location.search) return;
      if (!window.confirm(LEAVE_MESSAGE)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    window.addEventListener("beforeunload", onBeforeUnload);
    document.addEventListener("click", onClick, true);
    return () => {
      window.removeEventListener("beforeunload", onBeforeUnload);
      document.removeEventListener("click", onClick, true);
    };
  }, [active]);
}

/** Asks for confirmation, for actions inside the page that would abandon a running exam. */
export function confirmLeaveExam(): boolean {
  return window.confirm(LEAVE_MESSAGE);
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  cancelLabel = "ফিরে যান",
  danger = false,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCancel();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onCancel]);

  if (!open) return null;
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ backgroundColor: "rgba(0,0,0,0.45)" }}
      onClick={onCancel}
    >
      <div
        role="alertdialog"
        aria-modal="true"
        aria-label={title}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md rounded-lg border p-5 space-y-3 shadow-lg"
        style={{ backgroundColor: "var(--bg-elevated)", borderColor: "var(--border-strong)" }}
      >
        <h2 className="text-lg font-bold">{title}</h2>
        <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
          {message}
        </p>
        <div className="flex flex-wrap justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={onCancel}
            className="px-3.5 py-2 rounded-md border text-sm font-medium cursor-pointer"
            style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
          >
            {cancelLabel}
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="px-3.5 py-2 rounded-md text-sm font-semibold text-white cursor-pointer"
            style={{ backgroundColor: danger ? "#dc2626" : "var(--accent)" }}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/** DOM id that QuestionJumpGrid scrolls to; put it on each exam question's wrapper. */
export function examQuestionDomId(index: number): string {
  return `exam-q-${index}`;
}

/** Collapsible grid of question numbers; answered ones are filled. Click jumps to the question. */
export function QuestionJumpGrid({
  total,
  isAnswered,
  open,
  onToggle,
}: {
  total: number;
  isAnswered: (index: number) => boolean;
  open: boolean;
  onToggle: () => void;
}) {
  return (
    <>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 whitespace-nowrap px-2.5 py-1.5 rounded-md border text-xs font-semibold cursor-pointer"
        style={{
          backgroundColor: open ? "var(--accent-soft)" : "var(--bg-surface-alt)",
          borderColor: open ? "var(--accent)" : "var(--border-subtle)",
        }}
      >
        <Grid3x3 className="w-3.5 h-3.5" />
        <span>প্রশ্ন তালিকা</span>
      </button>
      {open && (
        <div className="basis-full grid grid-cols-8 sm:grid-cols-10 md:grid-cols-12 gap-1.5 pt-1">
          {Array.from({ length: total }, (_, i) => {
            const answered = isAnswered(i);
            return (
              <button
                key={i}
                type="button"
                onClick={() =>
                  document
                    .getElementById(examQuestionDomId(i))
                    ?.scrollIntoView({ behavior: "smooth", block: "start" })
                }
                aria-label={`প্রশ্ন ${toBanglaDigits(i + 1)}${answered ? " (উত্তর দেওয়া)" : ""}`}
                className="h-8 rounded-md border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: answered ? "var(--accent)" : "var(--bg-surface-alt)",
                  borderColor: answered ? "var(--accent)" : "var(--border-strong)",
                  color: answered ? "#fff" : "var(--text-primary)",
                }}
              >
                {toBanglaDigits(i + 1)}
              </button>
            );
          })}
        </div>
      )}
    </>
  );
}
