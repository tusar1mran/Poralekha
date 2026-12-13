"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ChevronRight,
  Clock,
  FileText,
  FolderOpen,
  Loader2,
  Plus,
  Shuffle,
  Trash2,
  Upload,
} from "lucide-react";
import { useAppShell } from "./AppShell";
import { useAuth } from "./AuthProvider";
import { useProgress } from "./ProgressProvider";
import { BankModelTestRunner } from "./BankModelTestRunner";
import { ExamImportModal } from "./ExamImportModal";
import { Skeleton } from "./PageSkeleton";
import { ViewToggle, useViewMode } from "./ViewToggle";
import { deleteExamSet, saveExamSet, slugify } from "@/lib/content-admin";
import {
  buildRandomPool,
  fetchExam,
  fetchExamSets,
  getCachedExam,
  getCachedExamSets,
} from "@/lib/exam-client";
import { examSetDisplayTitle, toBanglaDigits } from "@/lib/format";
import type { BankMCQQuestion, BankModelTest, Exam, ExamSet } from "@/lib/types";

const card = { backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" } as const;
const field = "rounded-md border px-3 py-2 text-sm";
const fieldStyle = { backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" } as const;

export function ExamPageClient({ examId }: { examId: string }) {
  const { isAdmin } = useAuth();
  const { showToast } = useAppShell();
  const { progress, dispatchProgress } = useProgress();

  const [exam, setExam] = useState<Exam | null>(() => getCachedExam(examId) ?? null);
  const [sets, setSets] = useState<ExamSet[]>(() => {
    const all = getCachedExamSets();
    return all ? all.filter((s) => s.examId === examId) : [];
  });
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">(() => {
    const ce = getCachedExam(examId);
    const cs = getCachedExamSets();
    if (ce !== undefined && cs !== undefined) {
      return ce ? "ready" : "missing";
    }
    return "loading";
  });
  const [importOpen, setImportOpen] = useState(false);
  const [view, setView] = useViewMode();

  const load = useCallback(
    async (force = false) => {
      try {
        const [e, all] = await Promise.all([fetchExam(examId, force), fetchExamSets(force)]);
        if (!e) {
          setState("missing");
          return;
        }
        setExam(e);
        setSets(all.filter((s) => s.examId === examId));
        setState("ready");
      } catch {
        setState("error");
      }
    },
    [examId]
  );

  useEffect(() => {
    const ce = getCachedExam(examId);
    const cs = getCachedExamSets();
    if (ce !== undefined && cs !== undefined) {
      if (!ce) {
        setState("missing");
        return;
      }
      setExam(ce);
      setSets(cs.filter((s) => s.examId === examId));
      setState("ready");
      return;
    }
    setState("loading");
    void load();
  }, [examId, load]);

  // Random model test builder
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const [count, setCount] = useState(50);
  const [building, setBuilding] = useState(false);
  const [custom, setCustom] = useState<BankModelTest | null>(null);

  const usable = useMemo(() => sets.filter((s) => s.questionCount > 0), [sets]);
  const chosen = picked ?? new Set(usable.map((s) => s.id));
  const available = usable.filter((s) => chosen.has(s.id)).reduce((n, s) => n + s.questionCount, 0);

  const toggle = (id: string) => {
    const next = new Set(chosen);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setPicked(next);
  };

  const build = async () => {
    if (!exam) return;
    setBuilding(true);
    try {
      const ids = usable.filter((s) => chosen.has(s.id)).map((s) => s.id);
      const want = Math.max(5, Math.min(count, 300));
      const { questions } = await buildRandomPool(ids, want);
      if (questions.length === 0) {
        showToast("নির্বাচিত সেটে কোনো প্রশ্ন নেই।");
        return;
      }
      setCustom({
        id: `rnd-${exam.id}-${Date.now()}`,
        title: `${exam.shortName} — কাস্টম মডেল টেস্ট (${toBanglaDigits(questions.length)}টি প্রশ্ন)`,
        examType: exam.shortName,
        description: "বিভিন্ন সেট থেকে র‍্যান্ডম প্রশ্ন",
        totalMarks: questions.length,
        durationMinutes: Math.max(10, Math.round(questions.length * 0.6)),
        negativeMark: exam.negativeMark,
        questions: questions as unknown as BankMCQQuestion[],
      });
    } catch {
      showToast("মডেল টেস্ট তৈরি করা যায়নি।");
    } finally {
      setBuilding(false);
    }
  };

  // Admin: add a paper
  const [formOpen, setFormOpen] = useState(false);
  const [form, setForm] = useState({ title: "", year: "", kind: "past" as "past" | "model", duration: "60" });

  const addSet = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exam || !form.title.trim()) return;
    const year = form.kind === "past" ? Number(form.year) || null : null;
    const set: ExamSet = {
      id: slugify(`${exam.id}-${form.kind === "past" ? year ?? form.title : form.title}`),
      examId: exam.id,
      title: form.title.trim(),
      year,
      kind: form.kind,
      durationMinutes: Number(form.duration) || 60,
      totalMarks: 0,
      negativeMark: exam.negativeMark,
      questionCount: 0,
      order: sets.length + 1,
    };
    try {
      await saveExamSet(set);
      showToast("সেট তৈরি হয়েছে। এবার প্রশ্ন যোগ করুন।");
      setForm({ title: "", year: "", kind: "past", duration: "60" });
      setFormOpen(false);
      await load(true);
    } catch {
      showToast("সেট তৈরি করা যায়নি।");
    }
  };

  const removeSet = async (s: ExamSet) => {
    if (!window.confirm(`"${examSetDisplayTitle(s)}" এবং এর সব প্রশ্ন স্থায়ীভাবে মুছে ফেলবেন?`)) return;
    try {
      await deleteExamSet(s.id);
      showToast("সেট মুছে ফেলা হয়েছে।");
      await load(true);
    } catch {
      showToast("সেট মুছে ফেলা যায়নি।");
    }
  };

  if (state === "loading") {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-1/3" />
        <Skeleton className="h-4 w-2/3" />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2, 3, 4, 5].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      </div>
    );
  }
  if (state !== "ready" || !exam) {
    return (
      <div className="rounded-lg border p-6 space-y-3" style={card}>
        <p>{state === "missing" ? "পরীক্ষাটি পাওয়া যায়নি।" : "লোড করা যায়নি। আবার চেষ্টা করুন।"}</p>
        <Link href="/questions" className="text-sm underline">
          প্রশ্নব্যাংকে ফিরে যান
        </Link>
      </div>
    );
  }

  if (custom) {
    return (
      <div className="space-y-4">
        <button
          type="button"
          onClick={() => setCustom(null)}
          className="inline-flex items-center gap-1.5 text-sm cursor-pointer"
          style={{ color: "var(--accent-text)" }}
        >
          <FolderOpen className="w-4 h-4" /> {exam.name} ফোল্ডারে ফিরে যান
        </button>
        <BankModelTestRunner
          modelTest={custom}
          bookmarks={progress.bookmarks}
          attempts={progress.bankTestAttempts ?? []}
          onToggleBookmark={(id) => void dispatchProgress({ action: "toggleBookmark", questionId: id }).catch(() => undefined)}
          onAttemptSaved={() => showToast("মডেল টেস্টের রেজাল্ট সেভ হয়েছে!")}
        />
      </div>
    );
  }

  const past = sets.filter((s) => s.kind === "past");
  const models = sets.filter((s) => s.kind === "model");

  const SetRow = ({ s }: { s: ExamSet }) => {
    const grid = view === "grid";
    return (
      <div className="relative">
        <Link
          href={`/questions/exam/${exam.id}/${s.id}`}
          className={
            grid
              ? "group flex flex-col gap-2 rounded-xl border p-4 h-full transition-colors hover:border-[var(--accent)]"
              : "group flex items-center gap-3 rounded-lg border px-3.5 py-3 transition-colors hover:border-[var(--accent)]"
          }
          style={card}
        >
          <FileText
            className={grid ? "w-9 h-9" : "w-5 h-5 shrink-0"}
            strokeWidth={grid ? 1.5 : 2}
            style={{ color: "var(--accent-text)" }}
          />
          <div className="min-w-0 flex-1">
            <div className={`font-semibold leading-snug ${grid && isAdmin ? "pr-8" : ""}`}>{examSetDisplayTitle(s)}</div>
            <div
              className="text-xs mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5"
              style={{ color: "var(--text-muted)" }}
            >
              <span>{toBanglaDigits(s.questionCount)}টি প্রশ্ন</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="w-3 h-3" /> {toBanglaDigits(s.durationMinutes)} মিনিট
              </span>
              {s.negativeMark > 0 && <span>নেগেটিভ {toBanglaDigits(s.negativeMark)}</span>}
            </div>
          </div>
          {!grid && (
            <ChevronRight
              className={`w-4 h-4 shrink-0 opacity-60 group-hover:translate-x-0.5 transition-transform ${isAdmin ? "mr-9" : ""}`}
            />
          )}
        </Link>
        {isAdmin && (
          <button
            type="button"
            onClick={() => void removeSet(s)}
            title="সেট মুছুন"
            className={`absolute right-2 p-1.5 rounded-md border text-rose-700 cursor-pointer ${
              grid ? "top-2" : "top-1/2 -translate-y-1/2"
            }`}
            style={{ ...card, backgroundColor: "var(--bg-surface)" }}
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        )}
      </div>
    );
  };

  const listClass = view === "grid" ? "grid gap-3 sm:grid-cols-2 lg:grid-cols-3" : "space-y-2";

  return (
    <div className="space-y-6">
      <div>
        <nav className="flex flex-wrap items-center gap-1 text-sm" style={{ color: "var(--accent-text)" }}>
          <Link href="/questions" className="hover:underline">
            প্রশ্নব্যাংক
          </Link>
          <ChevronRight className="w-3.5 h-3.5 opacity-60" />
          <span style={{ color: "var(--text-secondary)" }}>{exam.shortName}</span>
        </nav>
        <h1 className="text-xl sm:text-2xl font-bold mt-2 flex items-center gap-2">
          <FolderOpen className="w-6 h-6" style={{ color: "var(--accent)" }} />
          {exam.name}
        </h1>
        {exam.description && (
          <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
            {exam.description}
          </p>
        )}
      </div>

      {isAdmin && (
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setFormOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-semibold text-white cursor-pointer"
            style={{ backgroundColor: "var(--accent)" }}
          >
            <Plus className="w-4 h-4" /> নতুন সেট
          </button>
          <button
            type="button"
            onClick={() => setImportOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border text-sm font-medium cursor-pointer"
            style={card}
          >
            <Upload className="w-4 h-4" /> JSON ইমপোর্ট
          </button>
        </div>
      )}

      {isAdmin && formOpen && (
        <form onSubmit={addSet} className="rounded-lg border p-4 grid gap-3 sm:grid-cols-5 items-end" style={card}>
          <label className="text-xs font-semibold sm:col-span-2">
            শিরোনাম
            <input
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="যেমন: ৪৫তম বিসিএস প্রিলি"
              className={`${field} w-full mt-1 font-normal`}
              style={fieldStyle}
              required
            />
          </label>
          <label className="text-xs font-semibold">
            ধরন
            <select
              value={form.kind}
              onChange={(e) => setForm({ ...form, kind: e.target.value as "past" | "model" })}
              className={`${field} w-full mt-1 font-normal`}
              style={fieldStyle}
            >
              <option value="past">বছরের প্রশ্ন</option>
              <option value="model">মডেল টেস্ট</option>
            </select>
          </label>
          {form.kind === "past" ? (
            <label className="text-xs font-semibold">
              সাল
              <input
                type="number"
                value={form.year}
                onChange={(e) => setForm({ ...form, year: e.target.value })}
                className={`${field} w-full mt-1 font-normal`}
                style={fieldStyle}
              />
            </label>
          ) : (
            <span />
          )}
          <label className="text-xs font-semibold">
            সময় (মিনিট)
            <input
              type="number"
              value={form.duration}
              onChange={(e) => setForm({ ...form, duration: e.target.value })}
              className={`${field} w-full mt-1 font-normal`}
              style={fieldStyle}
            />
          </label>
          <button
            type="submit"
            className="px-3 py-2 rounded-md text-sm font-semibold text-white cursor-pointer sm:col-span-5 sm:justify-self-start"
            style={{ backgroundColor: "var(--accent)" }}
          >
            সেট তৈরি করুন
          </button>
        </form>
      )}

      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-bold text-lg flex items-center gap-2">
            <FolderOpen className="w-5 h-5" style={{ color: "var(--accent)" }} /> বিগত বছরের প্রশ্ন
          </h2>
          <ViewToggle mode={view} onChange={setView} />
        </div>
        {past.length === 0 ? (
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            এখনো কোনো সেট যোগ হয়নি।
          </p>
        ) : (
          <div className={listClass}>
            {past.map((s) => (
              <SetRow key={s.id} s={s} />
            ))}
          </div>
        )}
      </section>

      {models.length > 0 && (
        <section className="space-y-3">
          <h2 className="font-bold text-lg flex items-center gap-2">
            <FolderOpen className="w-5 h-5" style={{ color: "var(--accent)" }} /> মডেল টেস্ট
          </h2>
          <div className={listClass}>
            {models.map((s) => (
              <SetRow key={s.id} s={s} />
            ))}
          </div>
        </section>
      )}

      {usable.length > 0 && (
        <section className="rounded-lg border p-4 sm:p-5 space-y-4" style={card}>
          <div>
            <h2 className="font-bold text-lg flex items-center gap-2">
              <Shuffle className="w-5 h-5" style={{ color: "var(--accent-text)" }} />
              নিজের মডেল টেস্ট তৈরি করুন
            </h2>
            <p className="text-sm mt-0.5" style={{ color: "var(--text-secondary)" }}>
              যে সেটগুলো থেকে চান সেগুলো বেছে নিন, প্রশ্ন সংখ্যা দিন — র‍্যান্ডম প্রশ্ন নিয়ে টাইমারসহ পরীক্ষা শুরু হবে।
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {usable.map((s) => {
              const on = chosen.has(s.id);
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => toggle(s.id)}
                  aria-pressed={on}
                  className="px-3 py-1.5 rounded-md border text-xs font-medium cursor-pointer"
                  style={{
                    borderColor: on ? "var(--accent)" : "var(--border-subtle)",
                    backgroundColor: on ? "var(--accent-soft)" : "transparent",
                    color: on ? "var(--accent-text)" : "var(--text-secondary)",
                  }}
                >
                  {examSetDisplayTitle(s)} ({toBanglaDigits(s.questionCount)})
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-xs font-semibold">
              প্রশ্ন সংখ্যা
              <input
                type="number"
                min={5}
                max={300}
                value={count}
                onChange={(e) => setCount(Number(e.target.value))}
                className={`${field} w-28 mt-1 block font-normal`}
                style={fieldStyle}
              />
            </label>
            <p className="text-xs pb-2.5" style={{ color: "var(--text-muted)" }}>
              নির্বাচিত সেটে মোট {toBanglaDigits(available)}টি প্রশ্ন আছে
            </p>
            <button
              type="button"
              disabled={building || available === 0}
              onClick={build}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-md text-sm font-semibold text-white cursor-pointer disabled:opacity-60"
              style={{ backgroundColor: "var(--accent)" }}
            >
              {building ? <Loader2 className="w-4 h-4 animate-spin" /> : <Shuffle className="w-4 h-4" />}
              টেস্ট তৈরি করুন
            </button>
          </div>
        </section>
      )}

      {importOpen && (
        <ExamImportModal exams={[exam]} onClose={() => setImportOpen(false)} onDone={() => void load(true)} />
      )}
    </div>
  );
}
