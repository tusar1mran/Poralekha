"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, ChevronDown, ChevronUp, History, Trash2 } from "lucide-react";
import { useAppShell } from "./AppShell";
import { useProgress } from "./ProgressProvider";
import { ConfirmDialog } from "./ExamGuards";
import { QuestionCard } from "./QuestionCard";
import { fetchAllQuestions } from "@/lib/content-admin";
import { fetchSetQuestions } from "@/lib/exam-client";
import { toBanglaDigits } from "@/lib/format";
import type { MCQQuestion } from "@/lib/types";

type Kind = "week" | "paper" | "practice" | "custom";
type Filter = "all" | Kind;

interface Row {
  key: string;
  kind: Kind;
  deleteKind: "week" | "bank" | "custom";
  id: string;
  title: string;
  takenAt: string;
  scoreText: string;
  percentage: number;
  correct: number | null;
  wrong: number | null;
  unanswered: number | null;
  mistakeIds: string[];
  /** Exam set that holds the questions, for paper and practice attempts. */
  setId?: string;
}

const KIND_LABEL: Record<Kind, string> = {
  week: "সাপ্তাহিক",
  paper: "প্রশ্নপত্র",
  practice: "প্র্যাকটিস",
  custom: "কাস্টম",
};

const FILTERS: { key: Filter; label: string }[] = [
  { key: "all", label: "সব" },
  { key: "week", label: KIND_LABEL.week },
  { key: "paper", label: KIND_LABEL.paper },
  { key: "practice", label: KIND_LABEL.practice },
  { key: "custom", label: KIND_LABEL.custom },
];

const card = { backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" } as const;

function fmtScore(n: number): string {
  const r = Math.round(n * 100) / 100;
  return toBanglaDigits(Number.isInteger(r) ? String(r) : r.toFixed(2));
}

function fmtDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleString("bn-BD", { dateStyle: "medium", timeStyle: "short" });
}

