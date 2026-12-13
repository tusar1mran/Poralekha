"use client";

import { toBanglaDigits } from "@/lib/format";
import React, { useRef, useState } from "react";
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
  const [loaded, setLoaded] = useState<{ names: string[]; bundles: ExamBundle[] } | null>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [report, setReport] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<{
    exam: string;
    title: string;
    bundle: number;
    bundles: number;
    doneSets: number;
    totalSets: number;
    doneQ: number;
    totalQ: number;
    startedAt: number;
  } | null>(null);

  const run = async () => {
    setError("");
    setReport("");

    // Bundle mode with files chosen from disk: import those without going through the textarea.
    let bundles: ExamBundle[] | null = !target && loaded ? loaded.bundles : null;
    let parsed: unknown = null;
    if (!bundles) {
      try {
        parsed = JSON.parse(text);
      } catch (e) {
        setError(`JSON সঠিক নয়: ${e instanceof Error ? e.message : "parse error"}`);
        return;
      }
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
        bundles = bundles ?? ((Array.isArray(parsed) ? parsed : [parsed]) as ExamBundle[]);
        if (bundles.some((b) => !b?.exam?.name || !Array.isArray(b.sets))) {
          throw new Error('প্রতিটি bundle-এ "exam" (name সহ) এবং "sets" array দিন।');
        }
        let known = exams;
        const lines: string[] = [];
        let errs: string[] = [];
        let done = 0;
        const totalSets = bundles.reduce((n, b) => n + (b.sets?.length ?? 0), 0);
        const totalQ = bundles.reduce(
          (n, b) => n + (b.sets ?? []).reduce((m, s) => m + (s.questions?.length ?? 0), 0),
          0
        );
        let doneSets = 0;
        let doneQ = 0;
        const startedAt = Date.now();
        const bundleCount = bundles.length;
        for (const bundle of bundles) {
          done += 1;
          setProgress({
            exam: bundle.exam.name, title: "", bundle: done, bundles: bundleCount,
            doneSets, totalSets, doneQ, totalQ, startedAt,
          });
          try {
            const res = await importExamBundle(bundle, known, (p) => {
              if (p.done) {
                doneSets += 1;
                doneQ += p.questions;
              }
              setProgress({
                exam: bundle.exam.name, title: p.title, bundle: done, bundles: bundleCount,
                doneSets, totalSets, doneQ, totalQ, startedAt,
              });
            });
            known = [...known.filter((e) => e.id !== res.examId), { id: res.examId } as Exam];
            lines.push(
              `${bundle.exam.name}: ${res.sets}টি সেট, ${res.added}টি প্রশ্ন যোগ, ${res.skipped}টি বাদ (ডুপ্লিকেট)`
            );
            errs = errs.concat(res.errors);
          } catch (e) {
            lines.push(`${bundle.exam.name}: ব্যর্থ — ${e instanceof Error ? e.message : "অজানা ত্রুটি"}`);
          }
        }
        setReport(lines.join("\n") + (errs.length ? `\nত্রুটি:\n${errs.join("\n")}` : ""));
        onDone();
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "ইমপোর্ট ব্যর্থ হয়েছে।");
    } finally {
      setBusy(false);
      setProgress(null);
    }
  };

  const onFiles = async (files: FileList | File[] | null) => {
    const rawList = files ? Array.from(files) : [];
    if (fileInputRef.current) fileInputRef.current.value = "";
    if (rawList.length === 0) return;

    setError("");
    setReport("");

    let jsonFiles = rawList.filter((f) => f.name.toLowerCase().endsWith(".json"));
    if (!target && jsonFiles.length > 1) {
      jsonFiles = jsonFiles.filter((f) => !f.name.startsWith("_"));
    }
    if (jsonFiles.length === 0) {
      setError("কোনো .json ফাইল পাওয়া যায়নি।");
      return;
    }

    if (target) {
      setText(await jsonFiles[0].text());
      return;
    }
    const names: string[] = [];
    const bundles: ExamBundle[] = [];
    const problems: string[] = [];
    for (const file of jsonFiles) {
      try {
        const data = JSON.parse((await file.text()).replace(/^\uFEFF/, "")) as unknown;
        const list = (Array.isArray(data) ? data : [data]) as ExamBundle[];
        bundles.push(...list);
        names.push(file.name);
      } catch (e) {
        problems.push(`${file.name}: JSON সঠিক নয় (${e instanceof Error ? e.message : "parse error"})`);
      }
    }
    setText("");
    setLoaded(bundles.length ? { names, bundles } : null);
    if (problems.length) setError(problems.join("\n"));
  };

  const handleDrop = async (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    if (busy) return;
    const files = await extractDroppedFiles(e.dataTransfer);
    await onFiles(target ? files.slice(0, 1) : files);
  };

  const loadedSummary = loaded
    ? `${loaded.names.length}টি ফাইল • ${loaded.bundles.length}টি সংস্থা • ${loaded.bundles.reduce(
        (n, b) => n + (b.sets?.length ?? 0),
        0
      )}টি সেট • ${loaded.bundles.reduce(
        (n, b) => n + (b.sets ?? []).reduce((m, s) => m + (s.questions?.length ?? 0), 0),
        0
      )}টি প্রশ্ন`
    : "";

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
              : "একটি bundle পেস্ট করুন, অথবা নিচে একসাথে একাধিক .json ফাইল বেছে নিন (exam-bundles/ ফোল্ডারের সব ফাইল)। একই পরীক্ষা বা সেট আবার দিলে আপডেট হবে এবং নতুন প্রশ্ন যোগ হবে (ডুপ্লিকেট বাদ)। kind: \"past\" (বছরের প্রশ্ন) বা \"model\"।"}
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
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            multiple={!target}
            onChange={(e) => void onFiles(e.target.files)}
            className="hidden"
          />
          <div
            role="button"
            tabIndex={0}
            onClick={() => !busy && fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if ((e.key === "Enter" || e.key === " ") && !busy) {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            onDragEnter={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!busy) setDragging(true);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!busy) setDragging(true);
            }}
            onDragLeave={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (!e.currentTarget.contains(e.relatedTarget as Node | null)) {
                setDragging(false);
              }
            }}
            onDrop={(e) => void handleDrop(e)}
            className="rounded-lg border-2 border-dashed px-4 py-5 text-center transition-colors cursor-pointer select-none"
            style={{
              borderColor: dragging ? "var(--accent)" : "var(--border-strong)",
              backgroundColor: dragging ? "var(--accent-soft)" : "var(--bg-surface-alt)",
            }}
          >
            <Upload className="w-6 h-6 mx-auto mb-1.5" style={{ color: "var(--accent-text)" }} />
            <p className="text-xs sm:text-sm font-medium">
              {target
                ? "এখানে .json ফাইল টেনে আনুন (Drag & Drop) অথবা ক্লিক করে বেছে নিন"
                : "এখানে এক বা একাধিক .json ফাইল (বা পুরো exam-bundles ফোল্ডার) Drag & Drop করুন, অথবা ক্লিক করে বেছে নিন"}
            </p>
          </div>
          {loaded && !target && (
            <div
              className="text-sm rounded border px-3 py-2 flex items-center justify-between gap-2"
              style={{ borderColor: "var(--accent)", backgroundColor: "var(--accent-soft)" }}
            >
              <span>নির্বাচিত: {loadedSummary}</span>
              <button
                type="button"
                disabled={busy}
                onClick={() => setLoaded(null)}
                className="text-xs underline shrink-0 cursor-pointer disabled:opacity-50"
              >
                মুছুন
              </button>
            </div>
          )}
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={12}
            spellCheck={false}
            className="w-full rounded-md border px-3 py-2 text-xs font-mono"
            style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
            placeholder="এখানে JSON পেস্ট করুন"
          />
          {progress && <ImportProgressBar p={progress} />}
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
              disabled={busy || (!text.trim() && !(loaded && !target))}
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

