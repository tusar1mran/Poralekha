"use client";

import React, { useState } from "react";
import { Upload, X } from "lucide-react";
import {
  addQuestionsToSet,
  importExamBundle,
  type ExamBundle,
} from "@/lib/content-admin";
import type { Exam, ExamSet } from "@/lib/types";

const BUNDLE_HINT = `{
  "exam": { "name": "বিসিএস", "shortName": "BCS", "negativeMark": 0.5 },
  "sets": [
    {
      "title": "৪৫তম বিসিএস প্রিলিমিনারি",
      "year": 2024,
      "kind": "past",
      "durationMinutes": 60,
      "questions": [
        {
          "question": "…",
          "options": { "ক": "…", "খ": "…", "গ": "…", "ঘ": "…" },
          "correctAnswer": "খ",
          "explanation": "…",
          "subject": "bangla",
          "topic": "…",
          "source": "…"
        }
      ]
    }
  ]
}`;

const QUESTIONS_HINT = `[
  {
    "question": "…",
    "options": ["ক-এর লেখা", "খ", "গ", "ঘ"],
    "correctAnswer": "ক",
    "explanation": "…"
  }
]`;

/**
 * Admin bulk import. With `target` it takes a JSON array of questions for that paper;
 * without it, a bundle (exam + papers + questions).
 */
export function ExamImportModal({
  exams,
  target,
  onClose,
  onDone,
}: {
  exams: Exam[];
  target?: { exam: Exam; set: ExamSet };
  onClose: () => void;
  onDone: () => void;
}) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState("");

  const run = async () => {
    setError("");
    setReport("");
    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch (e) {
      setError(`JSON সঠিক নয়: ${e instanceof Error ? e.message : "parse error"}`);
      return;
    }
    setBusy(true);
    try {
      if (target) {
        const list = Array.isArray(parsed)
          ? parsed
          : ((parsed as { questions?: unknown[] }).questions ?? null);
        if (!Array.isArray(list)) throw new Error("প্রশ্নের একটি JSON array দিন।");
        const res = await addQuestionsToSet(target.exam, target.set, list);
        setReport(
          `${res.added}টি যোগ হয়েছে, ${res.skipped}টি আগে থেকেই ছিল।` +
            (res.errors.length ? `\nত্রুটি:\n${res.errors.join("\n")}` : "")
        );
        if (res.added > 0) onDone();
      } else {
        const bundles = (Array.isArray(parsed) ? parsed : [parsed]) as ExamBundle[];
        if (bundles.some((b) => !b?.exam?.name || !Array.isArray(b.sets))) {
          throw new Error('প্রতিটি bundle-এ "exam" (name সহ) এবং "sets" array দিন।');
        }
        let known = exams;
        const lines: string[] = [];
        let errs: string[] = [];
        for (const bundle of bundles) {
          const res = await importExamBundle(bundle, known);
          known = [...known.filter((e) => e.id !== res.examId), { id: res.examId } as Exam];
          lines.push(
            `${bundle.exam.name}: ${res.sets}টি সেট, ${res.added}টি প্রশ্ন যোগ, ${res.skipped}টি বাদ (ডুপ্লিকেট)`
          );
          errs = errs.concat(res.errors);
        }
        setReport(lines.join("\n") + (errs.length ? `\nত্রুটি:\n${errs.join("\n")}` : ""));
        onDone();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "ইমপোর্ট ব্যর্থ হয়েছে।");
    } finally {
      setBusy(false);
    }
  };

  const onFile = async (file?: File) => {
    if (file) setText(await file.text());
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55 overflow-y-auto">
      <div
        className="w-full max-w-2xl rounded-lg border shadow-2xl my-8"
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
            <Upload className="w-4 h-4" />
            {target ? `"${target.set.title}"-এ প্রশ্ন ইমপোর্ট` : "পরীক্ষা ও সেট ইমপোর্ট (JSON)"}
          </h3>
          <button type="button" onClick={onClose} className="p-1 cursor-pointer" aria-label="বন্ধ করুন">
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="p-5 space-y-3">
          <p className="text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            {target
              ? "প্রশ্নের JSON array পেস্ট করুন। options চারটির array বা {ক,খ,গ,ঘ} object হতে পারে; correctAnswer ক/খ/গ/ঘ বা A–D। একই প্রশ্ন আবার দিলে বাদ যাবে।"
              : "একটি bundle পেস্ট করুন। একই পরীক্ষা বা সেট আবার দিলে আপডেট হবে এবং নতুন প্রশ্ন যোগ হবে (ডুপ্লিকেট বাদ)। kind: \"past\" (বছরের প্রশ্ন) বা \"model\"।"}
          </p>
          <details className="text-xs">
            <summary className="cursor-pointer font-semibold">উদাহরণ ফরম্যাট</summary>
            <pre
              className="mt-2 p-3 rounded border overflow-x-auto"
              style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-surface-alt)" }}
            >
              {target ? QUESTIONS_HINT : BUNDLE_HINT}
            </pre>
          </details>
          <input
            type="file"
            accept="application/json,.json"
            onChange={(e) => void onFile(e.target.files?.[0])}
            className="text-xs"
          />
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={12}
            spellCheck={false}
            className="w-full rounded-md border px-3 py-2 text-xs font-mono"
            style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
            placeholder="এখানে JSON পেস্ট করুন"
          />
          {error && <p className="text-sm text-rose-600 whitespace-pre-line">{error}</p>}
          {report && <p className="text-sm whitespace-pre-line">{report}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-md border text-sm cursor-pointer"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              বন্ধ করুন
            </button>
            <button
              type="button"
              disabled={busy || !text.trim()}
              onClick={run}
              className="px-3.5 py-2 rounded-md text-sm font-semibold text-white cursor-pointer disabled:opacity-60"
              style={{ backgroundColor: "var(--accent)" }}
            >
              {busy ? "ইমপোর্ট হচ্ছে..." : "ইমপোর্ট করুন"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
