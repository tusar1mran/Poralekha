"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ChevronDown, ChevronRight, ChevronUp, FileText, ListChecks, Plus, RotateCcw, Save, Upload } from "lucide-react";
import { useAppShell } from "./AppShell";
import { useAuth } from "./AuthProvider";
import { useProgress } from "./ProgressProvider";
import { BankModelTestRunner } from "./BankModelTestRunner";
import { ExamImportModal } from "./ExamImportModal";
import { QuestionCard } from "./QuestionCard";
import { confirmLeaveExam } from "./ExamGuards";
import { QuestionEditorModal } from "./QuestionEditorModal";
import { Skeleton } from "./PageSkeleton";
import { deleteQuestion } from "@/lib/content-admin";
import {
  fetchExam,
  fetchExamSet,
  fetchSetQuestions,
  getCachedExam,
  getCachedExamSet,
  getCachedSetQuestions,
  setCachedSetQuestions,
} from "@/lib/exam-client";
import { examSetDisplayTitle, toBanglaDigits } from "@/lib/format";
import type {
  BankMCQQuestion,
  BankModelTest,
  BankModelTestAttempt,
  Exam,
  ExamSet,
  MCQQuestion,
  OptionKey,
} from "@/lib/types";

type Tab = "read" | "practice" | "exam";