function fmtDuration(ms: number) {
  const s = Math.max(0, Math.round(ms / 1000));
  const m = Math.floor(s / 60);
  return m > 0 ? `${toBanglaDigits(m)} মি ${toBanglaDigits(s % 60)} সে` : `${toBanglaDigits(s)} সে`;
}

/** Live import progress: overall bar by questions, current organisation and paper, time and estimate. */
function ImportProgressBar({
  p,
}: {
  p: {
    exam: string;
    title: string;
    bundle: number;
    bundles: number;
    doneSets: number;
    totalSets: number;
    doneQ: number;
    totalQ: number;
    startedAt: number;
  };
}) {
  const pct = p.totalQ > 0 ? Math.min(100, Math.round((p.doneQ / p.totalQ) * 100)) : 0;
  const elapsed = Date.now() - p.startedAt;
  const eta = p.doneQ > 0 ? (elapsed / p.doneQ) * (p.totalQ - p.doneQ) : null;
  return (
    <div
      role="progressbar"
      aria-valuenow={pct}
      aria-valuemin={0}
      aria-valuemax={100}
      className="rounded-lg border p-3 space-y-2"
      style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-surface-alt)" }}
    >
      <div className="flex items-center justify-between text-sm font-semibold">
        <span>
          {p.exam} ({toBanglaDigits(p.bundle)}/{toBanglaDigits(p.bundles)})
        </span>
        <span>{toBanglaDigits(pct)}%</span>
      </div>
      <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: "var(--border-subtle)" }}>
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{ width: `${pct}%`, backgroundColor: "var(--accent)" }}
        />
      </div>
      <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
        {p.title ? `চলছে: ${p.title}` : "শুরু হচ্ছে..."}
      </p>
      <p className="text-xs" style={{ color: "var(--text-muted)" }}>
        সেট {toBanglaDigits(p.doneSets)}/{toBanglaDigits(p.totalSets)} • প্রশ্ন {toBanglaDigits(p.doneQ)}/
        {toBanglaDigits(p.totalQ)} • সময় {fmtDuration(elapsed)}
        {eta !== null ? ` • আনুমানিক বাকি ${fmtDuration(eta)}` : ""}
      </p>
    </div>
  );
}

