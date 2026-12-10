"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BookOpen,
  Bookmark,
  Brain,
  Calculator,
  CheckCircle2,
  Circle,
  ClipboardCheck,
  Cpu,
  FileText,
  Landmark,
  Languages,
  Map as MapIcon,
  PenTool,
  Search,
  Timer,
} from "lucide-react";
import { AppShell, useAppShell } from "./AppShell";
import { BankModelTestRunner } from "./BankModelTestRunner";
import { QuestionCard } from "./QuestionCard";
import { getSubjectLabel, toBanglaDigits } from "@/lib/format";
import type {
  BankMCQQuestion,
  BankModelTest,
  BankModelTestAttempt,
  BankModule,
  BankModuleSummary,
  BankOverviewData,
  BankSubjectKey,
  ProgressData,
} from "@/lib/types";

type BankHubTab = "modules" | "patterns" | "tests" | "qbank" | "glossary";

const BANK_SUBJECT_FILTERS: BankSubjectKey[] = [
  "banking_economy",
  "bank_math",
  "bank_english",
  "analytical",
  "bank_ict",
  "bank_bangla",
  "written_viva",
];

function ModuleIcon({ name }: { name: BankModule["iconName"] }) {
  const cls = "w-4 h-4 shrink-0";
  switch (name) {
    case "map":
      return <MapIcon className={cls} />;
    case "landmark":
      return <Landmark className={cls} />;
    case "calculator":
      return <Calculator className={cls} />;
    case "languages":
      return <Languages className={cls} />;
    case "brain":
      return <Brain className={cls} />;
    case "cpu":
      return <Cpu className={cls} />;
    case "pen":
      return <PenTool className={cls} />;
  }
}

