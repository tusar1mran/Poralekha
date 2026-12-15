"use client";

import { History, Minus, Play, Plus, RotateCcw, Shuffle, SlidersHorizontal } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthProvider";
import { CustomExamResult } from "./CustomExamResult";
import { CustomExamRunner } from "./CustomExamRunner";
import { useProgress } from "./ProgressProvider";
import {
  distributeEvenly,
  formatClock,
  pickQuestions,
  readActiveSession,
  scoreExam,
  sourceSubjects,
  writeActiveSession,
  type ExamOrder,
  type ExamQuestion,
  type ExamSession,
  type ExamSource,
} from "@/lib/custom-exam";
import { getSubjectLabel, toBanglaDigits } from "@/lib/format";
import type { AnySubjectKey, BankMCQQuestion, CustomTestAttempt, MCQQuestion, OptionKey } from "@/lib/types";

const QUICK_TOTALS = [10, 20, 30, 50, 100];
const YEAR_OPTIONS = [0, 2024, 2022, 2020, 2018, 2015];
const NEGATIVE_OPTIONS = [0, 0.25, 0.5, 1];
const SECONDS_PER_QUESTION_DEFAULT = 48; // 0.8 minute

type Phase = "setup" | "exam" | "result";

interface RunConfig {
  counts: Record<string, number>;
  order: ExamOrder;
  negativeMark: number;
  timed: boolean;
}

interface ResultState {
  attempt: CustomTestAttempt;
  questions: ExamQuestion[];
  answers: Record<string, OptionKey>;
}

