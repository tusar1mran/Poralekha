"use client";

import React, { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  Eye,
  EyeOff,
  FileText,
  Printer,
  Zap,
} from "lucide-react";
import { AppShell, useAppShell } from "./AppShell";
import { LectureNotesRenderer, NotesTableOfContents } from "./LectureNotesRenderer";
import {
  DEFAULT_MCQ_FILTER,
  ExamTrendBox,
  McqFilterBar,
  ReferencesList,
  RevisionList,
  useFilteredMcqs,
  type McqFilterState,
} from "./SectionStudyAids";
import { QuestionCard } from "./QuestionCard";
import { TopicReadObserver } from "./TopicReadObserver";
import { toBanglaDigits } from "@/lib/format";
import type {
  BankModule,
  BankModuleSummary,
  BankWrittenItem,
  ProgressData,
} from "@/lib/types";

const WRITTEN_CATEGORY_LABELS: Record<BankWrittenItem["category"], string> = {
  focus_en: "English Focus",
  focus_bn: "বাংলা ফোকাস",
  translation: "Translation",
  letter: "Letter / Application",
  viva: "Viva Q&A",
};

function BankModuleViewerContent({
  module,
  allModules,
  initialProgress,
}: {
  module: BankModule;
  allModules: BankModuleSummary[];
  initialProgress: ProgressData;
}) {
  const [progress, setProgress] = useState<ProgressData>(initialProgress);
  const [notesMode, setNotesMode] = useState<"full" | "revision">("full");
  const [mcqMode, setMcqMode] = useState<"guide" | "practice">(
    initialProgress.settings.showAnswersByDefault ? "guide" : "practice"
  );
  const [mcqFilter, setMcqFilter] = useState<McqFilterState>(DEFAULT_MCQ_FILTER);
  const [writtenCategory, setWrittenCategory] = useState<string>("all");
  const [revealedWritten, setRevealedWritten] = useState<Record<string, boolean>>({});

  const { showToast } = useAppShell();

  const filteredMcqs = useFilteredMcqs(module.mcqs ?? [], mcqFilter);
  const moduleStatus = progress.bankModules?.[module.slug];
  const isCompleted = Boolean(moduleStatus?.completed);

  const currentIndex = allModules.findIndex((m) => m.slug === module.slug);
  const prevModule = currentIndex > 0 ? allModules[currentIndex - 1] : null;
  const nextModule =
    currentIndex >= 0 && currentIndex < allModules.length - 1
      ? allModules[currentIndex + 1]
      : null;

  const setModuleCompletion = useCallback(
    async (
      slug: string,
      completed: boolean,
      options?: { autoMarked?: boolean; manuallyUnmarked?: boolean }
    ) => {
      setProgress((prev) => ({
        ...prev,
        bankModules: {
          ...(prev.bankModules ?? {}),
          [slug]: {
            completed,
            completedAt: completed ? new Date().toISOString() : undefined,
            autoMarked: Boolean(options?.autoMarked),
            manuallyUnmarked: Boolean(options?.manuallyUnmarked),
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
            completed,
            autoMarked: Boolean(options?.autoMarked),
            manuallyUnmarked: Boolean(options?.manuallyUnmarked),
          }),
        });
        if (res.ok) {
          const data = (await res.json()) as { progress: ProgressData };
          setProgress(data.progress);
        }
      } catch {
        showToast("প্রগ্রেস সেভ করতে সমস্যা হয়েছে।");
      }
    },
    [showToast]
  );

  const handleAutoMark = useCallback(
    async (slug: string) => {
      await setModuleCompletion(slug, true, {
        autoMarked: true,
        manuallyUnmarked: false,
      });
      showToast(
        "এই ব্যাংক মডিউলটি পড়া সম্পন্ন হিসেবে অটো-মার্ক হয়েছে।",
        "Unmark করুন",
        () => {
          void setModuleCompletion(slug, false, {
            autoMarked: false,
            manuallyUnmarked: true,
          });
        }
      );
    },
    [setModuleCompletion, showToast]
  );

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

  const writtenItems = module.writtenItems ?? [];
  const filteredWrittenItems = useMemo(() => {
    if (writtenCategory === "all") return writtenItems;
    return writtenItems.filter((w) => w.category === writtenCategory);
  }, [writtenItems, writtenCategory]);

  const allWrittenRevealed =
    filteredWrittenItems.length > 0 &&
    filteredWrittenItems.every((w) => revealedWritten[w.id]);

  const toggleAllWritten = () => {
    const nextState = !allWrittenRevealed;
    setRevealedWritten((prev) => {
      const copy = { ...prev };
      for (const item of filteredWrittenItems) {
        copy[item.id] = nextState;
      }
      return copy;
    });
  };

  return (
    <div className="space-y-6 mx-auto" style={{ maxWidth: "var(--reading-max-width, 58rem)" }}>
      {/* Top Breadcrumb & Prev/Next */}
      <div className="no-print flex flex-wrap items-center justify-between gap-3">
        <Link
          href="/bank"
          className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"
          style={{ color: "var(--accent-text)" }}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>ব্যাংক প্রস্তুতি হাব-এ ফিরুন</span>
        </Link>

        <div className="flex items-center gap-2">
          {prevModule && (
            <Link
              href={`/bank/${prevModule.slug}`}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border text-xs font-medium"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>মডিউল {toBanglaDigits(prevModule.order)}</span>
            </Link>
          )}
          {nextModule && (
            <Link
              href={`/bank/${nextModule.slug}`}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md border text-xs font-medium"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <span>মডিউল {toBanglaDigits(nextModule.order)}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          )}
        </div>
      </div>

      {/* Horizontal Module Switcher */}
      <div className="no-print flex flex-wrap gap-1.5">
        {allModules.map((m) => {
          const active = m.slug === module.slug;
          const done = Boolean(progress.bankModules?.[m.slug]?.completed);
          return (
            <Link
              key={m.slug}
              href={`/bank/${m.slug}`}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold transition-colors"
              style={
                active
                  ? {
                      backgroundColor: "var(--accent)",
                      borderColor: "var(--accent)",
                      color: "#ffffff",
                    }
                  : {
                      backgroundColor: "var(--bg-surface)",
                      borderColor: done ? "var(--answer-border)" : "var(--border-subtle)",
                      color: done ? "var(--answer-text)" : "var(--text-secondary)",
                    }
              }
            >
              {done && <CheckCircle2 className="w-3.5 h-3.5" />}
              <span>
                {toBanglaDigits(m.order)}. {m.shortTitle}
              </span>
            </Link>
          );
        })}
      </div>

      {/* Module Header */}
      <section
        className="rounded-lg border p-5 sm:p-7 space-y-4"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2 text-xs font-semibold">
              <span style={{ color: "var(--accent-text)" }}>
                মডিউল {toBanglaDigits(module.order)} / {toBanglaDigits(allModules.length)}
              </span>
              <span
                className="px-2 py-0.5 rounded-sm border"
                style={{
                  backgroundColor: "var(--bg-surface-alt)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                {module.examWeight}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold">{module.title}</h1>
            <p className="text-sm font-medium" style={{ color: "var(--accent-text)" }}>
              {module.subtitle}
            </p>
            <p className="text-base" style={{ color: "var(--text-secondary)" }}>
              {module.summary}
            </p>
          </div>

          <div className="no-print flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() =>
                setModuleCompletion(module.slug, !isCompleted, {
                  autoMarked: false,
                  manuallyUnmarked: isCompleted,
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border text-sm font-semibold cursor-pointer"
              style={
                isCompleted
                  ? {
                      backgroundColor: "var(--answer-bg)",
                      borderColor: "var(--answer-border)",
                      color: "var(--answer-text)",
                    }
                  : {
                      backgroundColor: "var(--accent)",
                      borderColor: "var(--accent)",
                      color: "#ffffff",
                    }
              }
            >
              {isCompleted ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <Circle className="w-4 h-4" />
              )}
              <span>{isCompleted ? "সম্পন্ন হয়েছে" : "সম্পন্ন মার্ক করুন"}</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-md border text-sm font-medium cursor-pointer"
              style={{
                backgroundColor: "var(--bg-surface-alt)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <Printer className="w-4 h-4" />
              <span>প্রিন্ট</span>
            </button>
          </div>
        </div>
      </section>

      {/* Lecture Sheet Card */}
      <section
        className="rounded-lg border p-5 sm:p-7 space-y-5"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="no-print flex flex-wrap items-center justify-between gap-3 border-b pb-3" style={{ borderColor: "var(--border-subtle)" }}>
          <h2 className="text-lg font-bold" style={{ color: "var(--accent-text)" }}>
            বই-ধাঁচের লেকচার শিট
          </h2>
          <div
            className="inline-flex rounded-md border p-0.5 text-xs"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <button
              type="button"
              onClick={() => setNotesMode("full")}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-sm font-medium cursor-pointer"
              style={
                notesMode === "full"
                  ? { backgroundColor: "var(--accent)", color: "#ffffff" }
                  : { color: "var(--text-secondary)" }
              }
            >
              <FileText className="w-3.5 h-3.5" />
              <span>পূর্ণাঙ্গ নোট</span>
            </button>
            <button
              type="button"
              onClick={() => setNotesMode("revision")}
              className="inline-flex items-center gap-1 px-3 py-1 rounded-sm font-medium cursor-pointer"
              style={
                notesMode === "revision"
                  ? { backgroundColor: "var(--accent)", color: "#ffffff" }
                  : { color: "var(--text-secondary)" }
              }
            >
              <Zap className="w-3.5 h-3.5" />
              <span>কুইক রিভিশন</span>
            </button>
          </div>
        </div>

        <ExamTrendBox section={module} />
        {notesMode === "full" && <NotesTableOfContents notes={module.notes} />}
        <LectureNotesRenderer notes={module.notes} revisionOnly={notesMode === "revision"} />
        <RevisionList section={module} />
        <ReferencesList section={module} />
      </section>

      {/* Written & Viva Practice Items (Module 7 or any module with writtenItems) */}
      {writtenItems.length > 0 && (
        <section
          className="rounded-lg border p-5 sm:p-7 space-y-5"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3" style={{ borderColor: "var(--border-subtle)" }}>
            <div>
              <h2 className="text-xl font-bold" style={{ color: "var(--accent-text)" }}>
                লিখিত ও ভাইভা মডেল অনুশীলন ({toBanglaDigits(writtenItems.length)}টি)
              </h2>
              <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                প্রথমে নিজে ভাবুন বা খাতায় লিখুন, তারপর নমুনা উত্তর মিলিয়ে দেখুন।
              </p>
            </div>
            <button
              type="button"
              onClick={toggleAllWritten}
              className="no-print inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: "var(--bg-surface-alt)",
                borderColor: "var(--border-subtle)",
                color: "var(--accent-text)",
              }}
            >
              {allWrittenRevealed ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
              <span>{allWrittenRevealed ? "সব উত্তর লুকান" : "সব নমুনা উত্তর দেখুন"}</span>
            </button>
          </div>

          <div className="no-print flex flex-wrap gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setWrittenCategory("all")}
              className="px-3 py-1 rounded-full border font-semibold cursor-pointer"
              style={
                writtenCategory === "all"
                  ? { backgroundColor: "var(--accent)", borderColor: "var(--accent)", color: "#ffffff" }
                  : { backgroundColor: "var(--bg-surface-alt)", borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }
              }
            >
              সব ({toBanglaDigits(writtenItems.length)})
            </button>
            {(Object.keys(WRITTEN_CATEGORY_LABELS) as BankWrittenItem["category"][]).map((cat) => {
              const count = writtenItems.filter((w) => w.category === cat).length;
              if (count === 0) return null;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setWrittenCategory(cat)}
                  className="px-3 py-1 rounded-full border font-semibold cursor-pointer"
                  style={
                    writtenCategory === cat
                      ? { backgroundColor: "var(--accent)", borderColor: "var(--accent)", color: "#ffffff" }
                      : { backgroundColor: "var(--bg-surface-alt)", borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }
                  }
                >
                  {WRITTEN_CATEGORY_LABELS[cat]} ({toBanglaDigits(count)})
                </button>
              );
            })}
          </div>

          <div className="space-y-4">
            {filteredWrittenItems.map((item) => {
              const open = Boolean(revealedWritten[item.id]);
              return (
                <article
                  key={item.id}
                  className="print-avoid-break rounded-md border p-4 sm:p-5 space-y-3"
                  style={{
                    backgroundColor: "var(--bg-surface-alt)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className="px-2 py-0.5 rounded-sm border text-xs font-bold"
                      style={{
                        backgroundColor: "var(--accent-soft)",
                        borderColor: "var(--border-subtle)",
                        color: "var(--accent-text)",
                      }}
                    >
                      {WRITTEN_CATEGORY_LABELS[item.category]}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        setRevealedWritten((prev) => ({ ...prev, [item.id]: !open }))
                      }
                      className="no-print inline-flex items-center gap-1.5 px-3 py-1 rounded-md border text-xs font-semibold cursor-pointer"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-strong)",
                        color: "var(--accent-text)",
                      }}
                    >
                      {open ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      <span>{open ? "নমুনা উত্তর লুকান" : "নমুনা উত্তর দেখুন"}</span>
                    </button>
                  </div>

                  <h3 className="text-base sm:text-lg font-bold">{item.title}</h3>
                  <p className="text-base" style={{ color: "var(--text-secondary)" }}>
                    {item.prompt}
                  </p>

                  {item.keyPoints && item.keyPoints.length > 0 && (
                    <div
                      className="rounded-md border p-3 text-sm space-y-1"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      <div className="font-bold" style={{ color: "var(--accent-text)" }}>
                        মূল পয়েন্ট (Outline):
                      </div>
                      <ul className="list-disc pl-5 space-y-0.5" style={{ color: "var(--text-secondary)" }}>
                        {item.keyPoints.map((kp, i) => (
                          <li key={i}>{kp}</li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {open && (
                    <div
                      className="rounded-r-md border border-l-4 px-4 py-3.5 space-y-2 whitespace-pre-line text-base"
                      style={{
                        backgroundColor: "var(--answer-bg)",
                        borderColor: "var(--border-subtle)",
                        borderLeftColor: "var(--answer-border)",
                        color: "var(--answer-text)",
                      }}
                    >
                      <div className="font-bold">নমুনা উত্তর:</div>
                      <div>{item.modelAnswer}</div>
                      {item.tips && (
                        <div className="text-sm pt-2 border-t border-current/20">
                          <strong>টিপস:</strong> {item.tips}
                        </div>
                      )}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </section>
      )}

      {/* Module Practice MCQs */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold" style={{ color: "var(--accent-text)" }}>
            অনুশীলন MCQ ({toBanglaDigits(module.mcqs.length)}টি প্রশ্ন)
          </h2>

          <div
            className="no-print inline-flex rounded-md border p-0.5 text-xs"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <button
              type="button"
              onClick={() => setMcqMode("guide")}
              className="px-3 py-1 rounded-sm font-medium cursor-pointer"
              style={
                mcqMode === "guide"
                  ? { backgroundColor: "var(--accent)", color: "#ffffff" }
                  : { color: "var(--text-secondary)" }
              }
            >
              উত্তরমালাসহ (গাইড)
            </button>
            <button
              type="button"
              onClick={() => setMcqMode("practice")}
              className="px-3 py-1 rounded-sm font-medium cursor-pointer"
              style={
                mcqMode === "practice"
                  ? { backgroundColor: "var(--accent)", color: "#ffffff" }
                  : { color: "var(--text-secondary)" }
              }
            >
              প্র্যাকটিস মোড
            </button>
          </div>
        </div>

        <McqFilterBar
          mcqs={module.mcqs}
          filter={mcqFilter}
          onChange={setMcqFilter}
          shownCount={filteredMcqs.length}
        />

        <div className="space-y-4">
          {filteredMcqs.map((q, idx) => (
            <QuestionCard
              key={q.id}
              question={q}
              index={idx}
              mode={mcqMode}
              showSubjectBadge
              isBookmarked={progress.bookmarks.includes(q.id)}
              onToggleBookmark={handleToggleBookmark}
            />
          ))}
        </div>
      </section>

      {/* Auto-mark-as-read sentinel */}
      <TopicReadObserver
        topicKey={module.slug}
        topicLabel={module.shortTitle}
        topicStatus={moduleStatus}
        onAutoMark={handleAutoMark}
      />
    </div>
  );
}

export function BankModuleViewerClient({
  module,
  allModules,
  initialProgress,
}: {
  module: BankModule;
  allModules: BankModuleSummary[];
  initialProgress: ProgressData;
}) {
  return (
    <AppShell initialSettings={initialProgress.settings}>
      <BankModuleViewerContent
        module={module}
        allModules={allModules}
        initialProgress={initialProgress}
      />
    </AppShell>
  );
}
