"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Ban,
  BarChart3,
  CheckCircle2,
  Circle,
  Flame,
  Search,
  Sparkles,
  Target,
} from "lucide-react";
import { AppShell, useAppShell } from "./AppShell";
import { toBanglaDigits } from "@/lib/format";
import type {
  AnalysisSubjectKey,
  AnalysisTopicItem,
  ProgressData,
  TopicAnalysisData,
  TopicPriority,
} from "@/lib/types";

const PRIORITY_ORDER: TopicPriority[] = ["must", "important", "moderate", "skip"];

const PRIORITY_META: Record<
  TopicPriority,
  {
    label: string;
    shortLabel: string;
    description: string;
    bgVar: string;
    borderVar: string;
    textVar: string;
  }
> = {
  must: {
    label: "অতি গুরুত্বপূর্ণ (Most Important)",
    shortLabel: "অতি গুরুত্বপূর্ণ",
    description: "অবশ্যই পড়ুন — বিগত পরীক্ষায় সবচেয়ে বেশি প্রশ্ন এখান থেকেই এসেছে।",
    bgVar: "var(--highlight-bg)",
    borderVar: "var(--highlight-border)",
    textVar: "var(--highlight-text)",
  },
  important: {
    label: "গুরুত্বপূর্ণ (Important)",
    shortLabel: "গুরুত্বপূর্ণ",
    description: "নিয়মিত প্রশ্ন আসে — প্রধান টপিকগুলোর পর এগুলো শেষ করুন।",
    bgVar: "var(--rule-bg)",
    borderVar: "var(--rule-border)",
    textVar: "var(--rule-text)",
  },
  moderate: {
    label: "মাঝারি গুরুত্ব (Moderate)",
    shortLabel: "মাঝারি",
    description: "মাঝে মাঝে প্রশ্ন আসে — সময় পেলে সংক্ষিপ্ত ছক ও বিগত প্রশ্ন দেখুন।",
    bgVar: "var(--tip-bg)",
    borderVar: "var(--tip-border)",
    textVar: "var(--tip-text)",
  },
  skip: {
    label: "বাদ দিন (Not Important / Skip)",
    shortLabel: "বাদ দিন",
    description: "এগুলো থেকে প্রায় প্রশ্ন আসে না (Low ROI) — শুরুতে একদম বাদ দিয়ে সময় বাঁচান।",
    bgVar: "var(--trap-bg)",
    borderVar: "var(--trap-border)",
    textVar: "var(--trap-text)",
  },
};

function PriorityIcon({ priority }: { priority: TopicPriority }) {
  const cls = "w-4 h-4 shrink-0";
  switch (priority) {
    case "must":
      return <Flame className={cls} />;
    case "important":
      return <Target className={cls} />;
    case "moderate":
      return <Sparkles className={cls} />;
    case "skip":
      return <Ban className={cls} />;
  }
}

