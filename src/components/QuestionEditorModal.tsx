"use client";

import React, { useEffect, useState } from "react";
import { Save, X } from "lucide-react";
import type { MCQQuestion, OptionKey, SubjectKey } from "@/lib/types";

const EXAM_CATEGORIES = [
  "প্রাথমিক শিক্ষক নিয়োগ",
  "শিক্ষক নিবন্ধন (NTRCA)",
  "বিসিএস (BCS)",
  "খাদ্য অধিদপ্তর",
  "স্বাস্থ্য অধিদপ্তর",
  "বাংলাদেশ রেলওয়ে",
  "মন্ত্রণালয় (অর্থ/স্বরাষ্ট্র/জনপ্রশাসন/পররাষ্ট্র)",
  "এলজিইডি ও অন্যান্য অধিদপ্তর",
  "অন্যান্য সরকারি চাকরি",
];

const SUBJECT_OPTIONS: { key: SubjectKey; label: string }[] = [
  { key: "bangla", label: "বাংলা" },
  { key: "english", label: "ইংরেজি" },
  { key: "math", label: "গণিত" },
  { key: "gk_and_ict", label: "সাধারণ জ্ঞান ও আইসিটি" },
  { key: "focus", label: "সাপ্তাহিক বিশেষ অনুশীলন" },
];

