"use client";

import React, { useState } from "react";
import { Flag, X } from "lucide-react";
import { useAuth } from "./AuthProvider";
import { submitQuestionReport, type EditableQuestion } from "@/lib/content-admin";
import type { ReportReason } from "@/lib/types";

export const REPORT_REASONS: { key: ReportReason; label: string }[] = [
  { key: "wrong_answer", label: "সঠিক উত্তর ভুল" },
  { key: "wrong_question", label: "প্রশ্নে ভুল আছে" },
  { key: "wrong_option", label: "অপশনে ভুল আছে" },
  { key: "wrong_explanation", label: "ব্যাখ্যা ভুল বা অসম্পূর্ণ" },
  { key: "duplicate", label: "প্রশ্নটি ডুপ্লিকেট" },
  { key: "other", label: "অন্যান্য" },
];

export function ReportQuestionModal({
  question,
  onClose,
  onDone,
}: {
  question: EditableQuestion;
  onClose: () => void;
  onDone?: () => void;
}) {
  const { user } = useAuth();
  const [reason, setReason] = useState<ReportReason>("wrong_answer");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    if (reason === "other" && !note.trim()) {
      setError("অন্যান্য নির্বাচন করলে সংক্ষেপে সমস্যাটি লিখুন।");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await submitQuestionReport({
        question,
        reporterUid: user.uid,
        reporterName: user.displayName || "ব্যবহারকারী",
        reason,
        note,
      });
      onDone?.();
      onClose();
    } catch {
      setError("রিপোর্ট পাঠানো যায়নি। কিছুক্ষণ পর আবার চেষ্টা করুন।");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 overflow-y-auto">
      <form
        onSubmit={submit}
        className="w-full max-w-md rounded-lg border shadow-2xl overflow-hidden"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-strong)",
          color: "var(--text-primary)",
        }}
      >
        <div
          className="px-5 py-3.5 border-b flex items-center justify-between"
          style={{ backgroundColor: "var(--bg-surface-alt)", borderColor: "var(--border-subtle)" }}
        >
          <h3 className="font-bold flex items-center gap-2">
            <Flag className="w-4 h-4" /> প্রশ্ন রিপোর্ট করুন
          </h3>
          <button type="button" onClick={onClose} className="p-1 cursor-pointer" aria-label="বন্ধ করুন">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-4">
          <p
            className="text-sm leading-relaxed line-clamp-3"
            style={{ color: "var(--text-secondary)" }}
          >
            {question.question}
          </p>
          <label className="block text-sm font-medium">
            সমস্যার ধরন
            <select
              value={reason}
              onChange={(e) => setReason(e.target.value as ReportReason)}
              className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
            >
              {REPORT_REASONS.map((r) => (
                <option key={r.key} value={r.key}>
                  {r.label}
                </option>
              ))}
            </select>
          </label>
          <label className="block text-sm font-medium">
            বিস্তারিত (ঐচ্ছিক)
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={1000}
              rows={3}
              className="mt-1 w-full rounded-md border px-3 py-2 text-sm"
              style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
              placeholder="কোনটি সঠিক হওয়া উচিত বা কেন ভুল মনে হচ্ছে..."
            />
          </label>
          {error && <p className="text-sm text-rose-600">{error}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-md border text-sm cursor-pointer"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-3.5 py-2 rounded-md text-sm font-semibold text-white cursor-pointer disabled:opacity-60"
              style={{ backgroundColor: "var(--accent)" }}
            >
              {saving ? "পাঠানো হচ্ছে..." : "রিপোর্ট পাঠান"}
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