function BankHubContent({
  overview,
  modules,
  modelTests,
  allQuestions,
  initialProgress,
}: {
  overview: BankOverviewData;
  modules: BankModuleSummary[];
  modelTests: BankModelTest[];
  allQuestions: BankMCQQuestion[];
  initialProgress: ProgressData;
}) {
  const [progress, setProgress] = useState<ProgressData>(initialProgress);
  const [activeTab, setActiveTab] = useState<BankHubTab>("modules");
  const [selectedPatternId, setSelectedPatternId] = useState<string>(
    overview.examPatterns[0]?.id ?? "bb-ad"
  );
  const [selectedTestId, setSelectedTestId] = useState<string>(
    modelTests[0]?.id ?? ""
  );

  // Question bank filters
  const [searchText, setSearchText] = useState("");
  const [selectedSubject, setSelectedSubject] = useState<string>("");
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [qMode, setQMode] = useState<"guide" | "practice">(
    initialProgress.settings.showAnswersByDefault ? "guide" : "practice"
  );
  const [visibleCount, setVisibleCount] = useState(30);

  // Glossary filters
  const [glossarySearch, setGlossarySearch] = useState("");
  const [glossaryCategory, setGlossaryCategory] = useState("");

  const { settings, showToast } = useAppShell();

  const moduleStats = useMemo(() => {
    const total = modules.length;
    const completed = modules.filter(
      (m) => progress.bankModules?.[m.slug]?.completed
    ).length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    const latestAttempt = progress.bankTestAttempts?.[0];
    return { total, completed, pct, latestAttempt };
  }, [modules, progress.bankModules, progress.bankTestAttempts]);

  const toggleModuleComplete = async (slug: string) => {
    const current = Boolean(progress.bankModules?.[slug]?.completed);
    const nextCompleted = !current;
    setProgress((prev) => ({
      ...prev,
      bankModules: {
        ...(prev.bankModules ?? {}),
        [slug]: {
          completed: nextCompleted,
          completedAt: nextCompleted ? new Date().toISOString() : undefined,
          autoMarked: false,
          manuallyUnmarked: !nextCompleted,
        },
      },
    }));

    try {
      const res = await fetch("/api/progress", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "setBankModuleStatus",
          slug,
          completed: nextCompleted,
          autoMarked: false,
          manuallyUnmarked: !nextCompleted,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { progress: ProgressData };
        setProgress(data.progress);
      }
    } catch {
      showToast("ব্যাংক মডিউল প্রগ্রেস সেভ করা যায়নি।");
    }
  };

  const handleToggleBookmark = async (questionId: string) => {
    const exists = progress.bookmarks.includes(questionId);
    setProgress((prev) => ({
      ...prev,
      bookmarks: exists
        ? prev.bookmarks.filter((id) => id !== questionId)
        : [...prev.bookmarks, questionId],
    }));
    try {
      const res = await fetch("/api/progress", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "toggleBookmark", questionId }),
      });
      if (res.ok) {
        const data = (await res.json()) as { progress: ProgressData };
        setProgress(data.progress);
      }
    } catch {
      // ignore
    }
  };

  const handleToggleChecklist = async (itemId: string) => {
    const current = Boolean(progress.bankChecklist?.[itemId]);
    const nextCompleted = !current;
    setProgress((prev) => ({
      ...prev,
      bankChecklist: {
        ...(prev.bankChecklist ?? {}),
        [itemId]: nextCompleted,
      },
    }));

    try {
      const res = await fetch("/api/progress", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggleBankChecklist",
          itemId,
          completed: nextCompleted,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { progress: ProgressData };
        setProgress(data.progress);
      }
    } catch {
      showToast("চেকলিস্ট আপডেট সেভ করা যায়নি।");
    }
  };

  const handleAttemptSaved = (attempt: BankModelTestAttempt) => {
    setProgress((prev) => ({
      ...prev,
      bankTestAttempts: [attempt, ...(prev.bankTestAttempts ?? []).slice(0, 49)],
    }));
    showToast("ব্যাংক মডেল টেস্টের রেজাল্ট সেভ হয়েছে!");
  };

  const filteredQuestions = useMemo(() => {
    const term = searchText.trim().toLowerCase();
    return allQuestions.filter((q) => {
      if (selectedSubject && q.subject !== selectedSubject) return false;
      if (bookmarkedOnly && !progress.bookmarks.includes(q.id)) return false;
      if (term) {
        const hay = [
          q.question,
          q.topic,
          q.subtopic ?? "",
          q.explanation,
          q.options.ক,
          q.options.খ,
          q.options.গ,
          q.options.ঘ,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [allQuestions, selectedSubject, bookmarkedOnly, searchText, progress.bookmarks]);

  const glossaryCategories = useMemo(() => {
    const set = new Set<string>();
    for (const g of overview.glossary) {
      if (g.category) set.add(g.category);
    }
    return Array.from(set);
  }, [overview.glossary]);

  const filteredGlossary = useMemo(() => {
    const term = glossarySearch.trim().toLowerCase();
    return overview.glossary.filter((g) => {
      if (glossaryCategory && g.category !== glossaryCategory) return false;
      if (term) {
        const hay = `${g.term} ${g.fullForm} ${g.category} ${g.explanation}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [overview.glossary, glossaryCategory, glossarySearch]);

  const activePattern =
    overview.examPatterns.find((p) => p.id === selectedPatternId) ??
    overview.examPatterns[0];

  const activeTest =
    modelTests.find((t) => t.id === selectedTestId) ?? modelTests[0];

  const checklistDoneCount = overview.checklist.filter(
    (c) => progress.bankChecklist?.[c.id]
  ).length;

  const tabs: { key: BankHubTab; label: string; icon: React.ReactNode }[] = [
    { key: "modules", label: "মডিউল ও রোডম্যাপ", icon: <BookOpen className="w-4 h-4" /> },
    { key: "patterns", label: "পরীক্ষার কাঠামো ও বই", icon: <FileText className="w-4 h-4" /> },
    { key: "tests", label: "মডেল টেস্ট (-০.২৫)", icon: <Timer className="w-4 h-4" /> },
    { key: "qbank", label: `ব্যাংক প্রশ্নব্যাংক (${toBanglaDigits(allQuestions.length)})`, icon: <Search className="w-4 h-4" /> },
    { key: "glossary", label: "পরিভাষা ও চেকলিস্ট", icon: <ClipboardCheck className="w-4 h-4" /> },
  ];

  return (
    <div className="space-y-8">
      {/* Header & Summary */}
      <section
        className="rounded-lg border p-5 sm:p-7 space-y-5"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="space-y-2 border-b pb-4" style={{ borderColor: "var(--border-subtle)" }}>
          <div className="text-sm font-semibold" style={{ color: "var(--accent-text)" }}>
            ব্যাংক প্রস্তুতি • বাংলাদেশ ব্যাংক (AD/OG), সমন্বিত ব্যাংক (BRC) ও বেসরকারি ব্যাংক (MTO/PO)
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold">{overview.title}</h1>
          <p className="text-base" style={{ color: "var(--text-secondary)" }}>
            {overview.subtitle}
          </p>
        </div>

        {/* 4-column summary strip */}
        <div
          className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x border rounded-md"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface-alt)",
          }}
        >
          <div className="p-3.5">
            <div className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
              মডিউল অগ্রগতি
            </div>
            <div className="text-xl font-bold mt-0.5" style={{ color: "var(--accent-text)" }}>
              {toBanglaDigits(moduleStats.pct)}% ({toBanglaDigits(moduleStats.completed)}/
              {toBanglaDigits(moduleStats.total)} মডিউল)
            </div>
          </div>

          <div className="p-3.5" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
              ব্যাংক MCQ ও পরিভাষা
            </div>
            <div className="text-xl font-bold mt-0.5">
              {toBanglaDigits(allQuestions.length)}টি MCQ • {toBanglaDigits(overview.glossary.length)} টার্মস
            </div>
          </div>

          <div className="p-3.5" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
              সর্বশেষ ব্যাংক মডেল টেস্ট
            </div>
            <div className="text-xl font-bold mt-0.5">
              {moduleStats.latestAttempt
                ? `${toBanglaDigits(moduleStats.latestAttempt.finalScore)}/${toBanglaDigits(
                    moduleStats.latestAttempt.total
                  )} (${toBanglaDigits(moduleStats.latestAttempt.percentage)}%)`
                : "এখনো পরীক্ষা হয়নি"}
            </div>
          </div>

          <div className="p-3.5" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
              লিখিত ও ভাইভা চেকলিস্ট
            </div>
            <div className="text-xl font-bold mt-0.5">
              {toBanglaDigits(checklistDoneCount)} / {toBanglaDigits(overview.checklist.length)} সম্পন্ন
            </div>
          </div>
        </div>

        <div
          className="h-2 w-full rounded-sm overflow-hidden"
          style={{ backgroundColor: "var(--bg-surface-alt)" }}
        >
          <div
            className="h-full transition-all duration-500"
            style={{
              width: `${moduleStats.pct}%`,
              backgroundColor: "var(--accent)",
            }}
          />
        </div>
      </section>

      {/* Sub-navigation Tabs */}
      <div
        className="flex flex-wrap gap-2 border-b pb-3"
        style={{ borderColor: "var(--border-subtle)" }}
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-md border text-sm font-semibold cursor-pointer transition-colors"
              style={
                isActive
                  ? {
                      backgroundColor: "var(--accent)",
                      borderColor: "var(--accent)",
                      color: "#ffffff",
                    }
                  : {
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-secondary)",
                    }
              }
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: MODULES & 12-WEEK ROADMAP */}
      {activeTab === "modules" && (
        <div className="space-y-9">
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2
                className="text-xl font-bold"
                style={{ color: "var(--accent-text)" }}
              >
                ব্যাংক-নির্দিষ্ট ৭টি পূর্ণাঙ্গ স্টাডি মডিউল
              </h2>
              <span className="text-sm" style={{ color: "var(--text-muted)" }}>
                লেকচার নোট, Worked Examples, ফোকাস রাইটিং, ভাইভা ও MCQ অনুশীলনসহ
              </span>
            </div>

            <div
              className={
                settings.dashboardLayout === "list"
                  ? "grid grid-cols-1 gap-4"
                  : "grid grid-cols-1 md:grid-cols-2 gap-4"
              }
            >
              {modules.map((mod) => {
                const isDone = Boolean(progress.bankModules?.[mod.slug]?.completed);
                return (
                  <div
                    key={mod.slug}
                    className="rounded-lg border p-5 flex flex-col justify-between gap-4"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: isDone ? "var(--answer-border)" : "var(--border-subtle)",
                    }}
                  >
                    <div className="space-y-3">
                      <div
                        className="flex items-start justify-between gap-2 pb-2.5 border-b"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        <div className="space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span
                              className="inline-flex items-center gap-1.5 font-bold text-sm"
                              style={{
                                color: isDone ? "var(--answer-text)" : "var(--accent-text)",
                              }}
                            >
                              <ModuleIcon name={mod.iconName} />
                              <span>মডিউল {toBanglaDigits(mod.order)}</span>
                            </span>
                            <span
                              className="px-2 py-0.5 rounded-md border text-xs font-medium"
                              style={{
                                backgroundColor: "var(--bg-surface-alt)",
                                borderColor: "var(--border-subtle)",
                                color: "var(--text-secondary)",
                              }}
                            >
                              {mod.examWeight}
                            </span>
                          </div>
                          <h3 className="text-lg font-bold leading-snug">{mod.title}</h3>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleModuleComplete(mod.slug)}
                          title="মডিউল Complete / Unmark করুন"
                          className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-md border cursor-pointer shrink-0"
                          style={
                            isDone
                              ? {
                                  backgroundColor: "var(--answer-bg)",
                                  borderColor: "var(--answer-border)",
                                  color: "var(--answer-text)",
                                }
                              : {
                                  backgroundColor: "var(--bg-surface-alt)",
                                  borderColor: "var(--border-subtle)",
                                  color: "var(--text-secondary)",
                                }
                          }
                        >
                          {isDone ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <Circle className="w-3.5 h-3.5" />
                          )}
                          <span>{isDone ? "সম্পন্ন" : "মার্ক"}</span>
                        </button>
                      </div>

                      <p className="text-sm font-medium" style={{ color: "var(--accent-text)" }}>
                        {mod.subtitle}
                      </p>
                      <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                        {mod.summary}
                      </p>
                    </div>

                    <div
                      className="pt-3 border-t flex items-center justify-between gap-2"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      <span className="text-xs sm:text-sm" style={{ color: "var(--text-muted)" }}>
                        {toBanglaDigits(mod.mcqCount)}টি MCQ
                        {mod.writtenItemCount > 0
                          ? ` • ${toBanglaDigits(mod.writtenItemCount)}টি লিখিত/ভাইভা মডেল`
                          : ""}
                      </span>
                      <Link
                        href={`/bank/${mod.slug}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-sm font-semibold text-white"
                        style={{ backgroundColor: "var(--accent)" }}
                      >
                        <span>পড়া শুরু করুন</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* 12-Week Bank Roadmap */}
          <section className="space-y-4">
            <h2
              className="text-xl font-bold pb-2 border-b-2"
              style={{
                borderColor: "var(--border-strong)",
                color: "var(--accent-text)",
              }}
            >
              ৩ মাস (১২ সপ্তাহ) ব্যাংক প্রস্তুতি রোডম্যাপ
            </h2>
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
              {overview.roadmap.map((phase) => (
                <div
                  key={phase.phase}
                  className="rounded-lg border p-5 space-y-3"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className="px-2.5 py-0.5 rounded-md border text-xs font-bold"
                      style={{
                        backgroundColor: "var(--accent-soft)",
                        borderColor: "var(--border-subtle)",
                        color: "var(--accent-text)",
                      }}
                    >
                      {phase.weeks}
                    </span>
                  </div>
                  <h3 className="font-bold text-base">{phase.title}</h3>
                  <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                    <strong>লক্ষ্য:</strong> {phase.goal}
                  </p>
                  <ul className="list-disc pl-5 space-y-1.5 text-sm" style={{ color: "var(--text-secondary)" }}>
                    {phase.tasks.map((t, i) => (
                      <li key={i}>{t}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* TAB 2: EXAM PATTERNS & BOOKLIST */}
      {activeTab === "patterns" && activePattern && (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-2">
            {overview.examPatterns.map((p) => {
              const active = p.id === activePattern.id;
              return (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setSelectedPatternId(p.id)}
                  className="px-4 py-2 rounded-md border text-sm font-semibold cursor-pointer"
                  style={
                    active
                      ? {
                          backgroundColor: "var(--accent-soft)",
                          borderColor: "var(--accent)",
                          color: "var(--accent-text)",
                        }
                      : {
                          backgroundColor: "var(--bg-surface)",
                          borderColor: "var(--border-subtle)",
                          color: "var(--text-secondary)",
                        }
                  }
                >
                  {p.shortName}
                </button>
              );
            })}
          </div>

          <div
            className="rounded-lg border p-5 sm:p-6 space-y-6"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="space-y-2 border-b pb-4" style={{ borderColor: "var(--border-subtle)" }}>
              <h2 className="text-xl sm:text-2xl font-bold">{activePattern.name}</h2>
              <div className="flex flex-wrap gap-2">
                {activePattern.exams.map((ex, i) => (
                  <span
                    key={i}
                    className="px-2.5 py-0.5 rounded-md border text-xs font-medium"
                    style={{
                      backgroundColor: "var(--bg-surface-alt)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    {ex}
                  </span>
                ))}
              </div>
            </div>

            {/* Prelim Table */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-lg font-bold" style={{ color: "var(--accent-text)" }}>
                  ১. প্রিলিমিনারি পরীক্ষা ({toBanglaDigits(activePattern.prelim.totalMarks)} নম্বর •{" "}
                  {toBanglaDigits(activePattern.prelim.durationMinutes)} মিনিট)
                </h3>
                <span
                  className="px-2.5 py-1 rounded-md border text-xs font-bold"
                  style={{
                    backgroundColor: "var(--trap-bg)",
                    borderColor: "var(--trap-border)",
                    color: "var(--trap-text)",
                  }}
                >
                  নেগেটিভ মার্ক: -{toBanglaDigits(activePattern.prelim.negativeMark)} প্রতি ভুল উত্তরে
                </span>
              </div>

              <div className="overflow-x-auto rounded-md border" style={{ borderColor: "var(--border-strong)" }}>
                <table className="w-full text-sm sm:text-base text-left border-collapse">
                  <thead>
                    <tr style={{ backgroundColor: "var(--bg-surface-alt)" }}>
                      <th className="px-4 py-2.5 font-bold border-b border-r" style={{ borderColor: "var(--border-strong)" }}>
                        বিষয়
                      </th>
                      <th className="px-4 py-2.5 font-bold border-b border-r" style={{ borderColor: "var(--border-strong)" }}>
                        নম্বর
                      </th>
                      <th className="px-4 py-2.5 font-bold border-b" style={{ borderColor: "var(--border-strong)" }}>
                        প্রধান টপিক
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {activePattern.prelim.breakdown.map((row, idx) => (
                      <tr
                        key={idx}
                        className="border-b last:border-b-0 even:bg-[var(--zebra-row)]"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        <td className="px-4 py-2.5 font-semibold border-r" style={{ borderColor: "var(--border-subtle)" }}>
                          {row.subject}
                        </td>
                        <td className="px-4 py-2.5 font-bold border-r whitespace-nowrap" style={{ borderColor: "var(--border-subtle)", color: "var(--accent-text)" }}>
                          {row.marks}
                        </td>
                        <td className="px-4 py-2.5" style={{ color: "var(--text-secondary)" }}>
                          {row.focus}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              <div
                className="rounded-r-md border border-l-4 px-4 py-3 text-sm"
                style={{
                  backgroundColor: "var(--tip-bg)",
                  borderColor: "var(--border-subtle)",
                  borderLeftColor: "var(--tip-border)",
                  color: "var(--tip-text)",
                }}
              >
                <strong>কাট-অফ ও কৌশল:</strong> {activePattern.prelim.cutoffHint}
              </div>
            </div>

            {/* Written Table */}
            <div className="space-y-3">
              <h3 className="text-lg font-bold" style={{ color: "var(--accent-text)" }}>
                ২. লিখিত পরীক্ষা ({toBanglaDigits(activePattern.written.totalMarks)} নম্বর •{" "}
                {toBanglaDigits(activePattern.written.durationMinutes)} মিনিট)
              </h3>
              <div className="overflow-x-auto rounded-md border" style={{ borderColor: "var(--border-strong)" }}>
                <table className="w-full text-sm sm:text-base text-left border-collapse">
                  <thead>
                    <tr style={{ backgroundColor: "var(--bg-surface-alt)" }}>
                      <th className="px-4 py-2.5 font-bold border-b border-r" style={{ borderColor: "var(--border-strong)" }}>
                        অংশ
                      </th>
                      <th className="px-4 py-2.5 font-bold border-b border-r" style={{ borderColor: "var(--border-strong)" }}>
                        সম্ভাব্য নম্বর
                      </th>
                      <th className="px-4 py-2.5 font-bold border-b" style={{ borderColor: "var(--border-strong)" }}>
                        বিবরণ
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {activePattern.written.breakdown.map((row, idx) => (
                      <tr
                        key={idx}
                        className="border-b last:border-b-0 even:bg-[var(--zebra-row)]"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        <td className="px-4 py-2.5 font-semibold border-r" style={{ borderColor: "var(--border-subtle)" }}>
                          {row.part}
                        </td>
                        <td className="px-4 py-2.5 font-bold border-r whitespace-nowrap" style={{ borderColor: "var(--border-subtle)", color: "var(--accent-text)" }}>
                          {row.marks}
                        </td>
                        <td className="px-4 py-2.5" style={{ color: "var(--text-secondary)" }}>
                          {row.details}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Viva & Booklist */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div
                className="rounded-md border p-4 space-y-2.5"
                style={{
                  backgroundColor: "var(--bg-surface-alt)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <h4 className="font-bold text-base" style={{ color: "var(--accent-text)" }}>
                  ৩. মৌখিক পরীক্ষা / ভাইভা ({activePattern.viva.marks})
                </h4>
                <ul className="list-disc pl-5 space-y-1.5 text-sm" style={{ color: "var(--text-secondary)" }}>
                  {activePattern.viva.focus.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              </div>

              <div
                className="rounded-md border p-4 space-y-2.5"
                style={{
                  backgroundColor: "var(--bg-surface-alt)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <h4 className="font-bold text-base" style={{ color: "var(--accent-text)" }}>
                  ৪. প্রস্তাবিত বই ও রিসোর্স তালিকা
                </h4>
                <div className="space-y-2 text-sm">
                  {activePattern.books.map((b, i) => (
                    <div key={i}>
                      <span className="font-bold">{b.subject}: </span>
                      <span style={{ color: "var(--text-secondary)" }}>{b.recommendations}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: TIMED BANK MODEL TESTS */}
      {activeTab === "tests" && activeTest && (
        <div className="space-y-5">
          <div className="flex flex-wrap gap-2">
            {modelTests.map((t) => {
              const active = t.id === activeTest.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setSelectedTestId(t.id)}
                  className="px-4 py-2 rounded-md border text-sm font-semibold cursor-pointer"
                  style={
                    active
                      ? {
                          backgroundColor: "var(--accent-soft)",
                          borderColor: "var(--accent)",
                          color: "var(--accent-text)",
                        }
                      : {
                          backgroundColor: "var(--bg-surface)",
                          borderColor: "var(--border-subtle)",
                          color: "var(--text-secondary)",
                        }
                  }
                >
                  {t.examType} ({toBanglaDigits(t.questions.length)} প্রশ্ন)
                </button>
              );
            })}
          </div>

          <BankModelTestRunner
            modelTest={activeTest}
            bookmarks={progress.bookmarks}
            attempts={progress.bankTestAttempts ?? []}
            onToggleBookmark={handleToggleBookmark}
            onAttemptSaved={handleAttemptSaved}
          />
        </div>
      )}

      {/* TAB 4: BANK QUESTION BANK */}
      {activeTab === "qbank" && (
        <div className="space-y-5">
          <div
            className="rounded-lg border p-4 sm:p-5 space-y-4"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="relative md:col-span-2">
                <Search
                  className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                />
                <input
                  type="text"
                  value={searchText}
                  onChange={(e) => {
                    setSearchText(e.target.value);
                    setVisibleCount(30);
                  }}
                  placeholder="ব্যাংক প্রশ্ন, টপিক বা অপশন খুঁজুন (যেমন: Repo, BASEL, Ratio, Phishing)..."
                  className="w-full rounded-md border pl-9 pr-3 py-2 text-sm"
                  style={{
                    backgroundColor: "var(--bg-surface-alt)",
                    borderColor: "var(--border-subtle)",
                  }}
                />
              </div>

              <select
                value={selectedSubject}
                onChange={(e) => {
                  setSelectedSubject(e.target.value);
                  setVisibleCount(30);
                }}
                className="rounded-md border px-3 py-2 text-sm"
                style={{
                  backgroundColor: "var(--bg-surface-alt)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <option value="">সব ব্যাংক বিষয় ({toBanglaDigits(allQuestions.length)})</option>
                {BANK_SUBJECT_FILTERS.map((subj) => (
                  <option key={subj} value={subj}>
                    {getSubjectLabel(subj)}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setBookmarkedOnly((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer"
                  style={
                    bookmarkedOnly
                      ? {
                          backgroundColor: "var(--accent-soft)",
                          borderColor: "var(--accent)",
                          color: "var(--accent-text)",
                        }
                      : {
                          backgroundColor: "var(--bg-surface-alt)",
                          borderColor: "var(--border-subtle)",
                          color: "var(--text-secondary)",
                        }
                  }
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  <span>শুধু বুকমার্ক করা</span>
                </button>

                <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                  পাওয়া গেছে: {toBanglaDigits(filteredQuestions.length)}টি প্রশ্ন
                </span>
              </div>

              <div className="inline-flex rounded-md border p-0.5 text-xs" style={{ borderColor: "var(--border-subtle)" }}>
                <button
                  type="button"
                  onClick={() => setQMode("guide")}
                  className="px-3 py-1 rounded-sm font-medium cursor-pointer"
                  style={
                    qMode === "guide"
                      ? { backgroundColor: "var(--accent)", color: "#ffffff" }
                      : { color: "var(--text-secondary)" }
                  }
                >
                  উত্তরমালাসহ (গাইড)
                </button>
                <button
                  type="button"
                  onClick={() => setQMode("practice")}
                  className="px-3 py-1 rounded-sm font-medium cursor-pointer"
                  style={
                    qMode === "practice"
                      ? { backgroundColor: "var(--accent)", color: "#ffffff" }
                      : { color: "var(--text-secondary)" }
                  }
                >
                  প্র্যাকটিস মোড
                </button>
              </div>
            </div>
          </div>

          <div className="space-y-4">
            {filteredQuestions.slice(0, visibleCount).map((q, idx) => (
              <QuestionCard
                key={q.id}
                question={q}
                index={idx}
                mode={qMode}
                showSubjectBadge
                isBookmarked={progress.bookmarks.includes(q.id)}
                onToggleBookmark={handleToggleBookmark}
              />
            ))}
            {filteredQuestions.length === 0 && (
              <div
                className="rounded-lg border p-6 text-center text-sm"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-muted)",
                }}
              >
                কোনো প্রশ্ন পাওয়া যায়নি। ফিল্টার পরিবর্তন করে আবার চেষ্টা করুন।
              </div>
            )}
            {visibleCount < filteredQuestions.length && (
              <div className="text-center pt-2">
                <button
                  type="button"
                  onClick={() => setVisibleCount((c) => c + 30)}
                  className="px-5 py-2 rounded-md border text-sm font-semibold cursor-pointer"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-strong)",
                    color: "var(--accent-text)",
                  }}
                >
                  আরও দেখুন ({toBanglaDigits(filteredQuestions.length - visibleCount)}টি বাকি)
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 5: GLOSSARY & WRITTEN/VIVA CHECKLIST */}
      {activeTab === "glossary" && (
        <div className="space-y-8">
          {/* Glossary */}
          <section
            className="rounded-lg border p-5 space-y-4"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-xl font-bold" style={{ color: "var(--accent-text)" }}>
                  গুরুত্বপূর্ণ ব্যাংকিং পরিভাষা ও Abbreviations ({toBanglaDigits(overview.glossary.length)}টি)
                </h2>
                <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                  প্রিলিমিনারি MCQ এবং ভাইভা বোর্ডের সবচেয়ে বেশি জিজ্ঞাসিত ব্যাংকিং শব্দাবলি।
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="relative md:col-span-2">
                <Search
                  className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                  style={{ color: "var(--text-muted)" }}
                />
                <input
                  type="text"
                  value={glossarySearch}
                  onChange={(e) => setGlossarySearch(e.target.value)}
                  placeholder="টার্ম বা পূর্ণরূপ খুঁজুন (যেমন: CRR, RTGS, BASEL, SWIFT, NPL)..."
                  className="w-full rounded-md border pl-9 pr-3 py-2 text-sm"
                  style={{
                    backgroundColor: "var(--bg-surface-alt)",
                    borderColor: "var(--border-subtle)",
                  }}
                />
              </div>

              <select
                value={glossaryCategory}
                onChange={(e) => setGlossaryCategory(e.target.value)}
                className="rounded-md border px-3 py-2 text-sm"
                style={{
                  backgroundColor: "var(--bg-surface-alt)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <option value="">সব ক্যাটাগরি</option>
                {glossaryCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {filteredGlossary.map((item) => (
                <div
                  key={item.term}
                  className="rounded-md border p-4 space-y-1.5"
                  style={{
                    backgroundColor: "var(--bg-surface-alt)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-bold text-base" style={{ color: "var(--accent-text)" }}>
                        {item.term}
                      </span>
                      <div className="text-xs font-semibold" style={{ color: "var(--text-muted)" }}>
                        {item.fullForm}
                      </div>
                    </div>
                    <span
                      className="px-2 py-0.5 rounded-sm border text-[11px] shrink-0"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-subtle)",
                        color: "var(--text-secondary)",
                      }}
                    >
                      {item.category}
                    </span>
                  </div>
                  <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                    {item.explanation}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Written & Viva Checklist */}
          <section
            className="rounded-lg border p-5 space-y-5"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-3" style={{ borderColor: "var(--border-subtle)" }}>
              <div>
                <h2 className="text-xl font-bold" style={{ color: "var(--accent-text)" }}>
                  লিখিত ও ভাইভা প্রস্তুতি চেকলিস্ট
                </h2>
                <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                  প্রতিটি ধাপ সম্পন্ন হলে টিক দিয়ে রাখুন (অটোমেটিক progress.json-এ সেভ হয়)।
                </p>
              </div>
              <span className="text-sm font-bold" style={{ color: "var(--accent-text)" }}>
                {toBanglaDigits(checklistDoneCount)} / {toBanglaDigits(overview.checklist.length)} সম্পন্ন
              </span>
            </div>

            {(
              [
                ["focus_writing", "১. Focus Writing প্রস্তুতি"],
                ["translation_written", "২. Translation, Precis, Letter ও Written Math"],
                ["viva", "৩. ভাইভা বোর্ড প্রস্তুতি"],
              ] as const
            ).map(([groupKey, groupTitle]) => {
              const items = overview.checklist.filter((c) => c.group === groupKey);
              return (
                <div key={groupKey} className="space-y-2.5">
                  <h3 className="font-bold text-base">{groupTitle}</h3>
                  <div className="space-y-2">
                    {items.map((item) => {
                      const done = Boolean(progress.bankChecklist?.[item.id]);
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => handleToggleChecklist(item.id)}
                          className="w-full text-left rounded-md border p-3.5 flex items-start gap-3 cursor-pointer transition-colors"
                          style={{
                            backgroundColor: done ? "var(--answer-bg)" : "var(--bg-surface-alt)",
                            borderColor: done ? "var(--answer-border)" : "var(--border-subtle)",
                          }}
                        >
                          <span
                            className="mt-0.5 shrink-0"
                            style={{ color: done ? "var(--answer-text)" : "var(--text-muted)" }}
                          >
                            {done ? (
                              <CheckCircle2 className="w-5 h-5" />
                            ) : (
                              <Circle className="w-5 h-5" />
                            )}
                          </span>
                          <div className="space-y-0.5">
                            <div
                              className={`font-semibold text-sm sm:text-base ${
                                done ? "line-through opacity-80" : ""
                              }`}
                            >
                              {item.label}
                            </div>
                            <div className="text-xs sm:text-sm" style={{ color: "var(--text-secondary)" }}>
                              {item.detail}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      )}
    </div>
  );
}

export function BankHubClient({
  overview,
  modules,
  modelTests,
  allQuestions,
  initialProgress,
}: {
  overview: BankOverviewData;
  modules: BankModuleSummary[];
  modelTests: BankModelTest[];
  allQuestions: BankMCQQuestion[];
  initialProgress: ProgressData;
}) {
  return (
    <AppShell initialSettings={initialProgress.settings}>
      <BankHubContent
        overview={overview}
        modules={modules}
        modelTests={modelTests}
        allQuestions={allQuestions}
        initialProgress={initialProgress}
      />
    </AppShell>
  );
}