export function QuestionEditorModal({
  open,
  mode,
  initialQuestion,
  defaultWeek = 1,
  defaultSubject = "bangla",
  defaultTopic = "",
  target = "section",
  onClose,
  onSaved,
}: {
  open: boolean;
  mode: "edit" | "create";
  initialQuestion?: MCQQuestion | null;
  defaultWeek?: number;
  defaultSubject?: SubjectKey;
  defaultTopic?: string;
  target?: "section" | "modelTest";
  onClose: () => void;
  onSaved: (saved: MCQQuestion) => void;
}) {
  const [questionText, setQuestionText] = useState("");
  const [optK, setOptK] = useState("");
  const [optKh, setOptKh] = useState("");
  const [optG, setOptG] = useState("");
  const [optGh, setOptGh] = useState("");
  const [correctAnswer, setCorrectAnswer] = useState<OptionKey>("ক");
  const [explanation, setExplanation] = useState("");
  const [examOrg, setExamOrg] = useState("প্রাথমিক সহকারী শিক্ষক নিয়োগ");
  const [examCategory, setExamCategory] = useState("প্রাথমিক শিক্ষক নিয়োগ");
  const [customCategory, setCustomCategory] = useState("");
  const [year, setYear] = useState(2023);
  const [subject, setSubject] = useState<SubjectKey>(defaultSubject);
  const [topic, setTopic] = useState(defaultTopic);
  const [weekNum, setWeekNum] = useState(defaultWeek);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setError("");
    if (mode === "edit" && initialQuestion) {
      setQuestionText(initialQuestion.question);
      setOptK(initialQuestion.options.ক);
      setOptKh(initialQuestion.options.খ);
      setOptG(initialQuestion.options.গ);
      setOptGh(initialQuestion.options.ঘ);
      setCorrectAnswer(initialQuestion.correctAnswer);
      setExplanation(initialQuestion.explanation || "");
      setExamOrg(initialQuestion.examOrg || "");
      const known = EXAM_CATEGORIES.includes(initialQuestion.examCategory);
      if (known) {
        setExamCategory(initialQuestion.examCategory);
        setCustomCategory("");
      } else {
        setExamCategory("__custom__");
        setCustomCategory(initialQuestion.examCategory || "");
      }
      setYear(Number.isInteger(initialQuestion.year) ? initialQuestion.year : 2024);
      setSubject(initialQuestion.subject);
      setTopic(initialQuestion.topic);
      setWeekNum(initialQuestion.week);
    } else {
      setQuestionText("");
      setOptK("");
      setOptKh("");
      setOptG("");
      setOptGh("");
      setCorrectAnswer("ক");
      setExplanation("");
      setExamOrg("প্রাথমিক সহকারী শিক্ষক নিয়োগ");
      setExamCategory("প্রাথমিক শিক্ষক নিয়োগ");
      setCustomCategory("");
      setYear(2024);
      setSubject(defaultSubject);
      setTopic(defaultTopic);
      setWeekNum(defaultWeek);
    }
  }, [open, mode, initialQuestion, defaultWeek, defaultSubject, defaultTopic]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!questionText.trim() || !optK.trim() || !optKh.trim() || !optG.trim() || !optGh.trim()) {
      setError("দয়া করে প্রশ্ন এবং ৪টি অপশনই পূরণ করুন।");
      return;
    }

    const finalCategory =
      examCategory === "__custom__" ? customCategory.trim() || "অন্যান্য সরকারি চাকরি" : examCategory;

    const payload = {
      subject,
      topic: topic.trim() || "সাধারণ অনুশীলন",
      question: questionText.trim(),
      options: {
        ক: optK.trim(),
        খ: optKh.trim(),
        গ: optG.trim(),
        ঘ: optGh.trim(),
      },
      correctAnswer,
      explanation: explanation.trim(),
      examOrg: examOrg.trim() || finalCategory,
      examCategory: finalCategory,
      // 0 = practice question (not from a real exam); keep it as is
      year: Number.isFinite(Number(year)) ? Number(year) : 2024,
    };

    setSaving(true);
    setError("");
    try {
      if (mode === "edit" && initialQuestion) {
        const res = await fetch(
          `/api/weeks/${initialQuestion.week}/questions/${encodeURIComponent(initialQuestion.id)}`,
          {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify(payload),
          }
        );
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "আপডেট ব্যর্থ হয়েছে।");
        }
        onSaved(data.question as MCQQuestion);
      } else {
        const res = await fetch(`/api/weeks/${weekNum}/questions`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            target,
            sectionKey: subject,
            question: payload,
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "সংরক্ষণ ব্যর্থ হয়েছে।");
        }
        onSaved(data.question as MCQQuestion);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "সমস্যা হয়েছে।");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 overflow-y-auto">
      <div
        className="w-full max-w-2xl rounded-lg border shadow-2xl overflow-hidden my-8"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-strong)",
          color: "var(--text-primary)",
        }}
      >
        <div
          className="px-5 py-4 border-b flex items-center justify-between"
          style={{
            backgroundColor: "var(--bg-surface-alt)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <h3 className="font-bold text-base sm:text-lg">
            {mode === "edit" ? "প্রশ্ন, অপশন, উত্তর ও ব্যাখ্যা এডিট করুন" : "নতুন MCQ প্রশ্ন যোগ করুন"}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:opacity-75 cursor-pointer"
            aria-label="বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4 max-h-[80vh] overflow-y-auto">
          {error && (
            <div className="rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-600 px-3.5 py-2.5 text-sm">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {mode === "create" && (
              <div>
                <label className="block text-xs font-semibold mb-1">সপ্তাহ</label>
                <input
                  type="number"
                  min={1}
                  max={24}
                  value={weekNum}
                  onChange={(e) => setWeekNum(Number(e.target.value))}
                  className="w-full rounded-md border px-3 py-2.5 text-sm"
                  style={{
                    backgroundColor: "var(--bg-surface-alt)",
                    borderColor: "var(--border-subtle)",
                  }}
                />
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold mb-1">বিষয়</label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value as SubjectKey)}
                className="w-full rounded-md border px-3 py-2.5 text-sm"
                style={{
                  backgroundColor: "var(--bg-surface-alt)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                {SUBJECT_OPTIONS.map((s) => (
                  <option key={s.key} value={s.key}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>
            <div className={mode === "edit" ? "sm:col-span-2" : ""}>
              <label className="block text-xs font-semibold mb-1">টপিক</label>
              <input
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="যেমন: ধ্বনি ও বর্ণ"
                className="w-full rounded-md border px-3 py-2.5 text-sm"
                style={{
                  backgroundColor: "var(--bg-surface-alt)",
                  borderColor: "var(--border-subtle)",
                }}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">মূল প্রশ্ন</label>
            <textarea
              rows={2}
              value={questionText}
              onChange={(e) => setQuestionText(e.target.value)}
              placeholder="প্রশ্নটি লিখুন..."
              className="w-full rounded-md border px-3 py-2.5 text-sm"
              style={{
                backgroundColor: "var(--bg-surface-alt)",
                borderColor: "var(--border-subtle)",
              }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">অপশন ক</label>
              <input
                type="text"
                value={optK}
                onChange={(e) => setOptK(e.target.value)}
                className="w-full rounded-md border px-3 py-2.5 text-sm"
                style={{
                  backgroundColor: "var(--bg-surface-alt)",
                  borderColor: "var(--border-subtle)",
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">অপশন খ</label>
              <input
                type="text"
                value={optKh}
                onChange={(e) => setOptKh(e.target.value)}
                className="w-full rounded-md border px-3 py-2.5 text-sm"
                style={{
                  backgroundColor: "var(--bg-surface-alt)",
                  borderColor: "var(--border-subtle)",
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">অপশন গ</label>
              <input
                type="text"
                value={optG}
                onChange={(e) => setOptG(e.target.value)}
                className="w-full rounded-md border px-3 py-2.5 text-sm"
                style={{
                  backgroundColor: "var(--bg-surface-alt)",
                  borderColor: "var(--border-subtle)",
                }}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">অপশন ঘ</label>
              <input
                type="text"
                value={optGh}
                onChange={(e) => setOptGh(e.target.value)}
                className="w-full rounded-md border px-3 py-2.5 text-sm"
                style={{
                  backgroundColor: "var(--bg-surface-alt)",
                  borderColor: "var(--border-subtle)",
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block text-xs font-semibold mb-1">সঠিক উত্তর</label>
              <select
                value={correctAnswer}
                onChange={(e) => setCorrectAnswer(e.target.value as OptionKey)}
                className="w-full rounded-md border px-3 py-2.5 text-sm font-bold"
                style={{
                  backgroundColor: "var(--answer-bg)",
                  borderColor: "var(--answer-border)",
                  color: "var(--answer-text)",
                }}
              >
                <option value="ক">ক</option>
                <option value="খ">খ</option>
                <option value="গ">গ</option>
                <option value="ঘ">ঘ</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">প্রতিষ্ঠান / ধরন (ফিল্টারের জন্য)</label>
              <select
                value={examCategory}
                onChange={(e) => setExamCategory(e.target.value)}
                className="w-full rounded-md border px-3 py-2.5 text-sm"
                style={{
                  backgroundColor: "var(--bg-surface-alt)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                {EXAM_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value="__custom__">কাস্টম লিখুন...</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold mb-1">সাল (Year) — অনুশীলনী হলে ০</label>
              <input
                type="number"
                min={0}
                max={2035}
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-full rounded-md border px-3 py-2.5 text-sm"
                style={{
                  backgroundColor: "var(--bg-surface-alt)",
                  borderColor: "var(--border-subtle)",
                }}
              />
            </div>
          </div>

          {examCategory === "__custom__" && (
            <div>
              <label className="block text-xs font-semibold mb-1">কাস্টম পরীক্ষার ধরন</label>
              <input
                type="text"
                value={customCategory}
                onChange={(e) => setCustomCategory(e.target.value)}
                placeholder="যেমন: সমাজসেবা অধিদপ্তর"
                className="w-full rounded-md border px-3 py-2.5 text-sm"
                style={{
                  backgroundColor: "var(--bg-surface-alt)",
                  borderColor: "var(--border-subtle)",
                }}
              />
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold mb-1">
              পরীক্ষার নাম (প্রশ্নের শেষে ব্র্যাকেটে দেখাবে)
            </label>
            <input
              type="text"
              value={examOrg}
              onChange={(e) => setExamOrg(e.target.value)}
              placeholder="যেমন: খাদ্য অধিদপ্তর / ১৭তম শিক্ষক নিবন্ধন"
              className="w-full rounded-md border px-3 py-2.5 text-sm"
              style={{
                backgroundColor: "var(--bg-surface-alt)",
                borderColor: "var(--border-subtle)",
              }}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold mb-1">সংক্ষিপ্ত ব্যাখ্যা</label>
            <textarea
              rows={3}
              value={explanation}
              onChange={(e) => setExplanation(e.target.value)}
              placeholder="কেন এই উত্তরটি সঠিক তার সংক্ষিপ্ত ব্যাখ্যা লিখুন..."
              className="w-full rounded-md border px-3 py-2.5 text-sm"
              style={{
                backgroundColor: "var(--bg-surface-alt)",
                borderColor: "var(--border-subtle)",
              }}
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2 border-t" style={{ borderColor: "var(--border-subtle)" }}>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-md border text-sm font-medium cursor-pointer"
              style={{
                borderColor: "var(--border-subtle)",
                backgroundColor: "var(--bg-surface-alt)",
              }}
            >
              বাতিল
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-sm font-semibold text-white cursor-pointer disabled:opacity-60"
              style={{ backgroundColor: "var(--accent)" }}
            >
              <Save className="w-4 h-4" />
              <span>{saving ? "সেভ হচ্ছে..." : "JSON-এ সেভ করুন"}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
