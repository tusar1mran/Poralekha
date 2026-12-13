"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Bookmark, Filter, Plus, RotateCcw, Search } from "lucide-react";
import { useAppShell } from "./AppShell";
import { useProgress } from "./ProgressProvider";
import { QuestionCard } from "./QuestionCard";
import { QuestionEditorModal } from "./QuestionEditorModal";
import { useAuth } from "./AuthProvider";
import { deleteQuestion } from "@/lib/content-admin";
import { fetchExamSets, fetchSetQuestions } from "@/lib/exam-client";
import { toBanglaDigits, toEnglishDigits } from "@/lib/format";
import type { FilterFacets, MCQQuestion, ProgressData, SubjectKey } from "@/lib/types";

function QuestionBankContent({
  initialQuestions,
  initialFacets,
}: {
  initialQuestions: MCQQuestion[];
  initialFacets: FilterFacets;
  initialProgress?: ProgressData;
}) {
  const [questions, setQuestions] = useState<MCQQuestion[]>(initialQuestions);
  const { progress, dispatchProgress } = useProgress();

  // Filters
  const [searchText, setSearchText] = useState("");
  const [selectedSubject, setSelectedSubject] = useState<string>("");
  const [selectedTopic, setSelectedTopic] = useState<string>("");
  const [selectedExamCategory, setSelectedExamCategory] = useState<string>("");
  const [selectedExamOrg, setSelectedExamOrg] = useState<string>("");
  const [selectedYear, setSelectedYear] = useState<string>("");
  const [selectedWeek, setSelectedWeek] = useState<string>("");
  const [bookmarkedOnly, setBookmarkedOnly] = useState(false);
  const [includeModelTest, setIncludeModelTest] = useState(true);
  const [mode, setMode] = useState<"guide" | "practice">(
    progress.settings.showAnswersByDefault ? "guide" : "practice"
  );
  const [visibleCount, setVisibleCount] = useState(40);
  const [examLoad, setExamLoad] = useState<{ done: number; total: number; failed: boolean }>({
    done: 0,
    total: 0,
    failed: false,
  });

  // Exam-wise papers (examSetQuestions) are too large to ship with the server render,
  // so load them in the browser in small batches and merge them into the list.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const sets = await fetchExamSets();
        if (cancelled) return;
        setExamLoad({ done: 0, total: sets.length, failed: false });
        const BATCH = 8;
        for (let i = 0; i < sets.length; i += BATCH) {
          const chunk = sets.slice(i, i + BATCH);
          const lists = await Promise.all(chunk.map((s) => fetchSetQuestions(s.id).catch(() => [])));
          if (cancelled) return;
          const incoming = lists.flatMap((list, idx) =>
            list.map((q) => ({ ...q, examSetId: q.examSetId ?? chunk[idx].id }))
          );
          setQuestions((prev) => {
            const seen = new Set(prev.map((q) => q.id));
            const fresh = incoming.filter((q) => !seen.has(q.id));
            return fresh.length ? [...prev, ...fresh] : prev;
          });
          setExamLoad({ done: Math.min(i + BATCH, sets.length), total: sets.length, failed: false });
        }
      } catch {
        if (!cancelled) setExamLoad((p) => ({ ...p, failed: true }));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("bookmarked") === "1") setBookmarkedOnly(true);
  }, []);

  useEffect(() => {
    setMode(progress.settings.showAnswersByDefault ? "guide" : "practice");
  }, [progress.settings.showAnswersByDefault]);

  // Modal state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editorMode, setEditorMode] = useState<"edit" | "create">("edit");
  const [editingQuestion, setEditingQuestion] = useState<MCQQuestion | null>(null);

  const { showToast } = useAppShell();
  const { isAdmin } = useAuth();

  const availableTopics = useMemo(() => {
    const set = new Set<string>();
    for (const q of questions) {
      if (!selectedSubject || q.subject === selectedSubject) {
        if (q.topic) set.add(q.topic);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "bn"));
  }, [questions, selectedSubject]);

  const availableOrgs = useMemo(() => {
    const set = new Set<string>();
    for (const q of questions) {
      if (!selectedExamCategory || q.examCategory === selectedExamCategory) {
        if (q.examOrg) set.add(q.examOrg);
      }
    }
    return Array.from(set).sort((a, b) => a.localeCompare(b, "bn"));
  }, [questions, selectedExamCategory]);

  const availableYears = useMemo(() => {
    const set = new Set<number>(initialFacets.years);
    for (const q of questions) {
      if (q.year) set.add(Number(q.year));
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [questions, initialFacets.years]);

  const availableCategories = useMemo(() => {
    const set = new Set<string>(initialFacets.examCategories);
    for (const q of questions) {
      if (q.examCategory) set.add(q.examCategory);
    }
    return Array.from(set);
  }, [questions, initialFacets.examCategories]);

  const filteredQuestions = useMemo(() => {
    const bookmarkSet = new Set(progress.bookmarks);
    const qLower = searchText.trim().toLowerCase();
    const qEn = toEnglishDigits(qLower);
    const qBn = toBanglaDigits(qLower);

    return questions.filter((item) => {
      if (!includeModelTest && item.isModelTest) return false;
      if (selectedSubject && item.subject !== selectedSubject) return false;
      if (selectedTopic && item.topic !== selectedTopic) return false;
      if (selectedExamCategory && item.examCategory !== selectedExamCategory) return false;
      if (selectedExamOrg && item.examOrg !== selectedExamOrg) return false;
      if (selectedYear && Number(item.year) !== Number(selectedYear)) return false;
      if (selectedWeek && item.week !== Number(selectedWeek)) return false;
      if (bookmarkedOnly && !bookmarkSet.has(item.id)) return false;

      if (qLower) {
        const hay = [
          item.question,
          item.topic,
          item.examOrg,
          item.examCategory,
          item.explanation,
          item.options.ক,
          item.options.খ,
          item.options.গ,
          item.options.ঘ,
          String(item.year),
          toBanglaDigits(item.year),
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(qLower) && !hay.includes(qEn) && !hay.includes(qBn)) {
          return false;
        }
      }
      return true;
    });
  }, [
    questions,
    progress.bookmarks,
    includeModelTest,
    selectedSubject,
    selectedTopic,
    selectedExamCategory,
    selectedExamOrg,
    selectedYear,
    selectedWeek,
    bookmarkedOnly,
    searchText,
  ]);

  const clearFilters = () => {
    setSearchText("");
    setSelectedSubject("");
    setSelectedTopic("");
    setSelectedExamCategory("");
    setSelectedExamOrg("");
    setSelectedYear("");
    setSelectedWeek("");
    setBookmarkedOnly(false);
    setIncludeModelTest(true);
    setVisibleCount(40);
  };

  const handleToggleBookmark = async (questionId: string) => {
    try {
      await dispatchProgress({ action: "toggleBookmark", questionId });
    } catch {
      // ignore
    }
  };

  const handleQuestionSaved = (saved: MCQQuestion) => {
    if (editorMode === "edit") {
      setQuestions((prev) => prev.map((q) => (q.id === saved.id ? saved : q)));
      showToast("প্রশ্নটি সংশোধন করে JSON-এ সেভ করা হয়েছে।");
    } else {
      setQuestions((prev) => [saved, ...prev]);
      showToast("নতুন প্রশ্নটি JSON-এ যোগ করা হয়েছে।");
    }
  };

  const handleDeleteQuestion = async (q: MCQQuestion) => {
    if (!window.confirm("আপনি কি নিশ্চিতভাবে এই প্রশ্নটি মুছে ফেলতে চান?")) return;
    try {
      await deleteQuestion(q);
      setQuestions((prev) => prev.filter((item) => item.id !== q.id));
      showToast("প্রশ্নটি মুছে ফেলা হয়েছে।");
    } catch {
      showToast("প্রশ্ন মুছে ফেলতে সমস্যা হয়েছে।");
    }
  };

  const visibleItems = filteredQuestions.slice(0, visibleCount);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div
        className="rounded-lg border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div>
          <h1 className="text-xl sm:text-2xl font-bold flex items-center gap-2">
            <Filter className="w-5 h-5" style={{ color: "var(--accent-text)" }} />
            <span>প্রশ্নব্যাংক ও স্মার্ট ফিল্টার</span>
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
            বিষয়, টপিক, সাল, সপ্তাহ এবং পরীক্ষার প্রতিষ্ঠান (প্রাইমারি, নিবন্ধন, বিসিএস, খাদ্য/স্বাস্থ্য/রেলওয়ে, মন্ত্রণালয়) অনুযায়ী প্রশ্ন ফিল্টার ও এডিট করুন।
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <div
            className="inline-flex rounded-md border p-0.5 text-xs font-medium"
            style={{
              backgroundColor: "var(--bg-surface-alt)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <button
              type="button"
              onClick={() => setMode("guide")}
              className="px-2.5 py-1.5 rounded-sm cursor-pointer"
              style={
                mode === "guide"
                  ? { backgroundColor: "var(--accent)", color: "#ffffff" }
                  : { color: "var(--text-secondary)" }
              }
            >
              উত্তরসহ
            </button>
            <button
              type="button"
              onClick={() => setMode("practice")}
              className="px-2.5 py-1.5 rounded-sm cursor-pointer"
              style={
                mode === "practice"
                  ? { backgroundColor: "var(--accent)", color: "#ffffff" }
                  : { color: "var(--text-secondary)" }
              }
            >
              প্র্যাকটিস
            </button>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setEditorMode("create");
                setEditingQuestion(null);
                setEditorOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs sm:text-sm font-semibold text-white cursor-pointer"
              style={{ backgroundColor: "var(--accent)" }}
            >
              <Plus className="w-4 h-4" />
              <span>নতুন প্রশ্ন যোগ করুন</span>
            </button>
          )}
        </div>
      </div>

      {/* Filter Panel */}
      <div
        className="rounded-lg border p-4 sm:p-5 space-y-4"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        {/* Search */}
        <div className="relative">
          <Search
            className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2"
            style={{ color: "var(--text-muted)" }}
          />
          <input
            type="text"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="প্রশ্ন, অপশন, ব্যাখ্যা, সাল (যেমন: 2023 বা ২০২৩) বা প্রতিষ্ঠানের নাম লিখে খুঁজুন..."
            className="w-full rounded-md border pl-10 pr-4 py-2.5 text-sm"
            style={{
              backgroundColor: "var(--bg-surface-alt)",
              borderColor: "var(--border-subtle)",
            }}
          />
        </div>

        {/* Dropdown Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {/* Subject */}
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-muted)" }}>
              বিষয় (Subject)
            </label>
            <select
              value={selectedSubject}
              onChange={(e) => {
                setSelectedSubject(e.target.value);
                setSelectedTopic("");
              }}
              className="w-full rounded-md border px-3 py-2 text-sm"
              style={{
                backgroundColor: "var(--bg-surface-alt)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <option value="">সব বিষয়</option>
              {initialFacets.subjects.map((s) => (
                <option key={s.key} value={s.key}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          {/* Topic */}
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-muted)" }}>
              টপিক (Topic)
            </label>
            <select
              value={selectedTopic}
              onChange={(e) => setSelectedTopic(e.target.value)}
              className="w-full rounded-md border px-3 py-2 text-sm"
              style={{
                backgroundColor: "var(--bg-surface-alt)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <option value="">সব টপিক</option>
              {availableTopics.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>

          {/* Exam Category (Primary, Nibondhon, BCS, etc.) */}
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-muted)" }}>
              পরীক্ষার ধরন / প্রতিষ্ঠান (Primary, নিবন্ধন...)
            </label>
            <select
              value={selectedExamCategory}
              onChange={(e) => {
                setSelectedExamCategory(e.target.value);
                setSelectedExamOrg("");
              }}
              className="w-full rounded-md border px-3 py-2 text-sm"
              style={{
                backgroundColor: "var(--bg-surface-alt)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <option value="">সব প্রতিষ্ঠান / পরীক্ষা</option>
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Specific Exam Org */}
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-muted)" }}>
              নির্দিষ্ট পরীক্ষা / মন্ত্রণালয়
            </label>
            <select
              value={selectedExamOrg}
              onChange={(e) => setSelectedExamOrg(e.target.value)}
              className="w-full rounded-md border px-3 py-2 text-sm"
              style={{
                backgroundColor: "var(--bg-surface-alt)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <option value="">সব পরীক্ষা</option>
              {availableOrgs.map((org) => (
                <option key={org} value={org}>
                  {org}
                </option>
              ))}
            </select>
          </div>

          {/* Year */}
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-muted)" }}>
              সাল (Year)
            </label>
            <select
              value={selectedYear}
              onChange={(e) => setSelectedYear(e.target.value)}
              className="w-full rounded-md border px-3 py-2 text-sm"
              style={{
                backgroundColor: "var(--bg-surface-alt)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <option value="">সব সাল</option>
              {availableYears.map((yr) => (
                <option key={yr} value={String(yr)}>
                  {toBanglaDigits(yr)}
                </option>
              ))}
            </select>
          </div>

          {/* Week */}
          <div>
            <label className="block text-xs font-semibold mb-1" style={{ color: "var(--text-muted)" }}>
              সপ্তাহ (Week)
            </label>
            <select
              value={selectedWeek}
              onChange={(e) => setSelectedWeek(e.target.value)}
              className="w-full rounded-md border px-3 py-2 text-sm"
              style={{
                backgroundColor: "var(--bg-surface-alt)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <option value="">সব সপ্তাহ</option>
              {Array.from({ length: 24 }, (_, i) => i + 1).map((w) => (
                <option key={w} value={String(w)}>
                  সপ্তাহ {toBanglaDigits(w)}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Quick Category Chips + Toggles */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { label: "প্রাইমারি", value: "প্রাথমিক শিক্ষক নিয়োগ" },
              { label: "নিবন্ধন (NTRCA)", value: "শিক্ষক নিবন্ধন (NTRCA)" },
              { label: "বিসিএস", value: "বিসিএস (BCS)" },
              { label: "খাদ্য অধিদপ্তর", value: "খাদ্য অধিদপ্তর" },
              { label: "স্বাস্থ্য", value: "স্বাস্থ্য অধিদপ্তর" },
              { label: "রেলওয়ে", value: "বাংলাদেশ রেলওয়ে" },
              { label: "মন্ত্রণালয়", value: "মন্ত্রণালয় (অর্থ/স্বরাষ্ট্র/জনপ্রশাসন/পররাষ্ট্র)" },
            ].map((chip) => {
              const active = selectedExamCategory === chip.value;
              return (
                <button
                  key={chip.value}
                  type="button"
                  onClick={() =>
                    setSelectedExamCategory(active ? "" : chip.value)
                  }
                  className="px-2.5 py-1 rounded-md border text-xs font-medium cursor-pointer"
                  style={
                    active
                      ? {
                          backgroundColor: "var(--accent)",
                          borderColor: "var(--accent)",
                          color: "#ffffff",
                        }
                      : {
                          backgroundColor: "var(--bg-surface-alt)",
                          borderColor: "var(--border-subtle)",
                          color: "var(--text-secondary)",
                        }
                  }
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs">
            <button
              type="button"
              onClick={() => setBookmarkedOnly((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border font-medium cursor-pointer"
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
                    }
              }
            >
              <Bookmark className="w-3.5 h-3.5" />
              <span>বুকমার্ক ({toBanglaDigits(progress.bookmarks.length)})</span>
            </button>

            <label className="inline-flex items-center gap-1.5 cursor-pointer">
              <input
                type="checkbox"
                checked={includeModelTest}
                onChange={(e) => setIncludeModelTest(e.target.checked)}
              />
              <span>মডেল টেস্ট প্রশ্নসহ</span>
            </label>

            <button
              type="button"
              onClick={clearFilters}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border font-medium cursor-pointer"
              style={{
                backgroundColor: "var(--bg-surface-alt)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>রিসেট</span>
            </button>
          </div>
        </div>
      </div>

      {/* Results Count */}
      <div className="flex items-center justify-between text-sm">
        <span className="font-semibold">
          ফলাফল: {toBanglaDigits(filteredQuestions.length)}টি প্রশ্ন পাওয়া গেছে
        </span>
        {examLoad.total > 0 && examLoad.done < examLoad.total && (
          <span style={{ color: "var(--text-muted)" }}>
            পরীক্ষার প্রশ্ন লোড হচ্ছে ({toBanglaDigits(examLoad.done)}/{toBanglaDigits(examLoad.total)})...
          </span>
        )}
        {examLoad.failed && (
          <span style={{ color: "var(--text-muted)" }}>পরীক্ষার প্রশ্ন সম্পূর্ণ লোড হয়নি।</span>
        )}
        {filteredQuestions.length > visibleCount && (
          <span style={{ color: "var(--text-muted)" }}>
            দেখানো হচ্ছে {toBanglaDigits(visibleItems.length)}টি
          </span>
        )}
      </div>

      {/* Question List */}
      {visibleItems.length === 0 ? (
        <div
          className="rounded-lg border p-8 text-center space-y-2"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <p className="font-semibold">এই ফিল্টারে কোনো প্রশ্ন পাওয়া যায়নি।</p>
          <p className="text-sm" style={{ color: "var(--text-muted)" }}>
            ফিল্টার পরিবর্তন করে দেখুন অথবা "+ নতুন প্রশ্ন যোগ করুন" বাটনে ক্লিক করুন।
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {visibleItems.map((q, idx) => (
            <QuestionCard
              key={q.id}
              question={q}
              index={idx}
              mode={mode}
              showSubjectBadge
              isBookmarked={progress.bookmarks.includes(q.id)}
              onToggleBookmark={handleToggleBookmark}
              onEdit={(item) => {
                setEditorMode("edit");
                setEditingQuestion(item);
                setEditorOpen(true);
              }}
              onDelete={handleDeleteQuestion}
            />
          ))}

          {filteredQuestions.length > visibleCount && (
            <div className="flex justify-center pt-2">
              <button
                type="button"
                onClick={() => setVisibleCount((c) => c + 40)}
                className="px-5 py-2.5 rounded-md border text-sm font-semibold cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--border-strong)",
                }}
              >
                আরও প্রশ্ন দেখুন ({toBanglaDigits(filteredQuestions.length - visibleCount)}টি বাকি)
              </button>
            </div>
          )}
        </div>
      )}

      <QuestionEditorModal
        open={editorOpen}
        mode={editorMode}
        initialQuestion={editingQuestion}
        defaultWeek={selectedWeek ? Number(selectedWeek) : 1}
        defaultSubject={(selectedSubject as SubjectKey) || "bangla"}
        defaultTopic={selectedTopic}
        onClose={() => setEditorOpen(false)}
        onSaved={handleQuestionSaved}
      />
    </div>
  );
}

export function QuestionBankClient({
  initialQuestions,
  initialFacets,
  initialProgress,
}: {
  initialQuestions: MCQQuestion[];
  initialFacets: FilterFacets;
  initialProgress: ProgressData;
}) {
  return (
    <>
      <QuestionBankContent
        initialQuestions={initialQuestions}
        initialFacets={initialFacets}
        initialProgress={initialProgress}
      />
    </>
  );
}