const card = { backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" } as const;

export function ExamSetClient({ examId, setId }: { examId: string; setId: string }) {
  const { isAdmin } = useAuth();
  const { showToast } = useAppShell();
  const { progress, dispatchProgress } = useProgress();

  const [exam, setExam] = useState<Exam | null>(() => getCachedExam(examId) ?? null);
  const [set, setSet] = useState<ExamSet | null>(() => getCachedExamSet(setId) ?? null);
  const [questions, setQuestions] = useState<MCQQuestion[]>(() => getCachedSetQuestions(setId) ?? []);
  const [state, setState] = useState<"loading" | "ready" | "missing" | "error">(() => {
    const ce = getCachedExam(examId);
    const cs = getCachedExamSet(setId);
    const cq = getCachedSetQuestions(setId);
    if (ce !== undefined && cs !== undefined && cq !== undefined) {
      return ce && cs ? "ready" : "missing";
    }
    return "loading";
  });
  const [tab, setTab] = useState<Tab>("read");
  const [examRunning, setExamRunning] = useState(false);
  const [practiceAnswers, setPracticeAnswers] = useState<Record<string, OptionKey>>({});
  const [practiceRun, setPracticeRun] = useState(0);
  const [practiceSaved, setPracticeSaved] = useState(false);
  const [tallyOpen, setTallyOpen] = useState(true);
  const [visible, setVisible] = useState(30);

  const [editorOpen, setEditorOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<"edit" | "create">("create");
  const [editing, setEditing] = useState<MCQQuestion | null>(null);
  const [importOpen, setImportOpen] = useState(false);

  const load = useCallback(
    async (force = false) => {
      try {
        const [e, s, q] = await Promise.all([
          fetchExam(examId, force),
          fetchExamSet(setId, force),
          fetchSetQuestions(setId, force),
        ]);
        if (!e || !s) {
          setState("missing");
          return;
        }
        setExam(e);
        setSet(s);
        setQuestions(q);
        setState("ready");
      } catch {
        setState("error");
      }
    },
    [examId, setId]
  );

  useEffect(() => {
    const ce = getCachedExam(examId);
    const cs = getCachedExamSet(setId);
    const cq = getCachedSetQuestions(setId);
    if (ce !== undefined && cs !== undefined && cq !== undefined) {
      if (!ce || !cs) {
        setState("missing");
        return;
      }
      setExam(ce);
      setSet(cs);
      setQuestions(cq);
      setState("ready");
      return;
    }
    setState("loading");
    void load();
  }, [examId, setId, load]);

  const modelTest = useMemo<BankModelTest | null>(() => {
    if (!set || !exam) return null;
    return {
      id: set.id,
      title: examSetDisplayTitle(set),
      examType: exam.shortName,
      description: exam.name,
      totalMarks: set.totalMarks || questions.length,
      durationMinutes: set.durationMinutes,
      negativeMark: set.negativeMark,
      questions: questions as unknown as BankMCQQuestion[],
    };
  }, [set, exam, questions]);

  const practiceStats = useMemo(() => {
    const byId = new Map(questions.map((q) => [q.id, q]));
    let correct = 0;
    let wrong = 0;
    const mistakeIds: string[] = [];
    for (const [id, chosen] of Object.entries(practiceAnswers)) {
      const q = byId.get(id);
      if (!q) continue;
      if (chosen === q.correctAnswer) correct += 1;
      else {
        wrong += 1;
        mistakeIds.push(id);
      }
    }
    return { answered: correct + wrong, correct, wrong, mistakeIds };
  }, [practiceAnswers, questions]);

  // Option picks live inside each card, so start the tally fresh whenever the practice tab opens.
  useEffect(() => {
    if (tab === "practice") {
      setPracticeAnswers({});
      setPracticeSaved(false);
      setPracticeRun((n) => n + 1);
    }
  }, [tab]);

  const recordPractice = (id: string, chosen: OptionKey) => {
    setPracticeSaved(false);
    setPracticeAnswers((prev) => ({ ...prev, [id]: chosen }));
  };

  const resetPractice = () => {
    setPracticeAnswers({});
    setPracticeSaved(false);
    setPracticeRun((n) => n + 1);
  };

  const savePractice = async () => {
    if (!set || practiceStats.answered === 0) return;
    const attempt: BankModelTestAttempt = {
      id: `practice-${set.id}-${Date.now()}`,
      testId: `practice-${set.id}`,
      title: `${examSetDisplayTitle(set)} (প্র্যাকটিস)`,
      correct: practiceStats.correct,
      wrong: practiceStats.wrong,
      unanswered: 0,
      negativeMark: 0,
      finalScore: practiceStats.correct,
      total: practiceStats.answered,
      percentage: Math.round((practiceStats.correct / practiceStats.answered) * 100),
      takenAt: new Date().toISOString(),
      answers: practiceAnswers,
      mistakeIds: practiceStats.mistakeIds,
    };
    try {
      await dispatchProgress({ action: "saveBankTestAttempt", attempt });
      setPracticeSaved(true);
      showToast("প্র্যাকটিসের ফলাফল সংরক্ষিত হয়েছে।");
    } catch {
      showToast("ফলাফল সংরক্ষণ করা যায়নি।");
    }
  };

  const toggleBookmark = (id: string) =>
    void dispatchProgress({ action: "toggleBookmark", questionId: id }).catch(() => undefined);

  const remove = async (q: MCQQuestion) => {
    if (!window.confirm("এই প্রশ্নটি স্থায়ীভাবে মুছে ফেলবেন?")) return;
    try {
      await deleteQuestion(q);
      setQuestions((prev) => {
        const next = prev.filter((x) => x.id !== q.id);
        setCachedSetQuestions(setId, next);
        return next;
      });
      showToast("প্রশ্ন মুছে ফেলা হয়েছে।");
    } catch {
      showToast("প্রশ্ন মুছে ফেলা যায়নি।");
    }
  };

  if (state === "loading") {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-1/2" />
        <Skeleton className="h-4 w-1/3" />
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-40" />
        ))}
      </div>
    );
  }
  if (state !== "ready" || !exam || !set || !modelTest) {
    return (
      <div className="rounded-lg border p-6 space-y-3" style={card}>
        <p>{state === "missing" ? "সেটটি পাওয়া যায়নি।" : "লোড করা যায়নি। আবার চেষ্টা করুন।"}</p>
        <Link href="/questions" className="text-sm underline">
          প্রশ্নব্যাংকে ফিরে যান
        </Link>
      </div>
    );
  }

  const tabs: { key: Tab; label: string }[] = [
    { key: "read", label: "পড়ুন (উত্তরসহ)" },
    { key: "practice", label: "প্র্যাকটিস" },
    { key: "exam", label: "পরীক্ষা দিন" },
  ];

  return (
    <div className="space-y-5">
      <div>
        <nav className="flex flex-wrap items-center gap-1 text-sm" style={{ color: "var(--accent-text)" }}>
          <Link href="/questions" className="hover:underline">
            প্রশ্নব্যাংক
          </Link>
          <ChevronRight className="w-3.5 h-3.5 opacity-60" />
          <Link href={`/questions/exam/${exam.id}`} className="hover:underline">
            {exam.shortName}
          </Link>
          <ChevronRight className="w-3.5 h-3.5 opacity-60" />
          <span style={{ color: "var(--text-secondary)" }}>{set.year ?? set.title}</span>
        </nav>
        <h1 className="text-xl sm:text-2xl font-bold mt-2 flex items-center gap-2">
          <FileText className="w-6 h-6 shrink-0" style={{ color: "var(--accent)" }} />
          {examSetDisplayTitle(set)}
        </h1>
        <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
          {toBanglaDigits(questions.length)}টি প্রশ্ন • {toBanglaDigits(set.durationMinutes)} মিনিট
          {set.negativeMark > 0 ? ` • ভুল উত্তরে −${toBanglaDigits(set.negativeMark)}` : ""}
        </p>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-1 rounded-lg border p-1" style={card}>
          {tabs.map((t) => (
            <button
              key={t.key}
              type="button"
              onClick={() => {
                if (tab === "exam" && t.key !== "exam" && examRunning && !confirmLeaveExam()) return;
                setTab(t.key);
              }}
              className="px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold cursor-pointer"
              style={{
                backgroundColor: tab === t.key ? "var(--accent)" : "transparent",
                color: tab === t.key ? "#fff" : "var(--text-secondary)",
              }}
            >
              {t.label}
            </button>
          ))}
        </div>
        {isAdmin && (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => {
                setEditorMode("create");
                setEditing(null);
                setEditorOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md text-xs sm:text-sm font-semibold text-white cursor-pointer"
              style={{ backgroundColor: "var(--accent)" }}
            >
              <Plus className="w-4 h-4" /> নতুন প্রশ্ন
            </button>
            <button
              type="button"
              onClick={() => setImportOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border text-xs sm:text-sm font-medium cursor-pointer"
              style={card}
            >
              <Upload className="w-4 h-4" /> JSON ইমপোর্ট
            </button>
          </div>
        )}
      </div>

      {questions.length === 0 && (
        <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
          এই সেটে এখনো কোনো প্রশ্ন নেই।
        </p>
      )}

      {tab !== "exam" && (
        <div className="space-y-4">
          {questions.slice(0, visible).map((q, idx) => (
            <QuestionCard
              key={`${tab}-${practiceRun}-${q.id}`}
              question={q}
              index={idx}
              mode={tab === "read" ? "guide" : "practice"}
              showSubjectBadge
              isBookmarked={progress.bookmarks.includes(q.id)}
              onToggleBookmark={toggleBookmark}
              onAnswered={tab === "practice" ? recordPractice : undefined}
              onEdit={(item) => {
                setEditorMode("edit");
                setEditing(item);
                setEditorOpen(true);
              }}
              onDelete={remove}
            />
          ))}
          {questions.length > visible && (
            <button
              type="button"
              onClick={() => setVisible((n) => n + 30)}
              className="px-4 py-2 rounded-md border text-sm cursor-pointer"
              style={card}
            >
              আরও দেখান ({toBanglaDigits(questions.length - visible)}টি বাকি)
            </button>
          )}
        </div>
      )}

      {tab === "practice" && practiceStats.answered > 0 && (
        <div
          className="fixed bottom-20 sm:bottom-4 left-1/2 -translate-x-1/2 z-30 w-[calc(100%-1.5rem)] max-w-xl rounded-lg border shadow-lg"
          style={{ backgroundColor: "var(--bg-elevated)", borderColor: "var(--border-strong)" }}
        >
          <button
            type="button"
            onClick={() => setTallyOpen((v) => !v)}
            aria-expanded={tallyOpen}
            className="w-full flex items-center justify-between gap-2 px-4 py-2.5 text-sm font-semibold cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              <ListChecks className="w-4 h-4" style={{ color: "var(--accent-text)" }} />
              উত্তর {toBanglaDigits(practiceStats.answered)}/{toBanglaDigits(questions.length)} • সঠিক{" "}
              {toBanglaDigits(practiceStats.correct)} • ভুল {toBanglaDigits(practiceStats.wrong)}
            </span>
            {tallyOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
          </button>
          {tallyOpen && (
            <div className="flex flex-wrap items-center gap-2 px-4 pb-3">
              <button
                type="button"
                onClick={() => void savePractice()}
                disabled={practiceSaved}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs sm:text-sm font-semibold text-white cursor-pointer disabled:opacity-60 disabled:cursor-default"
                style={{ backgroundColor: "var(--accent)" }}
              >
                <Save className="w-3.5 h-3.5" />
                {practiceSaved ? "সংরক্ষিত" : "ফলাফল সংরক্ষণ"}
              </button>
              <button
                type="button"
                onClick={resetPractice}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs sm:text-sm font-medium cursor-pointer"
                style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
              >
                <RotateCcw className="w-3.5 h-3.5" />
                নতুন করে শুরু
              </button>
            </div>
          )}
        </div>
      )}

      {tab === "exam" && questions.length > 0 && (
        <BankModelTestRunner
          modelTest={modelTest}
          bookmarks={progress.bookmarks}
          attempts={progress.bankTestAttempts ?? []}
          onToggleBookmark={toggleBookmark}
          onAttemptSaved={() => showToast("মডেল টেস্টের রেজাল্ট সেভ হয়েছে!")}
          onRunningChange={setExamRunning}
        />
      )}

      <QuestionEditorModal
        open={editorOpen}
        mode={editorMode}
        initialQuestion={editing}
        examContext={{ exam, set }}
        onClose={() => setEditorOpen(false)}
        onSaved={(saved) => {
          if (editorMode === "edit") {
            setQuestions((prev) => {
              const next = prev.map((q) => (q.id === saved.id ? saved : q));
              setCachedSetQuestions(setId, next);
              return next;
            });
            showToast("প্রশ্ন আপডেট হয়েছে।");
          } else {
            setQuestions((prev) => {
              const next = [...prev, saved];
              setCachedSetQuestions(setId, next);
              return next;
            });
            showToast("নতুন প্রশ্ন যোগ হয়েছে।");
          }
        }}
      />

      {importOpen && (
        <ExamImportModal
          exams={[exam]}
          target={{ exam, set }}
          onClose={() => setImportOpen(false)}
          onDone={() => void load(true)}
        />
      )}
    </div>
  );
}
