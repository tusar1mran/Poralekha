"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, FileText, Loader2, Shuffle } from "lucide-react";
import { useAppShell } from "./AppShell";
import { useProgress } from "./ProgressProvider";
import { BankModelTestRunner } from "./BankModelTestRunner";
import { PrepareTips } from "./PrepareTips";
import { QuestionCard } from "./QuestionCard";
import { Skeleton } from "./PageSkeleton";
import {
  fetchExam,
  fetchExamSets,
  fetchSetQuestions,
  getCachedExam,
  getCachedExamSets,
} from "@/lib/exam-client";
import { shuffle } from "@/lib/custom-exam";
import { getSubjectLabel, toBanglaDigits } from "@/lib/format";
import type { BankMCQQuestion, BankModelTest, Exam, ExamSet, MCQQuestion } from "@/lib/types";

const card = { backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" } as const;
const field = { backgroundColor: "var(--bg-surface-alt)", borderColor: "var(--border-subtle)" } as const;
const PAGE = 30;

/** Preparation page for one exam organisation, built from its past papers. */
export function PrepareOrgClient({ examId }: { examId: string }) {
  const { showToast } = useAppShell();
  const { progress, dispatchProgress } = useProgress();

  const [exam, setExam] = useState<Exam | null>(() => getCachedExam(examId) ?? null);
  const [sets, setSets] = useState<ExamSet[]>(() =>
    (getCachedExamSets() ?? []).filter((s) => s.examId === examId)
  );
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [questions, setQuestions] = useState<MCQQuestion[]>([]);
  const [loaded, setLoaded] = useState(0);

  const [subject, setSubject] = useState("");
  const [topic, setTopic] = useState("");
  const [year, setYear] = useState("");
  const [mode, setMode] = useState<"guide" | "practice">("practice");
  const [visible, setVisible] = useState(PAGE);
  const [testCount, setTestCount] = useState(30);
  const [custom, setCustom] = useState<BankModelTest | null>(null);

  const load = useCallback(async () => {
    try {
      const [e, all] = await Promise.all([fetchExam(examId), fetchExamSets()]);
      if (!e) {
        setState("missing");
        return;
      }
      const mine = all.filter((s) => s.examId === examId);
      setExam(e);
      setSets(mine);
      setState("ready");
      const BATCH = 8;
      for (let i = 0; i < mine.length; i += BATCH) {
        const chunk = mine.slice(i, i + BATCH);
        const lists = await Promise.all(chunk.map((s) => fetchSetQuestions(s.id).catch(() => [])));
        const incoming = lists.flatMap((list, idx) =>
          list.map((q) => ({ ...q, examSetId: q.examSetId ?? chunk[idx].id }))
        );
        setQuestions((prev) => [...prev, ...incoming]);
        setLoaded(Math.min(i + BATCH, mine.length));
      }
    } catch {
      setState("error");
    }
  }, [examId]);

  useEffect(() => {
    setQuestions([]);
    setLoaded(0);
    void load();
  }, [load]);

  const subjects = useMemo(() => {
    const m = new Map<string, { count: number; topics: Set<string> }>();
    for (const q of questions) {
      const e = m.get(q.subject) ?? { count: 0, topics: new Set<string>() };
      e.count += 1;
      if (q.topic) e.topics.add(q.topic);
      m.set(q.subject, e);
    }
    return [...m.entries()].sort((a, b) => b[1].count - a[1].count);
  }, [questions]);

  // Topics ranked by how often they appear: the most repeated ones are the ones to prepare first.
  const topics = useMemo(() => {
    const m = new Map<string, number>();
    for (const q of questions) {
      if (subject && q.subject !== subject) continue;
      m.set(q.topic, (m.get(q.topic) ?? 0) + 1);
    }
    return [...m.entries()].sort((a, b) => b[1] - a[1]);
  }, [questions, subject]);

  const years = useMemo(
    () => [...new Set(questions.map((q) => Number(q.year)).filter(Boolean))].sort((a, b) => b - a),
    [questions]
  );

  const filtered = useMemo(
    () =>
      questions.filter(
        (q) =>
          (!subject || q.subject === subject) &&
          (!topic || q.topic === topic) &&
          (!year || Number(q.year) === Number(year))
      ),
    [questions, subject, topic, year]
  );

  useEffect(() => setVisible(PAGE), [subject, topic, year]);

  const buildTest = () => {
    if (!exam || filtered.length === 0) {
      showToast("নির্বাচিত অংশে কোনো প্রশ্ন নেই।");
      return;
    }
    const picked = shuffle(filtered).slice(0, Math.max(5, Math.min(testCount, 200)));
    const scope = [subject && getSubjectLabel(subject as MCQQuestion["subject"]), topic].filter(Boolean).join(" • ");
    setCustom({
      id: `prep-${exam.id}-${Date.now()}`,
      title: `${exam.shortName} — ${scope || "সব বিষয়"} (${toBanglaDigits(picked.length)}টি প্রশ্ন)`,
      examType: exam.shortName,
      description: "বিগত বছরের প্রশ্ন থেকে র‍্যান্ডম প্রস্তুতি টেস্ট",
      totalMarks: picked.length,
      durationMinutes: Math.max(10, Math.round(picked.length * 0.6)),
      negativeMark: exam.negativeMark,
      questions: picked as unknown as BankMCQQuestion[],
    });
  };

  if (state === "loading") {
    return (
      <div className="space-y-4">
        <Skeleton className="h-24" />
        <Skeleton className="h-40" />
      </div>
    );
  }
  if (state === "missing" || state === "error" || !exam) {
    return (
      <div className="space-y-3">
        <p>{state === "error" ? "লোড করা যায়নি।" : "পরীক্ষাটি পাওয়া যায়নি।"}</p>
        <Link href="/prepare" className="text-sm" style={{ color: "var(--accent-text)" }}>
          ← সব পরীক্ষা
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
          <ArrowLeft className="w-4 h-4" /> {exam.name} প্রস্তুতিতে ফিরে যান
        </button>
        <BankModelTestRunner
          modelTest={custom}
          bookmarks={progress.bookmarks}
          attempts={progress.bankTestAttempts ?? []}
          onToggleBookmark={(id) =>
            void dispatchProgress({ action: "toggleBookmark", questionId: id }).catch(() => undefined)
          }
          onAttemptSaved={() => showToast("মডেল টেস্টের রেজাল্ট সেভ হয়েছে!")}
        />
      </div>
    );
  }

  const past = sets.filter((s) => s.kind === "past");
  const loading = loaded < sets.length;
  const yearRange = years.length ? `${toBanglaDigits(years[years.length - 1])}–${toBanglaDigits(years[0])}` : "";
  const items = filtered.slice(0, visible);

  return (
    <div className="space-y-6">
      <div className="rounded-lg border p-5 space-y-1" style={card}>
        <Link href="/prepare" className="text-xs" style={{ color: "var(--accent-text)" }}>
          ← সব পরীক্ষা
        </Link>
        <h1 className="text-xl sm:text-2xl font-bold">{exam.name} — প্রস্তুতি</h1>
        <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
          {toBanglaDigits(past.length)}টি বিগত পরীক্ষা • {toBanglaDigits(questions.length)}টি প্রশ্ন
          {yearRange && ` • ${yearRange}`}
          {loading && ` • লোড হচ্ছে (${toBanglaDigits(loaded)}/${toBanglaDigits(sets.length)})`}
        </p>
      </div>

      <PrepareTips exam={exam} sets={sets} questions={questions} loading={loading} />

      <section className="rounded-lg border p-4 sm:p-5 space-y-3" style={card}>
        <h2 className="font-bold">বিষয় অনুযায়ী প্রস্তুতি</h2>
        <div className="grid gap-2 grid-cols-2 sm:grid-cols-3 lg:grid-cols-5">
          <button
            type="button"
            onClick={() => {
              setSubject("");
              setTopic("");
            }}
            className="rounded-lg border p-3 text-left cursor-pointer"
            style={{ ...field, ...(subject === "" ? { borderColor: "var(--accent)" } : {}) }}
          >
            <div className="font-semibold text-sm">সব বিষয়</div>
            <div className="text-xs" style={{ color: "var(--text-muted)" }}>
              {toBanglaDigits(questions.length)}টি প্রশ্ন
            </div>
          </button>
          {subjects.map(([key, v]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setSubject(key);
                setTopic("");
              }}
              className="rounded-lg border p-3 text-left cursor-pointer"
              style={{ ...field, ...(subject === key ? { borderColor: "var(--accent)" } : {}) }}
            >
              <div className="font-semibold text-sm">{getSubjectLabel(key as MCQQuestion["subject"])}</div>
              <div className="text-xs" style={{ color: "var(--text-muted)" }}>
                {toBanglaDigits(v.count)}টি প্রশ্ন • {toBanglaDigits(v.topics.size)}টি টপিক
              </div>
            </button>
          ))}
        </div>

        <h3 className="text-sm font-semibold pt-1">বারবার আসা টপিক (বেশি প্রশ্ন আগে)</h3>
        <div className="flex flex-wrap gap-2">
          {topics.map(([t, n]) => (
            <button
              key={t}
              type="button"
              onClick={() => setTopic(topic === t ? "" : t)}
              className="rounded-full border px-3 py-1 text-xs cursor-pointer"
              style={{ ...field, ...(topic === t ? { borderColor: "var(--accent)", fontWeight: 700 } : {}) }}
            >
              {t} ({toBanglaDigits(n)})
            </button>
          ))}
        </div>
      </section>

      <section className="rounded-lg border p-4 sm:p-5 space-y-3" style={card}>
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-muted)" }}>
              সাল
            </label>
            <select
              value={year}
              onChange={(e) => setYear(e.target.value)}
              className="rounded-md border px-3 py-2 text-sm"
              style={field}
            >
              <option value="">সব সাল</option>
              {years.map((y) => (
                <option key={y} value={y}>
                  {toBanglaDigits(y)}
                </option>
              ))}
            </select>
          </div>
          <div className="inline-flex rounded-md border p-0.5 text-xs font-medium" style={field}>
            {(["practice", "guide"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => setMode(m)}
                className="px-2.5 py-1.5 rounded-sm cursor-pointer"
                style={mode === m ? { backgroundColor: "var(--accent)", color: "#fff" } : undefined}
              >
                {m === "guide" ? "উত্তরসহ" : "প্র্যাকটিস"}
              </button>
            ))}
          </div>
          <div className="flex items-end gap-2 ml-auto">
            <input
              type="number"
              min={5}
              max={200}
              value={testCount}
              onChange={(e) => setTestCount(Number(e.target.value) || 30)}
              className="w-20 rounded-md border px-3 py-2 text-sm"
              style={field}
              aria-label="প্রশ্ন সংখ্যা"
            />
            <button
              type="button"
              onClick={buildTest}
              disabled={filtered.length === 0}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-sm font-semibold text-white cursor-pointer disabled:opacity-50"
              style={{ backgroundColor: "var(--accent)" }}
            >
              <Shuffle className="w-4 h-4" /> এই অংশের মডেল টেস্ট
            </button>
          </div>
        </div>
        <p className="text-sm font-semibold">
          {toBanglaDigits(filtered.length)}টি প্রশ্ন
          {loading && <Loader2 className="inline w-3.5 h-3.5 ml-2 animate-spin" />}
        </p>
        <div className="space-y-4">
          {items.map((q, idx) => (
            <QuestionCard
              key={q.id}
              question={q}
              index={idx}
              mode={mode}
              isBookmarked={progress.bookmarks.includes(q.id)}
              onToggleBookmark={(id) =>
                void dispatchProgress({ action: "toggleBookmark", questionId: id }).catch(() => undefined)
              }
            />
          ))}
        </div>
        {filtered.length > visible && (
          <button
            type="button"
            onClick={() => setVisible((v) => v + PAGE)}
            className="w-full rounded-md border py-2 text-sm font-semibold cursor-pointer"
            style={field}
          >
            আরও দেখুন
          </button>
        )}
      </section>

      <section className="rounded-lg border p-4 sm:p-5 space-y-3" style={card}>
        <h2 className="font-bold">বছরভিত্তিক পরীক্ষা</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {past.map((s) => (
            <Link
              key={s.id}
              href={`/questions/exam/${exam.id}/${s.id}`}
              className="flex items-center gap-2 rounded-lg border px-3 py-2.5 text-sm hover:border-[var(--accent)]"
              style={field}
            >
              <FileText className="w-4 h-4 shrink-0" />
              <span className="min-w-0 flex-1 leading-snug">{s.title}</span>
              <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                {toBanglaDigits(s.questionCount)}টি
              </span>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
