"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Circle,
  ClipboardCopy,
  FileText,
  Layers,
  Plus,
  Printer,
  RotateCcw,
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
import { QuestionEditorModal } from "./QuestionEditorModal";
import { TopicReadObserver } from "./TopicReadObserver";
import { ModelTestRunner } from "./ModelTestRunner";
import { buildLecturePrompt, toBanglaDigits } from "@/lib/format";
import type {
  MCQQuestion,
  ModelTestAttempt,
  ProgressData,
  PromptTemplateData,
  StudyPlan,
  SubjectKey,
  WeekData,
} from "@/lib/types";

function WeekViewerContent({
  initialWeek,
  initialProgress,
  studyPlan,
  promptTemplate,
}: {
  initialWeek: WeekData;
  initialProgress: ProgressData;
  studyPlan: StudyPlan;
  promptTemplate: PromptTemplateData;
}) {
  const [weekData, setWeekData] = useState<WeekData>(initialWeek);
  const [progress, setProgress] = useState<ProgressData>(initialProgress);
  const [activeTab, setActiveTab] = useState<string>(
    initialWeek.sections[0]?.key ?? "modelTest"
  );
  const [questionMode, setQuestionMode] = useState<"guide" | "practice">(
    initialProgress.settings.showAnswersByDefault ? "guide" : "practice"
  );

  const [notesMode, setNotesMode] = useState<"full" | "revision">("full");
  const [mcqFilter, setMcqFilter] = useState<McqFilterState>(DEFAULT_MCQ_FILTER);

  // Editor modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<"edit" | "create">("edit");
  const [editingQuestion, setEditingQuestion] = useState<MCQQuestion | null>(null);
  const [createTarget, setCreateTarget] = useState<"section" | "modelTest">("section");
  const [createSubject, setCreateSubject] = useState<SubjectKey>("bangla");
  const [createTopic, setCreateTopic] = useState("");

  const { showToast } = useAppShell();

  const sections = weekData.sections ?? [];
  const activeSection = sections.find((s) => s.key === activeTab);
  const filteredMcqs = useFilteredMcqs(activeSection?.mcqs ?? [], mcqFilter);

  useEffect(() => {
    setMcqFilter(DEFAULT_MCQ_FILTER);
  }, [activeTab]);
  const completedCount = sections.filter(
    (s) => progress.topics[`${weekData.week}:${s.key}`]?.completed
  ).length;
  const weekPct =
    sections.length > 0 ? Math.round((completedCount / sections.length) * 100) : 0;

  const setTopicCompletion = useCallback(
    async (
      topicKey: string,
      completed: boolean,
      options?: { autoMarked?: boolean; manuallyUnmarked?: boolean }
    ) => {
      setProgress((prev) => ({
        ...prev,
        topics: {
          ...prev.topics,
          [topicKey]: {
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
            action: "setTopicStatus",
            topicKey,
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
    async (topicKey: string) => {
      await setTopicCompletion(topicKey, true, {
        autoMarked: true,
        manuallyUnmarked: false,
      });
      showToast(
        "এই টপিকটি পড়া সম্পন্ন হিসেবে অটো-মার্ক হয়েছে।",
        "Unmark করুন",
        () => {
          void setTopicCompletion(topicKey, false, {
            autoMarked: false,
            manuallyUnmarked: true,
          });
        }
      );
    },
    [setTopicCompletion, showToast]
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

  const openEditModal = (q: MCQQuestion) => {
    setEditorMode("edit");
    setEditingQuestion(q);
    setCreateTarget(q.isModelTest ? "modelTest" : "section");
    setEditorOpen(true);
  };

  const openCreateModal = (target: "section" | "modelTest", secKey?: SubjectKey, topic?: string) => {
    setEditorMode("create");
    setEditingQuestion(null);
    setCreateTarget(target);
    setCreateSubject(secKey ?? sections[0]?.key ?? "bangla");
    setCreateTopic(topic ?? activeSection?.topic ?? "");
    setEditorOpen(true);
  };

  const handleQuestionSaved = (saved: MCQQuestion) => {
    setWeekData((prev) => {
      if (editorMode === "edit") {
        return {
          ...prev,
          sections: prev.sections.map((sec) => ({
            ...sec,
            mcqs: sec.mcqs.map((q) => (q.id === saved.id ? saved : q)),
          })),
          modelTest: {
            ...prev.modelTest,
            questions: prev.modelTest.questions.map((q) => (q.id === saved.id ? saved : q)),
          },
        };
      }
      if (saved.isModelTest) {
        return {
          ...prev,
          modelTest: {
            ...prev.modelTest,
            questions: [...prev.modelTest.questions, saved],
          },
        };
      }
      return {
        ...prev,
        sections: prev.sections.map((sec) =>
          sec.key === saved.subject ? { ...sec, mcqs: [...sec.mcqs, saved] } : sec
        ),
      };
    });
    showToast(
      editorMode === "edit"
        ? "প্রশ্নটি সংশোধন করে JSON ফাইলে সেভ করা হয়েছে।"
        : "নতুন প্রশ্নটি JSON ফাইলে যোগ করা হয়েছে।"
    );
  };

  const handleDeleteQuestion = async (q: MCQQuestion) => {
    if (!window.confirm("আপনি কি নিশ্চিতভাবে এই প্রশ্নটি মুছে ফেলতে চান?")) return;
    try {
      const res = await fetch(
        `/api/weeks/${q.week}/questions/${encodeURIComponent(q.id)}`,
        { method: "DELETE" }
      );
      if (!res.ok) throw new Error("Delete failed");
      setWeekData((prev) => ({
        ...prev,
        sections: prev.sections.map((sec) => ({
          ...sec,
          mcqs: sec.mcqs.filter((item) => item.id !== q.id),
        })),
        modelTest: {
          ...prev.modelTest,
          questions: prev.modelTest.questions.filter((item) => item.id !== q.id),
        },
      }));
      showToast("প্রশ্নটি মুছে ফেলা হয়েছে।");
    } catch {
      showToast("প্রশ্ন মুছে ফেলতে সমস্যা হয়েছে।");
    }
  };

  const handleCopyPrompt = async () => {
    const planMonth = studyPlan.study_plan.find((m) =>
      m.weeks.some((w) => w.week === weekData.week)
    );
    const planWeek = planMonth?.weeks.find((w) => w.week === weekData.week);
    const prompt = buildLecturePrompt(
      promptTemplate.lecturePromptTemplate,
      weekData.week,
      weekData.month,
      weekData.theme,
      planWeek?.subjects,
      planWeek?.focus
    );
    try {
      await navigator.clipboard.writeText(prompt);
      showToast(`সপ্তাহ ${toBanglaDigits(weekData.week)}-এর লেকচার শিট প্রম্পট কপি হয়েছে!`);
    } catch {
      showToast("ক্লিপবোর্ডে কপি করা যায়নি।");
    }
  };

  const handleAttemptSaved = (attempt: ModelTestAttempt) => {
    setProgress((prev) => ({
      ...prev,
      modelTestAttempts: [attempt, ...prev.modelTestAttempts],
    }));
    showToast("মডেল টেস্টের রেজাল্ট সেভ হয়েছে!");
  };

  const activeSectionIdx = sections.findIndex((s) => s.key === activeTab);
  const nextTabKey =
    activeSectionIdx >= 0 && activeSectionIdx < sections.length - 1
      ? sections[activeSectionIdx + 1].key
      : activeSectionIdx === sections.length - 1
      ? "modelTest"
      : null;

  return (
    <div
      className="mx-auto space-y-6"
      style={{ maxWidth: "var(--reading-max-width, 58rem)" }}
    >
      {/* Top Action & Navigation Header */}
      <div
        className="no-print rounded-lg border p-4 sm:p-5 space-y-4"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-sm font-medium"
              style={{
                backgroundColor: "var(--bg-surface-alt)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <ArrowLeft className="w-4 h-4" />
              <span>সব সপ্তাহ</span>
            </Link>
            <div className="text-sm font-medium" style={{ color: "var(--text-muted)" }}>
              মাস {toBanglaDigits(weekData.month)} • {weekData.theme}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {weekData.week > 1 && (
              <Link
                href={`/week/${weekData.week - 1}`}
                className="px-3 py-1.5 rounded-md border text-sm font-medium"
                style={{
                  backgroundColor: "var(--bg-surface-alt)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                ← সপ্তাহ {toBanglaDigits(weekData.week - 1)}
              </Link>
            )}
            {weekData.week < 24 && (
              <Link
                href={`/week/${weekData.week + 1}`}
                className="px-3 py-1.5 rounded-md border text-sm font-medium"
                style={{
                  backgroundColor: "var(--bg-surface-alt)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                সপ্তাহ {toBanglaDigits(weekData.week + 1)} →
              </Link>
            )}
          </div>
        </div>

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold">{weekData.title}</h1>
            <p className="text-sm mt-0.5" style={{ color: "var(--text-secondary)" }}>
              অগ্রগতি: {toBanglaDigits(completedCount)}/{toBanglaDigits(sections.length)} টপিক সম্পন্ন ({toBanglaDigits(weekPct)}%)
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex rounded-md border p-0.5 text-xs font-medium"
              style={{
                backgroundColor: "var(--bg-surface-alt)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <button
                type="button"
                onClick={() => setQuestionMode("guide")}
                className="px-2.5 py-1.5 rounded-sm cursor-pointer"
                style={
                  questionMode === "guide"
                    ? { backgroundColor: "var(--accent)", color: "#ffffff" }
                    : { color: "var(--text-secondary)" }
                }
              >
                উত্তরসহ (গাইড)
              </button>
              <button
                type="button"
                onClick={() => setQuestionMode("practice")}
                className="px-2.5 py-1.5 rounded-sm cursor-pointer"
                style={
                  questionMode === "practice"
                    ? { backgroundColor: "var(--accent)", color: "#ffffff" }
                    : { color: "var(--text-secondary)" }
                }
              >
                প্র্যাকটিস মোড
              </button>
            </div>

            <button
              type="button"
              onClick={handleCopyPrompt}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: "var(--bg-surface-alt)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <ClipboardCopy className="w-3.5 h-3.5" />
              <span>প্রম্পট কপি</span>
            </button>

            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer"
              style={{
                backgroundColor: "var(--bg-surface-alt)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <Printer className="w-3.5 h-3.5" />
              <span>প্রিন্ট / PDF</span>
            </button>

            <button
              type="button"
              onClick={() =>
                openCreateModal(
                  activeTab === "modelTest" ? "modelTest" : "section",
                  activeSection?.key,
                  activeSection?.topic
                )
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-xs font-semibold text-white cursor-pointer"
              style={{ backgroundColor: "var(--accent)" }}
            >
              <Plus className="w-3.5 h-3.5" />
              <span>নতুন প্রশ্ন</span>
            </button>
          </div>
        </div>

        {/* Classic Underlined Editorial Subject Tabs */}
        <div
          className="flex flex-wrap gap-5 pt-2 border-b"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          {sections.map((sec) => {
            const tKey = `${weekData.week}:${sec.key}`;
            const done = Boolean(progress.topics[tKey]?.completed);
            const isActive = activeTab === sec.key;

            return (
              <button
                key={sec.key}
                type="button"
                onClick={() => setActiveTab(sec.key)}
                className="inline-flex items-center gap-1.5 pb-2.5 text-sm border-b-2 transition-colors cursor-pointer"
                style={
                  isActive
                    ? {
                        borderColor: "var(--accent)",
                        color: "var(--accent-text)",
                        fontWeight: 700,
                      }
                    : {
                        borderColor: "transparent",
                        color: done ? "var(--answer-text)" : "var(--text-secondary)",
                        fontWeight: 500,
                      }
                }
              >
                {done ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                ) : (
                  <FileText className="w-4 h-4 shrink-0 opacity-75" />
                )}
                <span>{sec.title}</span>
                <span className="text-xs opacity-75">({toBanglaDigits(sec.mcqs.length)})</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => setActiveTab("modelTest")}
            className="inline-flex items-center gap-1.5 pb-2.5 text-sm border-b-2 transition-colors cursor-pointer"
            style={
              activeTab === "modelTest"
                ? {
                    borderColor: "var(--accent)",
                    color: "var(--accent-text)",
                    fontWeight: 700,
                  }
                : {
                    borderColor: "transparent",
                    color: "var(--text-secondary)",
                    fontWeight: 500,
                  }
            }
          >
            <span>মডেল টেস্ট</span>
            <span className="text-xs opacity-75">
              ({toBanglaDigits(weekData.modelTest.questions.length)})
            </span>
          </button>
        </div>
      </div>

      {/* Screen Active Tab View — Printed Lecture Sheet Container */}
      <div className="no-print">
        {activeSection && (() => {
          const topicKey = `${weekData.week}:${activeSection.key}`;
          const topicStatus = progress.topics[topicKey];
          const isCompleted = Boolean(topicStatus?.completed);

          return (
            <div
              className="rounded-lg border p-5 sm:p-8 space-y-6"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
            >
              {/* Coaching Sheet Masthead + Manual Mark/Unmark */}
              <div
                className="pb-4 border-b-2 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                style={{ borderColor: "var(--border-strong)" }}
              >
                <div className="space-y-1">
                  <div className="text-sm font-semibold" style={{ color: "var(--accent-text)" }}>
                    {activeSection.title} • সপ্তাহ {toBanglaDigits(weekData.week)}
                  </div>
                  <h2 className="text-2xl font-bold">{activeSection.topic}</h2>
                  {activeSection.summary && (
                    <p className="text-base" style={{ color: "var(--text-secondary)" }}>
                      {activeSection.summary}
                    </p>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    setTopicCompletion(topicKey, !isCompleted, {
                      autoMarked: false,
                      manuallyUnmarked: isCompleted,
                    })
                  }
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-md border text-sm font-semibold shrink-0 cursor-pointer"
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
                    <>
                      <RotateCcw className="w-4 h-4" />
                      <span>সম্পন্ন (Unmark করুন)</span>
                    </>
                  ) : (
                    <>
                      <Circle className="w-4 h-4" />
                      <span>Mark as Complete</span>
                    </>
                  )}
                </button>
              </div>

              <ExamTrendBox section={activeSection} />

              {/* Full notes / quick revision switch */}
              <div className="no-print flex flex-wrap items-center justify-between gap-3">
                <div
                  className="inline-flex rounded-md border p-0.5 text-sm font-medium"
                  style={{ backgroundColor: "var(--bg-surface-alt)", borderColor: "var(--border-subtle)" }}
                >
                  {(
                    [
                      ["full", "পূর্ণ লেকচার", Layers],
                      ["revision", "দ্রুত রিভিশন", Zap],
                    ] as const
                  ).map(([key, label, Icon]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setNotesMode(key)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-sm cursor-pointer"
                      style={
                        notesMode === key
                          ? { backgroundColor: "var(--accent)", color: "#ffffff" }
                          : { color: "var(--text-secondary)" }
                      }
                    >
                      <Icon className="w-4 h-4" />
                      <span>{label}</span>
                    </button>
                  ))}
                </div>
                {notesMode === "revision" && (
                  <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                    শুধু তথ্যকণিকা, শর্টকাট, মনে রাখার কৌশল, কমন ভুল ও রিভিশন পয়েন্ট দেখানো হচ্ছে
                  </span>
                )}
              </div>

              {notesMode === "full" && <NotesTableOfContents notes={activeSection.notes} />}

              {/* Coaching Lecture Notes */}
              <section className="space-y-5">
                {notesMode === "revision" && <RevisionList section={activeSection} />}
                <LectureNotesRenderer
                  notes={activeSection.notes}
                  revisionOnly={notesMode === "revision"}
                />
                {notesMode === "full" && <RevisionList section={activeSection} />}
                <ReferencesList section={activeSection} />
              </section>

              {/* Topic MCQs */}
              <section
                className="space-y-4 pt-5 border-t-2"
                style={{ borderColor: "var(--border-strong)" }}
              >
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <h3 className="text-xl font-bold">
                    বিগত ও গুরুত্বপূর্ণ MCQ অনুশীলন ({toBanglaDigits(activeSection.mcqs.length)}টি)
                  </h3>
                  <button
                    type="button"
                    onClick={() =>
                      openCreateModal("section", activeSection.key, activeSection.topic)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer"
                    style={{
                      backgroundColor: "var(--bg-surface-alt)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--accent-text)",
                    }}
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>এই টপিকে প্রশ্ন যোগ করুন</span>
                  </button>
                </div>

                <McqFilterBar
                  mcqs={activeSection.mcqs}
                  filter={mcqFilter}
                  onChange={setMcqFilter}
                  shownCount={filteredMcqs.length}
                />

                {activeSection.mcqs.length === 0 ? (
                  <div
                    className="rounded-md border p-6 text-center text-base"
                    style={{
                      backgroundColor: "var(--bg-surface-alt)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-muted)",
                    }}
                  >
                    এই টপিকে এখনো কোনো MCQ যোগ করা হয়নি। "+ এই টপিকে প্রশ্ন যোগ করুন" অথবা "ডাটা ও প্রম্পট" পেজ ব্যবহার করে যুক্ত করুন।
                  </div>
                ) : (
                  <div className="space-y-4">
                    {filteredMcqs.map((q, idx) => (
                      <QuestionCard
                        key={q.id}
                        question={q}
                        index={idx}
                        mode={questionMode}
                        showSubjectBadge={activeSection.key === "focus"}
                        isBookmarked={progress.bookmarks.includes(q.id)}
                        onToggleBookmark={handleToggleBookmark}
                        onEdit={openEditModal}
                        onDelete={handleDeleteQuestion}
                      />
                    ))}
                  </div>
                )}
              </section>

              {/* Auto-mark as read observer */}
              <TopicReadObserver
                topicKey={topicKey}
                topicLabel={`${activeSection.title}: ${activeSection.topic}`}
                topicStatus={topicStatus}
                onAutoMark={handleAutoMark}
              />

              {/* Next section button */}
              {nextTabKey && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      setActiveTab(nextTabKey);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md text-sm font-semibold text-white cursor-pointer"
                    style={{ backgroundColor: "var(--accent)" }}
                  >
                    <span>
                      {nextTabKey === "modelTest"
                        ? "সাপ্তাহিক মডেল টেস্টে যান"
                        : "পরবর্তী বিষয়ে যান"}
                    </span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>
              )}
            </div>
          );
        })()}

        {activeTab === "modelTest" && (
          <ModelTestRunner
            week={weekData.week}
            modelTest={weekData.modelTest}
            bookmarks={progress.bookmarks}
            attempts={progress.modelTestAttempts}
            onToggleBookmark={handleToggleBookmark}
            onEditQuestion={openEditModal}
            onDeleteQuestion={handleDeleteQuestion}
            onAttemptSaved={handleAttemptSaved}
          />
        )}
      </div>

      {/* Print-Only Full Lecture Sheet (all 4 subjects + MCQs + Model Test) */}
      <div className="hidden print-only space-y-8">
        <div className="border-b-2 pb-4">
          <div className="text-xs font-semibold">
            বাংলাদেশ সরকারি চাকরি প্রস্তুতি (১১–২০তম গ্রেড) • মাস {toBanglaDigits(weekData.month)}
          </div>
          <h1 className="text-2xl font-bold mt-1">{weekData.title}</h1>
          <div className="text-sm mt-1">থিম: {weekData.theme}</div>
        </div>

        {sections.map((sec, sIdx) => (
          <section key={sec.key} className={sIdx > 0 ? "print-break-before space-y-5" : "space-y-5"}>
            <div className="border-b pb-2">
              <h2 className="text-xl font-bold">
                {sec.title}: {sec.topic}
              </h2>
            </div>
            <ExamTrendBox section={sec} />
            <LectureNotesRenderer notes={sec.notes} />
            <RevisionList section={sec} />
            <ReferencesList section={sec} />
            {sec.mcqs.length > 0 && (
              <div className="space-y-3 pt-2">
                <h3 className="text-base font-bold">
                  বিগত সরকারি চাকরির পরীক্ষার MCQ ({toBanglaDigits(sec.mcqs.length)}টি)
                </h3>
                {sec.mcqs.map((q, idx) => (
                  <QuestionCard key={q.id} question={q} index={idx} mode="guide" />
                ))}
              </div>
            )}
          </section>
        ))}

        {weekData.modelTest.questions.length > 0 && (
          <section className="print-break-before space-y-4">
            <div className="border-b pb-2">
              <h2 className="text-xl font-bold">{weekData.modelTest.title}</h2>
              <p className="text-sm">
                পূর্ণমান: {toBanglaDigits(weekData.modelTest.totalMarks)} • সময়:{" "}
                {toBanglaDigits(weekData.modelTest.durationMinutes)} মিনিট
              </p>
            </div>
            {weekData.modelTest.questions.map((q, idx) => (
              <QuestionCard key={q.id} question={q} index={idx} mode="guide" showSubjectBadge />
            ))}
          </section>
        )}
      </div>

      {/* Question Create / Edit Modal */}
      <QuestionEditorModal
        open={editorOpen}
        mode={editorMode}
        initialQuestion={editingQuestion}
        defaultWeek={weekData.week}
        defaultSubject={createSubject}
        defaultTopic={createTopic}
        target={createTarget}
        onClose={() => setEditorOpen(false)}
        onSaved={handleQuestionSaved}
      />
    </div>
  );
}

export function WeekViewerClient({
  initialWeek,
  initialProgress,
  studyPlan,
  promptTemplate,
}: {
  initialWeek: WeekData;
  initialProgress: ProgressData;
  studyPlan: StudyPlan;
  promptTemplate: PromptTemplateData;
}) {
  return (
    <AppShell initialSettings={initialProgress.settings}>
      <WeekViewerContent
        initialWeek={initialWeek}
        initialProgress={initialProgress}
        studyPlan={studyPlan}
        promptTemplate={promptTemplate}
      />
    </AppShell>
  );
}