function MistakeReview({ row }: { row: Row }) {
  const [state, setState] = useState<"idle" | "loading" | "done" | "error">("idle");
  const [open, setOpen] = useState(false);
  const [questions, setQuestions] = useState<MCQQuestion[]>([]);

  const toggle = async () => {
    const next = !open;
    setOpen(next);
    if (!next || state === "loading" || state === "done") return;
    setState("loading");
    try {
      const wanted = new Set(row.mistakeIds);
      let found: MCQQuestion[] = [];
      if (row.setId) {
        found = (await fetchSetQuestions(row.setId)).filter((q) => wanted.has(q.id));
      }
      if (found.length < wanted.size) {
        const have = new Set(found.map((q) => q.id));
        const all = await fetchAllQuestions();
        found = [
          ...found,
          ...(all.filter((q) => wanted.has(q.id) && !have.has(q.id)) as unknown as MCQQuestion[]),
        ];
      }
      setQuestions(found);
      setState("done");
    } catch {
      setState("error");
    }
  };

  return (
    <div className="space-y-3">
      <button
        type="button"
        onClick={() => void toggle()}
        aria-expanded={open}
        className="inline-flex items-center gap-1.5 text-sm font-semibold cursor-pointer"
        style={{ color: "var(--accent-text)" }}
      >
        {open ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        ভুল/বাদ {toBanglaDigits(row.mistakeIds.length)}টি প্রশ্ন দেখুন
      </button>
      {open && state === "loading" && (
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          প্রশ্ন লোড হচ্ছে...
        </p>
      )}
      {open && state === "error" && (
        <p className="text-sm" style={{ color: "var(--text-muted)" }}>
          প্রশ্ন লোড করা যায়নি। ইন্টারনেট সংযোগ দেখে আবার চেষ্টা করুন।
        </p>
      )}
      {open && state === "done" && (
        <div className="space-y-4">
          {questions.length < row.mistakeIds.length && (
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              {toBanglaDigits(row.mistakeIds.length - questions.length)}টি প্রশ্ন আর পাওয়া যায়নি (মুছে ফেলা বা বদলানো হয়েছে)।
            </p>
          )}
          {questions.map((q, i) => (
            <QuestionCard key={q.id} question={q} index={i} mode="guide" showSubjectBadge />
          ))}
        </div>
      )}
    </div>
  );
}

export function TestHistoryClient() {
  const { progress, dispatchProgress } = useProgress();
  const { showToast } = useAppShell();
  const [filter, setFilter] = useState<Filter>("all");
  const [deleting, setDeleting] = useState<Row | null>(null);
  const [clearing, setClearing] = useState(false);

  const rows = useMemo<Row[]>(() => {
    const out: Row[] = [];
    for (const a of progress.modelTestAttempts ?? []) {
      out.push({
        key: `week-${a.id}`,
        kind: "week",
        deleteKind: "week",
        id: a.id,
        title: `সপ্তাহ ${toBanglaDigits(a.week)} মডেল টেস্ট`,
        takenAt: a.takenAt,
        scoreText: `${toBanglaDigits(a.score)}/${toBanglaDigits(a.total)}`,
        percentage: a.percentage,
        correct: a.score,
        wrong: a.wrong ?? null,
        unanswered: a.unanswered ?? null,
        mistakeIds: a.mistakeIds ?? [],
      });
    }
    for (const a of progress.bankTestAttempts ?? []) {
      const practice = a.testId.startsWith("practice-");
      out.push({
        key: `bank-${a.id}`,
        kind: practice ? "practice" : "paper",
        deleteKind: "bank",
        id: a.id,
        title: a.title,
        takenAt: a.takenAt,
        scoreText: `${fmtScore(a.finalScore)}/${toBanglaDigits(a.total)}`,
        percentage: a.percentage,
        correct: a.correct,
        wrong: a.wrong,
        unanswered: a.unanswered,
        mistakeIds: a.mistakeIds ?? [],
        setId: practice ? a.testId.slice("practice-".length) : a.testId,
      });
    }
    for (const a of progress.customTestAttempts ?? []) {
      out.push({
        key: `custom-${a.id}`,
        kind: "custom",
        deleteKind: "custom",
        id: a.id,
        title: a.title,
        takenAt: a.takenAt,
        scoreText: `${fmtScore(a.finalScore)}/${toBanglaDigits(a.total)}`,
        percentage: a.percentage,
        correct: a.correct,
        wrong: a.wrong,
        unanswered: a.unanswered,
        mistakeIds: a.mistakeIds ?? [],
      });
    }
    return out.sort((x, y) => (x.takenAt < y.takenAt ? 1 : -1));
  }, [progress.modelTestAttempts, progress.bankTestAttempts, progress.customTestAttempts]);

  const shown = filter === "all" ? rows : rows.filter((r) => r.kind === filter);
  const avg = shown.length > 0 ? Math.round(shown.reduce((s, r) => s + r.percentage, 0) / shown.length) : 0;
  const best = shown.length > 0 ? Math.max(...shown.map((r) => r.percentage)) : 0;

  const remove = async (row: Row) => {
    setDeleting(null);
    try {
      await dispatchProgress({ action: "deleteTestAttempt", kind: row.deleteKind, id: row.id });
      showToast("ফলাফল মুছে ফেলা হয়েছে।");
    } catch {
      showToast("ফলাফল মুছে ফেলা যায়নি।");
    }
  };

  const clearAll = async () => {
    setClearing(false);
    try {
      await dispatchProgress({ action: "clearTestAttempts" });
      showToast("সব ফলাফল মুছে ফেলা হয়েছে।");
    } catch {
      showToast("ফলাফল মুছে ফেলা যায়নি।");
    }
  };

  return (
    <div className="space-y-5">
      <Link
        href="/"
        className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"
        style={{ color: "var(--accent-text)" }}
      >
        <ArrowLeft className="w-4 h-4" />
        <span>ড্যাশবোর্ডে ফিরুন</span>
      </Link>

      <section className="rounded-lg border p-5 space-y-4" style={card}>
        <div>
          <div className="inline-flex items-center gap-1.5 text-sm font-semibold" style={{ color: "var(--accent-text)" }}>
            <History className="w-4 h-4" />
            <span>পরীক্ষার ইতিহাস</span>
          </div>
          <h1 className="text-2xl font-bold mt-1">পরীক্ষার ফলাফল</h1>
        </div>

        <div className="grid grid-cols-3 gap-3">
          {[
            ["পরীক্ষা", toBanglaDigits(shown.length)],
            ["গড়", `${toBanglaDigits(avg)}%`],
            ["সর্বোচ্চ", `${toBanglaDigits(best)}%`],
          ].map(([label, value]) => (
            <div key={label} className="rounded-md p-3 text-center" style={{ backgroundColor: "var(--bg-surface-alt)" }}>
              <div className="text-xl font-bold">{value}</div>
              <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
                {label}
              </div>
            </div>
          ))}
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <button
                key={f.key}
                type="button"
                onClick={() => setFilter(f.key)}
                aria-pressed={filter === f.key}
                className="px-3 py-1.5 rounded-full border text-xs sm:text-sm font-semibold cursor-pointer"
                style={{
                  backgroundColor: filter === f.key ? "var(--accent)" : "var(--bg-surface-alt)",
                  borderColor: filter === f.key ? "var(--accent)" : "var(--border-subtle)",
                  color: filter === f.key ? "#fff" : "var(--text-secondary)",
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
          {rows.length > 0 && (
            <button
              type="button"
              onClick={() => setClearing(true)}
              className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold cursor-pointer"
              style={{ color: "#dc2626" }}
            >
              <Trash2 className="w-4 h-4" />
              সব মুছুন
            </button>
          )}
        </div>
      </section>

      {shown.length === 0 ? (
        <div className="rounded-lg border p-6 text-center space-y-1" style={card}>
          <p className="font-semibold">এখানে কোনো ফলাফল নেই।</p>
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>
            মডেল টেস্ট বা প্রশ্নপত্রের পরীক্ষা দিলে ফলাফল এখানে জমা হবে।
          </p>
        </div>
      ) : (
        <ul className="space-y-3">
          {shown.map((r) => (
            <li key={r.key} className="rounded-lg border p-4 space-y-2.5" style={card}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <div className="font-bold break-words">{r.title}</div>
                  <div className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                    {KIND_LABEL[r.kind]} •{" "}
                    <span suppressHydrationWarning>{fmtDate(r.takenAt)}</span>
                  </div>
                </div>
                <div className="text-right shrink-0">
                  <div className="font-bold" style={{ color: "var(--accent-text)" }}>
                    {r.scoreText}
                  </div>
                  <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
                    {toBanglaDigits(r.percentage)}%
                  </div>
                </div>
              </div>

              {r.correct !== null && r.wrong !== null && (
                <div className="text-sm" style={{ color: "var(--text-secondary)" }}>
                  সঠিক {toBanglaDigits(r.correct)} • ভুল {toBanglaDigits(r.wrong)}
                  {r.unanswered !== null ? ` • বাদ ${toBanglaDigits(r.unanswered)}` : ""}
                </div>
              )}

              {r.mistakeIds.length > 0 ? (
                <MistakeReview row={r} />
              ) : (
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  {r.wrong === 0 && (r.unanswered ?? 0) === 0
                    ? "কোনো ভুল নেই।"
                    : "এই পুরনো ফলাফলের সাথে ভুল প্রশ্নের তালিকা সংরক্ষিত নেই।"}
                </p>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setDeleting(r)}
                  className="inline-flex items-center gap-1 text-xs font-medium cursor-pointer"
                  style={{ color: "var(--text-muted)" }}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  মুছুন
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={deleting !== null}
        title="ফলাফল মুছবেন?"
        message="এই ফলাফলটি স্থায়ীভাবে মুছে যাবে। এটি ফেরানো যাবে না।"
        confirmLabel="মুছুন"
        danger
        onConfirm={() => deleting && void remove(deleting)}
        onCancel={() => setDeleting(null)}
      />
      <ConfirmDialog
        open={clearing}
        title="সব ফলাফল মুছবেন?"
        message={`${toBanglaDigits(rows.length)}টি ফলাফল স্থায়ীভাবে মুছে যাবে। এটি ফেরানো যাবে না।`}
        confirmLabel="সব মুছুন"
        danger
        onConfirm={() => void clearAll()}
        onCancel={() => setClearing(false)}
      />
    </div>
  );
}