async function readEntryFiles(entry: FileSystemEntry): Promise<File[]> {
  if (entry.isFile) {
    const fileEntry = entry as FileSystemFileEntry;
    return new Promise((resolve) => {
      fileEntry.file(
        (f) => resolve([f]),
        () => resolve([])
      );
    });
  }
  if (entry.isDirectory) {
    const dirEntry = entry as FileSystemDirectoryEntry;
    const reader = dirEntry.createReader();
    const entries: FileSystemEntry[] = [];
    while (true) {
      const batch = await new Promise<FileSystemEntry[]>((resolve) => {
        reader.readEntries(
          (list) => resolve(list),
          () => resolve([])
        );
      });
      if (batch.length === 0) break;
      entries.push(...batch);
    }
    const nested = await Promise.all(entries.map(readEntryFiles));
    return nested.flat();
  }
  return [];
}

/** Extracts dropped files, recursively reading folders when dropped from the OS file manager. */
async function extractDroppedFiles(dt: DataTransfer): Promise<File[]> {
  const items = Array.from(dt.items ?? []);
  const entries = items
    .map((item) => item.webkitGetAsEntry?.() ?? null)
    .filter((entry): entry is FileSystemEntry => entry !== null);

  if (entries.length > 0) {
    const all = (await Promise.all(entries.map(readEntryFiles))).flat();
    if (all.length > 0) return all;
  }
  return Array.from(dt.files ?? []);
}