const cardStyle = { backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" } as const;
const inputStyle = {
  backgroundColor: "var(--bg-surface-alt)",
  borderColor: "var(--border-subtle)",
} as const;

function toInt(value: string): number {
  const n = parseInt(value.replace(/[^\d]/g, ""), 10);
  return Number.isFinite(n) ? n : 0;
}

function CustomExamContent({
  govtQuestions,
  bankQuestions,
}: {
  govtQuestions: MCQQuestion[];
  bankQuestions: BankMCQQuestion[];
}) {
  const { user } = useAuth();
  const { progress, dispatchProgress } = useProgress();

  const [phase, setPhase] = useState<Phase>("setup");
  const [source, setSource] = useState<ExamSource>("govt");
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [minYear, setMinYear] = useState(0);
  const [category, setCategory] = useState("");
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [order, setOrder] = useState<ExamOrder>("mixed");
  const [negativeMark, setNegativeMark] = useState(0.5);
  const [timed, setTimed] = useState(true);
  const [autoTime, setAutoTime] = useState(true);
  const [minutesInput, setMinutesInput] = useState("");

  const [session, setSession] = useState<ExamSession | null>(null);
  const [examQuestions, setExamQuestions] = useState<ExamQuestion[]>([]);
  const [result, setResult] = useState<ResultState | null>(null);
  const [lastRun, setLastRun] = useState<RunConfig | null>(null);
  const [resumable, setResumable] = useState<ExamSession | null>(null);

  const questionById = useMemo(() => {
    const map = new Map<string, ExamQuestion>();
    for (const q of [...govtQuestions, ...bankQuestions]) {
      if (!map.has(q.id)) map.set(q.id, q);
    }
    return map;
  }, [govtQuestions, bankQuestions]);

  // A running exam survives reloads and app switches; offer to continue it.
  useEffect(() => {
    const stored = readActiveSession();
    if (stored && stored.questionIds.every((id) => questionById.has(id))) {
      setResumable(stored);
    } else if (stored) {
      writeActiveSession(null);
    }
  }, [questionById]);

  const sourceQuestions = useMemo<ExamQuestion[]>(() => {
    if (source === "govt") return govtQuestions;
    if (source === "bank") return bankQuestions;
    return [...govtQuestions, ...bankQuestions];
  }, [source, govtQuestions, bankQuestions]);

  const categories = useMemo(
    () =>
      Array.from(new Set(sourceQuestions.map((q) => q.examCategory).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b, "bn")
      ),
    [sourceQuestions]
  );

  const bookmarkSet = useMemo(() => new Set(progress.bookmarks), [progress.bookmarks]);

  const pool = useMemo(() => {
    const map = new Map<string, ExamQuestion[]>();
    for (const q of sourceQuestions) {
      if (minYear > 0 && Number(q.year) < minYear) continue;
      if (category && q.examCategory !== category) continue;
      if (bookmarkedOnly && !bookmarkSet.has(q.id)) continue;
      const list = map.get(q.subject) ?? [];
      list.push(q);
      map.set(q.subject, list);
    }
    return map;
  }, [sourceQuestions, minYear, category, bookmarkedOnly, bookmarkSet]);

  const subjectRows = useMemo(() => {
    const present = new Set(sourceQuestions.map((q) => q.subject as AnySubjectKey));
    return sourceSubjects(source)
      .filter((key) => present.has(key))
      .map((key) => ({ key, available: pool.get(key)?.length ?? 0 }));
  }, [source, sourceQuestions, pool]);

  const caps = useMemo(() => {
    const out: Record<string, number> = {};
    for (const row of subjectRows) out[row.key] = row.available;
    return out;
  }, [subjectRows]);

  // Counts clamped to what is actually available under the current filters.
  const effective = useMemo(() => {
    const out: Record<string, number> = {};
    for (const row of subjectRows) {
      out[row.key] = Math.min(Math.max(counts[row.key] ?? 0, 0), row.available);
    }
    return out;
  }, [counts, subjectRows]);

  const totalSelected = Object.values(effective).reduce((sum, n) => sum + n, 0);
  const totalAvailable = subjectRows.reduce((sum, row) => sum + row.available, 0);

  const autoSeconds = Math.max(60, Math.ceil((totalSelected * SECONDS_PER_QUESTION_DEFAULT) / 60) * 60);
  const customMinutes = Math.max(1, toInt(minutesInput));
  const timeLimitSeconds = !timed ? null : autoTime ? autoSeconds : customMinutes * 60;

  const setCount = (key: string, value: number) => {
    setCounts((prev) => ({ ...prev, [key]: Math.min(Math.max(value, 0), caps[key] ?? 0) }));
  };

  const applyTotal = (total: number, spreadOverAll: boolean) => {
    const selectedKeys = subjectRows.filter((row) => effective[row.key] > 0).map((row) => row.key);
    const keys =
      !spreadOverAll && selectedKeys.length > 0
        ? selectedKeys
        : subjectRows.filter((row) => row.available > 0).map((row) => row.key);
    const next = distributeEvenly(total, keys, caps);
    setCounts(next);
  };

  const changeSource = (next: ExamSource) => {
    setSource(next);
    setCounts({});
    setCategory("");
    setNegativeMark(next === "govt" ? 0.5 : 0.25);
  };

  const buildTitle = (picked: Record<string, number>, total: number) => {
    const parts = Object.entries(picked)
      .filter(([, n]) => n > 0)
      .slice(0, 3)
      .map(([key, n]) => `${getSubjectLabel(key as AnySubjectKey)} ${toBanglaDigits(n)}`);
    return `কাস্টম টেস্ট • ${toBanglaDigits(total)} প্রশ্ন${parts.length ? ` (${parts.join(", ")})` : ""}`;
  };

  const beginExam = useCallback(
    (questions: ExamQuestion[], title: string, negative: number, limitSeconds: number | null) => {
      const next: ExamSession = {
        id: `custom-${Date.now()}`,
        title,
        questionIds: questions.map((q) => q.id),
        answers: {},
        flagged: [],
        index: 0,
        startedAt: Date.now(),
        timeLimitSeconds: limitSeconds,
        negativeMark: negative,
      };
      setExamQuestions(questions);
      setSession(next);
      setResumable(null);
      setResult(null);
      writeActiveSession(next);
      setPhase("exam");
      window.scrollTo({ top: 0 });
    },
    []
  );

  const startFromSetup = () => {
    if (totalSelected === 0) return;
    const picked = pickQuestions(pool, effective, order);
    if (picked.length === 0) return;
    setLastRun({ counts: { ...effective }, order, negativeMark, timed });
    beginExam(picked, buildTitle(effective, picked.length), negativeMark, timeLimitSeconds);
  };

  const retrySame = () => {
    if (!lastRun) return setPhase("setup");
    const picked = pickQuestions(pool, lastRun.counts, lastRun.order);
    if (picked.length === 0) return setPhase("setup");
    const limit = lastRun.timed
      ? Math.max(60, Math.ceil((picked.length * SECONDS_PER_QUESTION_DEFAULT) / 60) * 60)
      : null;
    beginExam(picked, buildTitle(lastRun.counts, picked.length), lastRun.negativeMark, limit);
  };

  const retryWrong = (questions: ExamQuestion[]) => {
    const limit =
      lastRun?.timed === false
        ? null
        : Math.max(60, Math.ceil((questions.length * SECONDS_PER_QUESTION_DEFAULT) / 60) * 60);
    beginExam(
      questions,
      `ভুল ও বাদ পড়া প্রশ্ন • ${toBanglaDigits(questions.length)} প্রশ্ন`,
      lastRun?.negativeMark ?? negativeMark,
      limit
    );
  };

  const resume = () => {
    if (!resumable) return;
    const questions = resumable.questionIds
      .map((id) => questionById.get(id))
      .filter((q): q is ExamQuestion => Boolean(q));
    setExamQuestions(questions);
    setSession(resumable);
    setResumable(null);
    setPhase("exam");
    window.scrollTo({ top: 0 });
  };

  const discardResumable = () => {
    writeActiveSession(null);
    setResumable(null);
  };

  const updateSession = (next: ExamSession) => {
    setSession(next);
    writeActiveSession(next);
  };

  const abandon = () => {
    writeActiveSession(null);
    setSession(null);
    setExamQuestions([]);
    setPhase("setup");
  };

  const submit = async (elapsedSeconds: number) => {
    if (!session) return;
    const score = scoreExam(examQuestions, session.answers, session.negativeMark);
    const attempt: CustomTestAttempt = {
      id: session.id,
      title: session.title,
      correct: score.correct,
      wrong: score.wrong,
      unanswered: score.unanswered,
      negativeMark: session.negativeMark,
      finalScore: score.finalScore,
      total: score.total,
      percentage: score.percentage,
      takenAt: new Date().toISOString(),
      durationSeconds: elapsedSeconds,
      timeLimitSeconds: session.timeLimitSeconds,
      breakdown: score.breakdown,
      mistakeIds: examQuestions
        .filter((q) => session.answers[q.id] !== q.correctAnswer)
        .map((q) => q.id),
    };
    setResult({ attempt, questions: examQuestions, answers: session.answers });
    setPhase("result");
    writeActiveSession(null);
    setSession(null);
    window.scrollTo({ top: 0 });
    try {
      await dispatchProgress({ action: "saveCustomTestAttempt", attempt });
    } catch {
      // The result is still shown; saving to history failed.
    }
  };

  // ---- Exam and result screens -------------------------------------------------------
  if (phase === "exam" && session && examQuestions.length > 0) {
    return (
      <div className="space-y-4">
        <div>
          <h1 className="text-lg sm:text-xl font-bold">{session.title}</h1>
        </div>
        <CustomExamRunner
          session={session}
          questions={examQuestions}
          onChange={updateSession}
          onSubmit={submit}
          onAbandon={abandon}
        />
      </div>
    );
  }

  if (phase === "result" && result) {
    return (
      <div className="space-y-4">
        <h1 className="text-lg sm:text-xl font-bold">{result.attempt.title}</h1>
        <CustomExamResult
          attempt={result.attempt}
          questions={result.questions}
          answers={result.answers}
          savedToCloud={Boolean(user)}
          onRetrySame={retrySame}
          onRetryWrong={retryWrong}
          onNewSetup={() => setPhase("setup")}
        />
      </div>
    );
  }

  // ---- Setup screen ------------------------------------------------------------------
  const sourceTabs: { key: ExamSource; label: string; suffix?: string }[] = [
    { key: "govt", label: "সরকারি", suffix: " চাকরি" },
    { key: "bank", label: "ব্যাংক", suffix: " চাকরি" },
    { key: "all", label: "দুটোই" },
  ];
  const history = progress.customTestAttempts.slice(0, 5);

  return (
    <div className="space-y-5 pb-4">
      <header className="space-y-1">
        <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
          <SlidersHorizontal className="w-5 h-5" style={{ color: "var(--accent-text)" }} />
          <span>কাস্টম মডেল টেস্ট</span>
        </h1>
        <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
          কতগুলো প্রশ্নে পরীক্ষা দেবেন, কোন বিষয় থেকে কয়টি প্রশ্ন থাকবে, সময় আর নেগেটিভ মার্ক কত হবে, সব নিজে ঠিক করুন।
        </p>
      </header>

      {resumable && (
        <div
          className="rounded-lg border p-4 space-y-3"
          style={{ backgroundColor: "var(--accent-soft)", borderColor: "var(--accent)" }}
        >
          <p className="text-sm font-medium">
            একটি চলমান পরীক্ষা আছে: {resumable.title} ({toBanglaDigits(Object.keys(resumable.answers).length)}/
            {toBanglaDigits(resumable.questionIds.length)} উত্তর দেওয়া)।
          </p>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={resume}
              className="inline-flex items-center gap-1.5 whitespace-nowrap px-3.5 py-2 rounded-md text-sm font-semibold text-white cursor-pointer"
              style={{ backgroundColor: "var(--accent)" }}
            >
              <Play className="w-4 h-4" />
              <span>চালিয়ে যান</span>
            </button>
            <button
              type="button"
              onClick={discardResumable}
              className="whitespace-nowrap px-3.5 py-2 rounded-md border text-sm font-medium cursor-pointer"
              style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
            >
              বাতিল করুন
            </button>
          </div>
        </div>
      )}

      {/* 1. Source */}
      <section className="rounded-lg border p-4 sm:p-5 space-y-3" style={cardStyle}>
        <h2 className="font-bold text-base">১. কোন ধরনের প্রশ্ন?</h2>
        <div className="grid grid-cols-3 gap-2">
          {sourceTabs.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => changeSource(tab.key)}
              aria-pressed={source === tab.key}
              className="px-1.5 py-2.5 rounded-md border text-sm font-semibold whitespace-nowrap cursor-pointer"
              style={
                source === tab.key
                  ? {
                      backgroundColor: "var(--accent-soft)",
                      borderColor: "var(--accent)",
                      color: "var(--accent-text)",
                    }
                  : inputStyle
              }
            >
              {tab.label}
              {tab.suffix && <span className="hidden min-[400px]:inline">{tab.suffix}</span>}
            </button>
          ))}
        </div>
      </section>

      {/* 2. Total and per-subject counts */}
      <section className="rounded-lg border p-4 sm:p-5 space-y-4" style={cardStyle}>
        <h2 className="font-bold text-base">২. কয়টি প্রশ্ন, কোন বিষয় থেকে কয়টি?</h2>

        <div className="space-y-2">
          <label className="flex flex-wrap items-center gap-2 text-sm font-medium">
            <span>মোট প্রশ্ন</span>
            <input
              type="number"
              inputMode="numeric"
              min={0}
              max={totalAvailable}
              value={totalSelected}
              onChange={(e) => applyTotal(Math.min(toInt(e.target.value), totalAvailable), false)}
              className="w-20 rounded-md border px-2 py-1.5 text-center text-base font-bold"
              style={inputStyle}
            />
            <span className="text-xs font-normal" style={{ color: "var(--text-muted)" }}>
              (সর্বোচ্চ {toBanglaDigits(totalAvailable)}টি পাওয়া যাচ্ছে)
            </span>
          </label>
          <div className="flex flex-wrap items-center gap-2">
            {QUICK_TOTALS.map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => applyTotal(Math.min(n, totalAvailable), false)}
                className="min-w-11 px-3 py-1.5 rounded-md border text-sm font-semibold cursor-pointer"
                style={totalSelected === n ? { backgroundColor: "var(--accent-soft)", borderColor: "var(--accent)", color: "var(--accent-text)" } : inputStyle}
              >
                {toBanglaDigits(n)}
              </button>
            ))}
            <button
              type="button"
              onClick={() => applyTotal(totalSelected || Math.min(20, totalAvailable), true)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer"
              style={inputStyle}
              title="মোট সংখ্যা সব বিষয়ে সমানভাবে ভাগ করুন"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>সব বিষয়ে সমান ভাগ</span>
            </button>
            <button
              type="button"
              onClick={() => setCounts({})}
              className="inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer"
              style={inputStyle}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>রিসেট</span>
            </button>
          </div>
        </div>

        <div className="space-y-2">
          {subjectRows.map((row) => {
            const value = effective[row.key];
            const active = value > 0;
            return (
              <div
                key={row.key}
                className="rounded-md border px-3 py-2.5 flex flex-wrap items-center justify-between gap-x-3 gap-y-2"
                style={{
                  backgroundColor: active ? "var(--accent-soft)" : "var(--bg-surface-alt)",
                  borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                }}
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold">{getSubjectLabel(row.key)}</div>
                  <div className="text-xs" style={{ color: "var(--text-muted)" }}>
                    {toBanglaDigits(row.available)}টি প্রশ্ন আছে
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    aria-label={`${getSubjectLabel(row.key)} কমান`}
                    onClick={() => setCount(row.key, value - 1)}
                    disabled={value <= 0}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-md border cursor-pointer disabled:opacity-40 disabled:cursor-default"
                    style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
                  >
                    <Minus className="w-4 h-4" />
                  </button>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={0}
                    max={row.available}
                    value={value}
                    aria-label={`${getSubjectLabel(row.key)} প্রশ্নসংখ্যা`}
                    onChange={(e) => setCount(row.key, toInt(e.target.value))}
                    className="w-14 h-9 rounded-md border px-1 text-center text-base font-bold"
                    style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
                  />
                  <button
                    type="button"
                    aria-label={`${getSubjectLabel(row.key)} বাড়ান`}
                    onClick={() => setCount(row.key, value + 1)}
                    disabled={value >= row.available}
                    className="w-9 h-9 inline-flex items-center justify-center rounded-md border cursor-pointer disabled:opacity-40 disabled:cursor-default"
                    style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
                  >
                    <Plus className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setCount(row.key, row.available)}
                    disabled={row.available === 0}
                    className="h-9 px-2.5 rounded-md border text-xs font-semibold whitespace-nowrap cursor-pointer disabled:opacity-40 disabled:cursor-default"
                    style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
                  >
                    সব
                  </button>
                </div>
              </div>
            );
          })}
          {subjectRows.length === 0 && (
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>
              এই ধরনের কোনো প্রশ্ন পাওয়া যায়নি।
            </p>
          )}
        </div>
      </section>

      {/* 3. Filters */}
      <section className="rounded-lg border p-4 sm:p-5 space-y-3" style={cardStyle}>
        <h2 className="font-bold text-base">৩. ফিল্টার (ঐচ্ছিক)</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 text-sm font-medium">
            <span>সাল (এর পর থেকে)</span>
            <select
              value={minYear}
              onChange={(e) => setMinYear(Number(e.target.value))}
              className="w-full rounded-md border px-3 py-2 text-sm"
              style={inputStyle}
            >
              {YEAR_OPTIONS.map((y) => (
                <option key={y} value={y}>
                  {y === 0 ? "সব সাল" : `${toBanglaDigits(y)} ও তার পর`}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-sm font-medium">
            <span>পরীক্ষার ধরন</span>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full rounded-md border px-3 py-2 text-sm"
              style={inputStyle}
            >
              <option value="">সব ধরন</option>
              {categories.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </label>
        </div>
        <label className="inline-flex items-center gap-2 text-sm cursor-pointer">
          <input
            type="checkbox"
            checked={bookmarkedOnly}
            onChange={(e) => setBookmarkedOnly(e.target.checked)}
            className="w-4 h-4 accent-[var(--accent)]"
          />
          <span>শুধু বুকমার্ক করা প্রশ্ন ({toBanglaDigits(progress.bookmarks.length)}টি)</span>
        </label>
      </section>

      {/* 4. Time, marking, order */}
      <section className="rounded-lg border p-4 sm:p-5 space-y-4" style={cardStyle}>
        <h2 className="font-bold text-base">৪. সময়, নেগেটিভ মার্ক ও ক্রম</h2>

        <div className="space-y-2">
          <label className="inline-flex items-center gap-2 text-sm font-medium cursor-pointer">
            <input
              type="checkbox"
              checked={timed}
              onChange={(e) => setTimed(e.target.checked)}
              className="w-4 h-4 accent-[var(--accent)]"
            />
            <span>সময়সীমা থাকবে</span>
          </label>
          {timed && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <button
                type="button"
                onClick={() => setAutoTime(true)}
                className="px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer whitespace-nowrap"
                style={autoTime ? { backgroundColor: "var(--accent-soft)", borderColor: "var(--accent)", color: "var(--accent-text)" } : inputStyle}
              >
                অটো ({toBanglaDigits(Math.round(autoSeconds / 60))} মিনিট)
              </button>
              <label className="inline-flex flex-wrap items-center gap-2">
                <span className="text-xs font-semibold whitespace-nowrap">নিজে ঠিক করুন:</span>
                <input
                  type="number"
                  inputMode="numeric"
                  min={1}
                  value={autoTime ? "" : minutesInput}
                  placeholder="মিনিট"
                  onFocus={() => {
                    if (autoTime) {
                      setMinutesInput(String(Math.round(autoSeconds / 60)));
                      setAutoTime(false);
                    }
                  }}
                  onChange={(e) => {
                    setMinutesInput(e.target.value);
                    setAutoTime(false);
                  }}
                  className="w-20 rounded-md border px-2 py-1.5 text-center text-sm"
                  style={inputStyle}
                />
                <span className="text-xs whitespace-nowrap">মিনিট</span>
              </label>
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="space-y-1 text-sm font-medium">
            <span>প্রতিটি ভুল উত্তরে কাটা যাবে</span>
            <select
              value={negativeMark}
              onChange={(e) => setNegativeMark(Number(e.target.value))}
              className="w-full rounded-md border px-3 py-2 text-sm"
              style={inputStyle}
            >
              {NEGATIVE_OPTIONS.map((n) => (
                <option key={n} value={n}>
                  {n === 0 ? "নেগেটিভ মার্কিং নেই" : `${toBanglaDigits(n)} নম্বর`}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1 text-sm font-medium">
            <span>প্রশ্নের ক্রম</span>
            <select
              value={order}
              onChange={(e) => setOrder(e.target.value as ExamOrder)}
              className="w-full rounded-md border px-3 py-2 text-sm"
              style={inputStyle}
            >
              <option value="mixed">সব বিষয় মিশিয়ে (র‍্যান্ডম)</option>
              <option value="grouped">বিষয় অনুযায়ী আলাদা আলাদা</option>
            </select>
          </label>
        </div>
      </section>

      {/* Start */}
      <div
        className="sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] md:bottom-3 z-30 rounded-lg border p-3 sm:p-4 shadow-lg flex flex-wrap items-center justify-between gap-3"
        style={{ backgroundColor: "var(--bg-elevated)", borderColor: "var(--border-strong)" }}
      >
        <div className="text-sm min-w-0">
          <div className="font-bold">
            {toBanglaDigits(totalSelected)}টি প্রশ্ন
            {timeLimitSeconds !== null && ` • ${toBanglaDigits(Math.round(timeLimitSeconds / 60))} মিনিট`}
          </div>
          <div className="text-xs" style={{ color: "var(--text-muted)" }}>
            পূর্ণমান {toBanglaDigits(totalSelected)}
            {negativeMark > 0 ? ` • ভুলে −${toBanglaDigits(negativeMark)}` : " • নেগেটিভ নেই"}
          </div>
        </div>
        <button
          type="button"
          onClick={startFromSetup}
          disabled={totalSelected === 0}
          className="inline-flex items-center gap-1.5 whitespace-nowrap px-5 py-2.5 rounded-md text-sm font-semibold text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          style={{ backgroundColor: "var(--accent)" }}
        >
          <Play className="w-4 h-4" />
          <span>পরীক্ষা শুরু করুন</span>
        </button>
      </div>

      {history.length > 0 && (
        <section className="rounded-lg border p-4 sm:p-5 space-y-3" style={cardStyle}>
          <h2 className="font-bold text-base flex items-center gap-2">
            <History className="w-4 h-4" />
            <span>সাম্প্রতিক কাস্টম টেস্ট</span>
          </h2>
          <ul className="space-y-2">
            {history.map((item) => (
              <li
                key={item.id}
                className="rounded-md border px-3 py-2 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-sm"
                style={inputStyle}
              >
                <span className="min-w-0 break-words font-medium">{item.title}</span>
                <span className="text-xs shrink-0" style={{ color: "var(--text-secondary)" }}>
                  {toBanglaDigits(item.finalScore)}/{toBanglaDigits(item.total)} ({toBanglaDigits(item.percentage)}%) •{" "}
                  {toBanglaDigits(formatClock(item.durationSeconds))} •{" "}
                  {toBanglaDigits(new Date(item.takenAt).toLocaleDateString("en-GB"))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

export function CustomExamClient(props: {
  govtQuestions: MCQQuestion[];
  bankQuestions: BankMCQQuestion[];
}) {
  return (
    <>
      <CustomExamContent {...props} />
    </>
  );
}