function TopicAnalysisContent({
  data,
  initialProgress,
}: {
  data: TopicAnalysisData;
  initialProgress: ProgressData;
}) {
  const [progress, setProgress] = useState<ProgressData>(initialProgress);
  const [selectedSubject, setSelectedSubject] = useState<AnalysisSubjectKey | "all">("all");
  const [selectedPriority, setSelectedPriority] = useState<TopicPriority | "all">("all");
  const [statusFilter, setStatusFilter] = useState<"all" | "remaining" | "done">("all");
  const [hideSkipped, setHideSkipped] = useState<boolean>(false);
  const [searchText, setSearchText] = useState("");
  const { showToast } = useAppShell();

  const completedMap = progress.analysisCompleted ?? {};

  const summaryStats = useMemo(() => {
    const mustTopics = data.topics.filter((t) => t.priority === "must");
    const mustDone = mustTopics.filter((t) => Boolean(completedMap[t.id])).length;

    const studyTopics = data.topics.filter((t) => t.priority !== "skip");
    const studyDone = studyTopics.filter((t) => Boolean(completedMap[t.id])).length;
    const studyPct =
      studyTopics.length > 0 ? Math.round((studyDone / studyTopics.length) * 100) : 0;

    const skipCount = data.topics.filter((t) => t.priority === "skip").length;

    return {
      mustTotal: mustTopics.length,
      mustDone,
      mustPct: mustTopics.length > 0 ? Math.round((mustDone / mustTopics.length) * 100) : 0,
      studyTotal: studyTopics.length,
      studyDone,
      studyPct,
      skipCount,
    };
  }, [data.topics, completedMap]);

  const subjectCards = useMemo(() => {
    return data.subjects.map((sub) => {
      const subTopics = data.topics.filter((t) => t.subject === sub.key);
      const mustList = subTopics.filter((t) => t.priority === "must");
      const mustDone = mustList.filter((t) => Boolean(completedMap[t.id])).length;
      const studyList = subTopics.filter((t) => t.priority !== "skip");
      const studyDone = studyList.filter((t) => Boolean(completedMap[t.id])).length;
      const skipCount = subTopics.filter((t) => t.priority === "skip").length;
      const pct = studyList.length > 0 ? Math.round((studyDone / studyList.length) * 100) : 0;
      return {
        ...sub,
        mustTotal: mustList.length,
        mustDone,
        studyTotal: studyList.length,
        studyDone,
        skipCount,
        pct,
      };
    });
  }, [data.subjects, data.topics, completedMap]);

  const toggleTopic = async (topicId: string) => {
    const nextCompleted = !Boolean(completedMap[topicId]);
    setProgress((prev) => ({
      ...prev,
      analysisCompleted: {
        ...(prev.analysisCompleted ?? {}),
        [topicId]: nextCompleted,
      },
    }));

    try {
      const res = await fetch("/api/progress", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "toggleAnalysisTopic",
          topicId,
          completed: nextCompleted,
        }),
      });
      if (res.ok) {
        const resData = (await res.json()) as { progress: ProgressData };
        setProgress(resData.progress);
      }
    } catch {
      showToast("অ্যানালাইসিস চেকমার্ক সেভ করা যায়নি।");
    }
  };

  const filteredTopics = useMemo(() => {
    const term = searchText.trim().toLowerCase();
    return data.topics.filter((t) => {
      if (selectedSubject !== "all" && t.subject !== selectedSubject) return false;
      if (selectedPriority !== "all" && t.priority !== selectedPriority) return false;
      if (hideSkipped && t.priority === "skip" && selectedPriority !== "skip") return false;
      const isDone = Boolean(completedMap[t.id]);
      if (statusFilter === "done" && !isDone) return false;
      if (statusFilter === "remaining" && isDone) return false;
      if (term) {
        const hay = `${t.title} ${t.focusNote} ${t.expectedMarks}`.toLowerCase();
        if (!hay.includes(term)) return false;
      }
      return true;
    });
  }, [
    data.topics,
    selectedSubject,
    selectedPriority,
    hideSkipped,
    statusFilter,
    searchText,
    completedMap,
  ]);

  const groupedByPriority = useMemo(() => {
    const groups = new Map<TopicPriority, AnalysisTopicItem[]>();
    for (const p of PRIORITY_ORDER) {
      groups.set(p, []);
    }
    for (const item of filteredTopics) {
      groups.get(item.priority)?.push(item);
    }
    return PRIORITY_ORDER.map((p) => ({
      priority: p,
      items: groups.get(p) ?? [],
    })).filter((g) => g.items.length > 0);
  }, [filteredTopics]);

  const activeSubjectMeta =
    selectedSubject === "all"
      ? null
      : data.subjects.find((s) => s.key === selectedSubject) ?? null;

  const subjectLabelMap = useMemo(() => {
    const map = new Map<AnalysisSubjectKey, string>();
    for (const s of data.subjects) {
      map.set(s.key, s.shortLabel);
    }
    return map;
  }, [data.subjects]);

  return (
    <div className="space-y-7">
      {/* Top back link */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Link
          href="/"
          className="inline-flex items-center gap-1.5 text-sm font-semibold hover:underline"
          style={{ color: "var(--accent-text)" }}
        >
          <ArrowLeft className="w-4 h-4" />
          <span>ড্যাশবোর্ডে ফিরুন</span>
        </Link>
        <span className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
          চেকমার্ক স্বয়ংক্রিয়ভাবে progress.json-এ সংরক্ষণ হয়
        </span>
      </div>

      {/* Editorial Header + Summary Strip */}
      <section
        className="rounded-lg border p-5 sm:p-7 space-y-5"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="space-y-2 border-b pb-4" style={{ borderColor: "var(--border-subtle)" }}>
          <div className="inline-flex items-center gap-1.5 text-sm font-semibold" style={{ color: "var(--accent-text)" }}>
            <BarChart3 className="w-4 h-4" />
            <span>টপিক প্রায়োরিটি ও ROI অ্যানালাইসিস</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold">{data.title}</h1>
          <p className="text-base" style={{ color: "var(--text-secondary)" }}>
            {data.subtitle}
          </p>
        </div>

        <div
          className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x border rounded-md"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface-alt)",
          }}
        >
          <div className="p-3.5">
            <div className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
              অতি গুরুত্বপূর্ণ (Must) সম্পন্ন
            </div>
            <div className="text-xl font-bold mt-0.5" style={{ color: "var(--highlight-text)" }}>
              {toBanglaDigits(summaryStats.mustDone)} / {toBanglaDigits(summaryStats.mustTotal)} (
              {toBanglaDigits(summaryStats.mustPct)}%)
            </div>
          </div>

          <div className="p-3.5" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
              প্রয়োজনীয় টপিক সম্পন্ন
            </div>
            <div className="text-xl font-bold mt-0.5" style={{ color: "var(--accent-text)" }}>
              {toBanglaDigits(summaryStats.studyDone)} / {toBanglaDigits(summaryStats.studyTotal)} (
              {toBanglaDigits(summaryStats.studyPct)}%)
            </div>
          </div>

          <div className="p-3.5" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
              বাদ দেওয়া (Skip) টপিক
            </div>
            <div className="text-xl font-bold mt-0.5" style={{ color: "var(--trap-text)" }}>
              {toBanglaDigits(summaryStats.skipCount)}টি (সময় সাশ্রয়)
            </div>
          </div>

          <div className="p-3.5" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
              ফিল্টারকৃত টপিক
            </div>
            <div className="text-xl font-bold mt-0.5">
              {toBanglaDigits(filteredTopics.length)}টি প্রদর্শিত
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
              width: `${summaryStats.studyPct}%`,
              backgroundColor: "var(--accent)",
            }}
          />
        </div>
      </section>

      {/* 4 Subject Summary Cards */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {subjectCards.map((sub) => {
          const isSelected = selectedSubject === sub.key;
          return (
            <button
              key={sub.key}
              type="button"
              onClick={() => setSelectedSubject(isSelected ? "all" : sub.key)}
              className="text-left rounded-lg border p-4 space-y-2.5 cursor-pointer transition-colors"
              style={{
                backgroundColor: isSelected ? "var(--accent-soft)" : "var(--bg-surface)",
                borderColor: isSelected ? "var(--accent)" : "var(--border-subtle)",
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-bold text-base" style={{ color: "var(--accent-text)" }}>
                  {sub.shortLabel}
                </span>
                <span className="text-xs font-bold" style={{ color: "var(--accent-text)" }}>
                  {toBanglaDigits(sub.pct)}%
                </span>
              </div>
              <div className="text-xs" style={{ color: "var(--text-muted)" }}>
                {sub.examMarksHint}
              </div>
              <div className="text-xs space-y-0.5" style={{ color: "var(--text-secondary)" }}>
                <div>
                  Must Read: <strong>{toBanglaDigits(sub.mustDone)}/{toBanglaDigits(sub.mustTotal)}</strong>
                </div>
                <div>
                  প্রয়োজনীয়: <strong>{toBanglaDigits(sub.studyDone)}/{toBanglaDigits(sub.studyTotal)}</strong> • বাদ: {toBanglaDigits(sub.skipCount)}টি
                </div>
              </div>
              <div
                className="h-1.5 w-full rounded-sm overflow-hidden"
                style={{ backgroundColor: "var(--bg-surface-alt)" }}
              >
                <div
                  className="h-full transition-all duration-300"
                  style={{ width: `${sub.pct}%`, backgroundColor: "var(--accent)" }}
                />
              </div>
            </button>
          );
        })}
      </section>

      {/* Subject Strategy Box */}
      {activeSubjectMeta && (
        <div
          className="rounded-r-md border border-l-4 px-4 py-3.5 text-sm sm:text-base"
          style={{
            backgroundColor: "var(--rule-bg)",
            borderColor: "var(--border-subtle)",
            borderLeftColor: "var(--rule-border)",
            color: "var(--rule-text)",
          }}
        >
          <strong>{activeSubjectMeta.label} কৌশল: </strong>
          {activeSubjectMeta.strategyTip}
        </div>
      )}

      {/* Filter Bar */}
      <section
        className="rounded-lg border p-4 space-y-3"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setSelectedSubject("all")}
            className="px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer"
            style={
              selectedSubject === "all"
                ? { backgroundColor: "var(--accent)", borderColor: "var(--accent)", color: "#ffffff" }
                : { backgroundColor: "var(--bg-surface-alt)", borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }
            }
          >
            সব বিষয়
          </button>
          {data.subjects.map((s) => (
            <button
              key={s.key}
              type="button"
              onClick={() => setSelectedSubject(s.key)}
              className="px-3 py-1.5 rounded-md border text-xs font-semibold cursor-pointer"
              style={
                selectedSubject === s.key
                  ? { backgroundColor: "var(--accent)", borderColor: "var(--accent)", color: "#ffffff" }
                  : { backgroundColor: "var(--bg-surface-alt)", borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }
              }
            >
              {s.shortLabel}
            </button>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative md:col-span-2">
            <Search
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: "var(--text-muted)" }}
            />
            <input
              type="text"
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder="টপিক খুঁজুন (যেমন: সন্ধি, Preposition, শতকরা, সংবিধান, ক্যালকুলাস)..."
              className="w-full rounded-md border pl-9 pr-3 py-2 text-sm"
              style={{
                backgroundColor: "var(--bg-surface-alt)",
                borderColor: "var(--border-subtle)",
              }}
            />
          </div>

          <div className="inline-flex rounded-md border p-0.5 text-xs" style={{ borderColor: "var(--border-subtle)" }}>
            {(
              [
                ["all", "সব"],
                ["remaining", "বাকি আছে"],
                ["done", "সম্পন্ন"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setStatusFilter(key)}
                className="flex-1 px-2.5 py-1.5 rounded-sm font-medium cursor-pointer"
                style={
                  statusFilter === key
                    ? { backgroundColor: "var(--accent)", color: "#ffffff" }
                    : { color: "var(--text-secondary)" }
                }
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex flex-wrap gap-1.5 text-xs">
            <button
              type="button"
              onClick={() => setSelectedPriority("all")}
              className="px-2.5 py-1 rounded-full border font-semibold cursor-pointer"
              style={
                selectedPriority === "all"
                  ? { backgroundColor: "var(--accent)", borderColor: "var(--accent)", color: "#ffffff" }
                  : { backgroundColor: "var(--bg-surface-alt)", borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }
              }
            >
              সব গুরুত্ব
            </button>
            {PRIORITY_ORDER.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setSelectedPriority(p)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full border font-semibold cursor-pointer"
                style={
                  selectedPriority === p
                    ? { backgroundColor: "var(--accent)", borderColor: "var(--accent)", color: "#ffffff" }
                    : { backgroundColor: "var(--bg-surface-alt)", borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }
                }
              >
                <PriorityIcon priority={p} />
                <span>{PRIORITY_META[p].shortLabel}</span>
              </button>
            ))}
          </div>

          <label
            className="inline-flex items-center gap-2 text-xs font-medium cursor-pointer"
            style={{ color: "var(--text-secondary)" }}
          >
            <input
              type="checkbox"
              checked={hideSkipped}
              onChange={(e) => setHideSkipped(e.target.checked)}
              className="accent-[var(--accent)]"
            />
            <span>বাদ দেওয়া (Skip) টপিক লুকান</span>
          </label>
        </div>
      </section>

      {/* Grouped Priority Sections */}
      <div className="space-y-7">
        {groupedByPriority.map(({ priority, items }) => {
          const meta = PRIORITY_META[priority];
          const doneInGroup = items.filter((i) => Boolean(completedMap[i.id])).length;
          return (
            <section
              key={priority}
              className="rounded-lg border overflow-hidden"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div
                className="px-4 sm:px-5 py-3.5 border-b border-l-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                style={{
                  backgroundColor: meta.bgVar,
                  borderBottomColor: "var(--border-subtle)",
                  borderLeftColor: meta.borderVar,
                  color: meta.textVar,
                }}
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 font-bold text-base sm:text-lg">
                    <PriorityIcon priority={priority} />
                    <span>
                      {meta.label} ({toBanglaDigits(items.length)}টি)
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm opacity-90">{meta.description}</p>
                </div>
                {priority !== "skip" && (
                  <span className="text-xs sm:text-sm font-bold shrink-0">
                    সম্পন্ন: {toBanglaDigits(doneInGroup)} / {toBanglaDigits(items.length)}
                  </span>
                )}
              </div>

              <div className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                {items.map((item) => {
                  const isDone = Boolean(completedMap[item.id]);
                  return (
                    <div
                      key={item.id}
                      className="p-4 sm:px-5 flex items-start gap-3 transition-colors"
                      style={{
                        backgroundColor: isDone ? "var(--answer-bg)" : "transparent",
                        borderColor: "var(--border-subtle)",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => toggleTopic(item.id)}
                        title={isDone ? "আনমার্ক করুন" : "সম্পন্ন হিসেবে মার্ক করুন"}
                        className="mt-0.5 shrink-0 cursor-pointer"
                        style={{
                          color: isDone ? "var(--answer-text)" : "var(--text-muted)",
                        }}
                      >
                        {isDone ? (
                          <CheckCircle2 className="w-5 h-5" />
                        ) : (
                          <Circle className="w-5 h-5" />
                        )}
                      </button>

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className="px-2 py-0.5 rounded-sm border text-xs font-semibold"
                            style={{
                              backgroundColor: "var(--bg-surface-alt)",
                              borderColor: "var(--border-subtle)",
                              color: "var(--accent-text)",
                            }}
                          >
                            {subjectLabelMap.get(item.subject) ?? item.subject}
                          </span>
                          <span
                            className="px-2 py-0.5 rounded-sm border text-xs font-medium"
                            style={{
                              backgroundColor: "var(--bg-surface-alt)",
                              borderColor: "var(--border-subtle)",
                              color: "var(--text-secondary)",
                            }}
                          >
                            নম্বর: {item.expectedMarks}
                          </span>
                          <span className="text-xs" style={{ color: "var(--text-muted)" }}>
                            • {item.frequency}
                          </span>
                        </div>

                        <h3
                          className={`font-bold text-base leading-snug ${
                            isDone ? "line-through opacity-75" : ""
                          }`}
                        >
                          {item.title}
                        </h3>

                        <p className="text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                          {item.focusNote}
                        </p>

                        {item.weekRefs && item.weekRefs.length > 0 && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1">
                            {item.weekRefs.map((w) => (
                              <Link
                                key={w}
                                href={`/week/${w}`}
                                className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md border text-xs font-semibold hover:underline"
                                style={{
                                  backgroundColor: "var(--accent-soft)",
                                  borderColor: "var(--border-subtle)",
                                  color: "var(--accent-text)",
                                }}
                              >
                                <span>সপ্তাহ {toBanglaDigits(w)} পড়ুন</span>
                                <ArrowRight className="w-3 h-3" />
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}

        {groupedByPriority.length === 0 && (
          <div
            className="rounded-lg border p-6 text-center text-sm"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-muted)",
            }}
          >
            কোনো টপিক পাওয়া যায়নি। ফিল্টার পরিবর্তন করে দেখুন।
          </div>
        )}
      </div>
    </div>
  );
}

export function TopicAnalysisClient({
  data,
  initialProgress,
}: {
  data: TopicAnalysisData;
  initialProgress: ProgressData;
}) {
  return (
    <AppShell initialSettings={initialProgress.settings}>
      <TopicAnalysisContent data={data} initialProgress={initialProgress} />
    </AppShell>
  );
}
