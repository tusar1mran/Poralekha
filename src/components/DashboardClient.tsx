"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  Bookmark,
  CheckCircle2,
  ChevronDown,
  Circle,
  ClipboardCheck,
  Filter,
  Flame,
  History,
  ListChecks,
  Play,
  Target,
} from "lucide-react";
import { useAppShell } from "./AppShell";
import { useProgress } from "./ProgressProvider";
import { BCS_SYLLABUS_TOPIC_IDS, countBcsSyllabusDone } from "@/lib/bcs-syllabus";
import { toBanglaDigits } from "@/lib/format";
import type { ProgressData, StudyPlan, WeekSummary } from "@/lib/types";

function DashboardContent({
  studyPlan,
  weekSummaries,
}: {
  studyPlan: StudyPlan;
  weekSummaries: WeekSummary[];
  initialProgress?: ProgressData;
}) {
  const { progress, dispatchProgress } = useProgress();
  const { settings, showToast } = useAppShell();

  const todayKey = new Date().toISOString().slice(0, 10);
  const todayTyping = progress.typingLogs.find((l) => l.date === todayKey);
  const [bnWpm, setBnWpm] = useState<string>(todayTyping?.banglaWpm ? String(todayTyping.banglaWpm) : "");
  const [enWpm, setEnWpm] = useState<string>(todayTyping?.englishWpm ? String(todayTyping.englishWpm) : "");

  useEffect(() => {
    setBnWpm(todayTyping?.banglaWpm ? String(todayTyping.banglaWpm) : "");
    setEnWpm(todayTyping?.englishWpm ? String(todayTyping.englishWpm) : "");
  }, [todayTyping?.banglaWpm, todayTyping?.englishWpm]);

  const summaryMap = useMemo(() => {
    const m = new Map<number, WeekSummary>();
    for (const s of weekSummaries) {
      m.set(s.week, s);
    }
    return m;
  }, [weekSummaries]);

  const stats = useMemo(() => {
    let totalTopics = 0;
    let completedTopics = 0;
    let completedWeeks = 0;
    let totalMcqs = 0;

    for (const w of weekSummaries) {
      totalMcqs += w.mcqCount + w.modelTestCount;
      let weekDoneCount = 0;
      for (const s of w.sections) {
        totalTopics += 1;
        const tKey = `${w.week}:${s.key}`;
        if (progress.topics[tKey]?.completed) {
          completedTopics += 1;
          weekDoneCount += 1;
        }
      }
      const manuallyDone = progress.weeks[String(w.week)]?.completed;
      if (manuallyDone || (w.sections.length > 0 && weekDoneCount === w.sections.length)) {
        completedWeeks += 1;
      }
    }

    const overallPct = totalTopics > 0 ? Math.round((completedTopics / totalTopics) * 100) : 0;
    const latestAttempt = progress.modelTestAttempts[0];

    return {
      totalTopics,
      completedTopics,
      completedWeeks,
      totalWeeks: studyPlan.total_weeks,
      totalMcqs,
      overallPct,
      latestAttempt,
    };
  }, [weekSummaries, progress, studyPlan.total_weeks]);

  const weekDone = (week: number) => {
    const sections = summaryMap.get(week)?.sections ?? [];
    const done = sections.filter((s) => progress.topics[`${week}:${s.key}`]?.completed).length;
    const complete =
      Boolean(progress.weeks[String(week)]?.completed) || (sections.length > 0 && done === sections.length);
    return { done, total: sections.length, complete };
  };

  // The week to continue with: the first one that is not finished yet.
  const focus = useMemo(() => {
    const all = studyPlan.study_plan.flatMap((m) => m.weeks.map((w) => ({ ...w, month: m.month })));
    const current = all.find((w) => !weekDone(w.week).complete) ?? null;
    if (!current) return null;
    const sections = summaryMap.get(current.week)?.sections ?? [];
    const nextSection =
      sections.find((sec) => !progress.topics[`${current.week}:${sec.key}`]?.completed) ?? sections[0];
    return { week: current.week, month: current.month, nextSection };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [studyPlan, summaryMap, progress.topics, progress.weeks]);

  // Consecutive days (ending today or yesterday) with typing practice marked complete.
  const streak = useMemo(() => {
    const days = new Set(progress.typingLogs.filter((l) => l.completed).map((l) => l.date));
    const d = new Date();
    if (!days.has(d.toISOString().slice(0, 10))) d.setDate(d.getDate() - 1);
    let n = 0;
    while (days.has(d.toISOString().slice(0, 10))) {
      n += 1;
      d.setDate(d.getDate() - 1);
    }
    return n;
  }, [progress.typingLogs]);

  const testCount =
    progress.modelTestAttempts.length +
    (progress.bankTestAttempts?.length ?? 0) +
    (progress.customTestAttempts?.length ?? 0);

  const toggleTopic = async (topicKey: string) => {
    const current = Boolean(progress.topics[topicKey]?.completed);
    const nextCompleted = !current;

    try {
      await dispatchProgress({
        action: "setTopicStatus",
        topicKey,
        completed: nextCompleted,
        autoMarked: false,
        manuallyUnmarked: !nextCompleted,
      });
    } catch {
      showToast("প্রগ্রেস সেভ করতে সমস্যা হয়েছে।");
    }
  };

  const toggleWeek = async (weekNumber: number) => {
    const current = Boolean(progress.weeks[String(weekNumber)]?.completed);
    const nextCompleted = !current;

    try {
      await dispatchProgress({
        action: "setWeekStatus",
        week: weekNumber,
        completed: nextCompleted,
      });
    } catch {
      showToast("সপ্তাহের স্ট্যাটাস সেভ করা যায়নি।");
    }
  };

  const handleSaveTyping = async (completedOverride?: boolean) => {
    const completed = completedOverride ?? !(todayTyping?.completed ?? false);
    const entry = {
      date: todayKey,
      completed,
      banglaWpm: bnWpm ? Number(bnWpm) : undefined,
      englishWpm: enWpm ? Number(enWpm) : undefined,
    };

    try {
      await dispatchProgress({ action: "logTyping", entry });
      showToast("আজকের টাইপিং অনুশীলন সেভ হয়েছে!");
    } catch {
      showToast("টাইপিং লগ সেভ করা যায়নি।");
    }
  };

  return (
    <div className="space-y-8">
      {/* Book Syllabus Header */}
      <section
        className="rounded-lg border p-5 sm:p-7 space-y-5"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="space-y-2 border-b pb-4" style={{ borderColor: "var(--border-subtle)" }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="text-xs sm:text-sm font-semibold" style={{ color: "var(--accent-text)" }}>
              বাংলাদেশ সরকারি চাকরি প্রস্তুতি • ৬ মাস / ২৪ সপ্তাহ
            </div>
            <Link
              href="/analysis"
              title="বিষয়ভিত্তিক টপিক অ্যানালাইসিস ও প্রায়োরিটি চেকলিস্ট"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md border text-xs font-semibold transition-colors hover:opacity-90"
              style={{
                backgroundColor: "var(--accent-soft)",
                borderColor: "var(--accent)",
                color: "var(--accent-text)",
              }}
            >
              <BarChart3 className="w-3.5 h-3.5" />
              <span>Analysis</span>
            </Link>
          </div>
          <h1 className="text-xl sm:text-3xl font-bold">
            সাপ্তাহিক স্টাডি সূচিপত্র ও কোচিং লেকচার শিট
          </h1>
          <p className="text-sm sm:text-base" style={{ color: "var(--text-secondary)" }}>
            প্রতিটি সপ্তাহে বইয়ের মতো গোছানো নোট, বিগত চাকরির ৪০টি MCQ এবং ২০ নম্বরের মডেল টেস্ট রয়েছে।
            পড়া শেষ হলে টপিক অটো-মার্ক হবে এবং চাইলে যেকোনো সময় আনমার্ক বা প্রশ্ন এডিট করা যাবে।
          </p>
        </div>

        {/* Clean 4-column editorial summary strip */}
        <div
          className="grid grid-cols-2 lg:grid-cols-4 border rounded-md overflow-hidden [&>div]:border-b [&>div]:border-r [&>div:nth-child(2n)]:border-r-0 lg:[&>div:nth-child(2n)]:border-r lg:[&>div:last-child]:border-r-0 lg:[&>div]:border-b-0 [&>div:nth-last-child(-n+2)]:border-b-0"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface-alt)",
          }}
        >
          <div className="p-3 sm:p-3.5 min-w-0" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
              সামগ্রিক অগ্রগতি
            </div>
            <div className="text-lg sm:text-xl font-bold mt-0.5 break-words" style={{ color: "var(--accent-text)" }}>
              {toBanglaDigits(stats.overallPct)}% ({toBanglaDigits(stats.completedTopics)}/
              {toBanglaDigits(stats.totalTopics)} টপিক)
            </div>
          </div>

          <div className="p-3 sm:p-3.5 min-w-0" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
              সম্পন্ন সপ্তাহ
            </div>
            <div className="text-lg sm:text-xl font-bold mt-0.5 break-words">
              {toBanglaDigits(stats.completedWeeks)} / {toBanglaDigits(stats.totalWeeks)} সপ্তাহ
            </div>
          </div>

          <div className="p-3 sm:p-3.5 min-w-0" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
              মোট সংরক্ষিত MCQ
            </div>
            <div className="text-lg sm:text-xl font-bold mt-0.5 flex flex-wrap items-baseline justify-between gap-x-2">
              <span>{toBanglaDigits(stats.totalMcqs)}টি</span>
              <Link
                href="/questions"
                className="shrink-0 whitespace-nowrap text-xs font-semibold hover:underline"
                style={{ color: "var(--accent-text)" }}
              >
                ফিল্টার করুন →
              </Link>
            </div>
          </div>

          <div className="p-3 sm:p-3.5 min-w-0" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
              সর্বশেষ মডেল টেস্ট
            </div>
            <div className="text-lg sm:text-xl font-bold mt-0.5 break-words">
              {stats.latestAttempt
                ? `${toBanglaDigits(stats.latestAttempt.score)}/${toBanglaDigits(
                    stats.latestAttempt.total
                  )} (সপ্তাহ ${toBanglaDigits(stats.latestAttempt.week)})`
                : "এখনো পরীক্ষা হয়নি"}
            </div>
          </div>
        </div>

        {/* Crisp progress rule */}
        <div
          className="h-2 w-full rounded-sm overflow-hidden"
          style={{ backgroundColor: "var(--bg-surface-alt)" }}
        >
          <div
            className="h-full transition-all duration-500"
            style={{
              width: `${stats.overallPct}%`,
              backgroundColor: "var(--accent)",
            }}
          />
        </div>
      </section>

      {/* Continue where you left off */}
      {focus && (
        <section
          className="rounded-lg border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
          style={{ backgroundColor: "var(--accent-soft)", borderColor: "var(--accent)" }}
        >
          <div className="min-w-0">
            <div className="text-xs font-semibold" style={{ color: "var(--accent-text)" }}>
              আজকের ফোকাস • মাস {toBanglaDigits(focus.month)}
            </div>
            <div className="font-bold text-base sm:text-lg mt-0.5">
              সপ্তাহ {toBanglaDigits(focus.week)}
              {focus.nextSection ? ` — ${focus.nextSection.title}` : ""}
            </div>
            {focus.nextSection && (
              <p className="text-sm mt-0.5 break-words" style={{ color: "var(--text-secondary)" }}>
                {focus.nextSection.topic}
              </p>
            )}
          </div>
          <Link
            href={`/week/${focus.week}`}
            className="inline-flex shrink-0 items-center justify-center gap-1.5 px-4 py-2.5 rounded-md text-sm font-semibold text-white"
            style={{ backgroundColor: "var(--accent)" }}
          >
            <Play className="w-4 h-4" />
            <span>{weekDone(focus.week).done > 0 ? "চালিয়ে যান" : "শুরু করুন"}</span>
          </Link>
        </section>
      )}

      {/* Quick actions */}
      <section className="grid grid-cols-2 lg:grid-cols-3 gap-3">
        {[
          { href: "/prepare", icon: Target, label: "পরীক্ষাভিত্তিক প্রস্তুতি", hint: "BCS, প্রাইমারি, ব্যাংকসহ সব" },
          { href: "/questions?bookmarked=1", icon: Bookmark, label: "বুকমার্ক", hint: `${toBanglaDigits(progress.bookmarks.length)}টি প্রশ্ন সংরক্ষিত` },
          { href: "/results", icon: History, label: "পরীক্ষার ফলাফল", hint: testCount > 0 ? "ইতিহাস, ভুল প্রশ্ন ও গড় স্কোর" : "পরীক্ষা দিলে এখানে জমা হবে" },
          { href: "/exam", icon: ClipboardCheck, label: "মডেল টেস্ট", hint: `${toBanglaDigits(testCount)}টি পরীক্ষা দিয়েছেন` },
          { href: "/questions", icon: Filter, label: "প্রশ্নব্যাংক", hint: "ফিল্টার ও সার্চ" },
          {
            href: "/syllabus",
            icon: ListChecks,
            label: "বিসিএস সিলেবাস ট্র্যাকার",
            hint: `${toBanglaDigits(countBcsSyllabusDone(progress.bankChecklist))}/${toBanglaDigits(BCS_SYLLABUS_TOPIC_IDS.length)} টপিক সম্পন্ন`,
          },
        ].map((a) => (
          <Link
            key={a.href}
            href={a.href}
            className="group rounded-lg border p-3.5 flex items-start gap-3 transition-colors hover:border-[var(--accent)]"
            style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
          >
            <a.icon className="w-5 h-5 shrink-0 mt-0.5" style={{ color: "var(--accent-text)" }} />
            <div className="min-w-0">
              <div className="font-semibold text-sm leading-snug">{a.label}</div>
              <div className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                {a.hint}
              </div>
            </div>
          </Link>
        ))}
      </section>

      {/* Daily Mandatory Habit Strip */}
      <section
        className="rounded-lg border p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div>
          <h2 className="font-bold text-sm sm:text-base">
            দৈনিক বাধ্যতামূলক টাইপিং অনুশীলন ({toBanglaDigits(studyPlan.daily_mandatory_habit.typing_practice_minutes)} মিনিট)
            {streak > 0 && (
              <span
                className="ml-2 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold align-middle"
                style={{ backgroundColor: "var(--accent-soft)", color: "var(--accent-text)" }}
              >
                <Flame className="w-3.5 h-3.5" /> {toBanglaDigits(streak)} দিনের ধারা
              </span>
            )}
          </h2>
          <p className="text-xs sm:text-sm" style={{ color: "var(--text-secondary)" }}>
            টার্গেট: বাংলা বিজয় {studyPlan.daily_mandatory_habit.typing_target.bangla_bijoy_wpm} WPM •
            ইংরেজি {studyPlan.daily_mandatory_habit.typing_target.english_wpm} WPM • সাপ্তাহিক রিভিশন ও পরীক্ষা: প্রতি শুক্রবার
          </p>
        </div>

        <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2.5">
          <input
            type="number"
            placeholder="বাংলা WPM"
            value={bnWpm}
            onChange={(e) => setBnWpm(e.target.value)}
            className="w-full sm:w-28 min-w-0 rounded-md border px-3 py-1.5 text-sm"
            style={{
              backgroundColor: "var(--bg-surface-alt)",
              borderColor: "var(--border-subtle)",
            }}
          />
          <input
            type="number"
            placeholder="English WPM"
            value={enWpm}
            onChange={(e) => setEnWpm(e.target.value)}
            className="w-full sm:w-32 min-w-0 rounded-md border px-3 py-1.5 text-sm"
            style={{
              backgroundColor: "var(--bg-surface-alt)",
              borderColor: "var(--border-subtle)",
            }}
          />
          <button
            type="button"
            onClick={() => handleSaveTyping(true)}
            className="col-span-2 sm:col-span-1 inline-flex items-center justify-center gap-1.5 px-3.5 py-2 sm:py-1.5 rounded-md text-sm font-semibold cursor-pointer border"
            style={
              todayTyping?.completed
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
            <CheckCircle2 className="w-4 h-4" />
            <span>{todayTyping?.completed ? "আজ সম্পন্ন হয়েছে" : "আজ সম্পন্ন মার্ক করুন"}</span>
          </button>
        </div>
      </section>

      {/* 6 Months / 24 Weeks Syllabus */}
      <div className="space-y-9">
        {studyPlan.study_plan.map((monthBlock) => (
          <details
            key={monthBlock.month}
            open={!monthBlock.weeks.every((w) => weekDone(w.week).complete)}
            className="group space-y-4"
          >
            <summary
              className="flex items-center justify-between gap-3 cursor-pointer list-none pb-2 border-b-2"
              style={{ borderColor: "var(--border-strong)" }}
            >
              <h2 className="text-lg sm:text-xl font-bold" style={{ color: "var(--accent-text)" }}>
                মাস {toBanglaDigits(monthBlock.month)} — {monthBlock.theme}
              </h2>
              <span className="flex shrink-0 items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}>
                {toBanglaDigits(monthBlock.weeks.filter((w) => weekDone(w.week).complete).length)}/
                {toBanglaDigits(monthBlock.weeks.length)} সপ্তাহ সম্পন্ন
                <ChevronDown className="w-4 h-4 transition-transform group-open:rotate-180" />
              </span>
            </summary>

            <div
              className={
                settings.dashboardLayout === "list"
                  ? "grid grid-cols-1 gap-4"
                  : "grid grid-cols-1 md:grid-cols-2 gap-4"
              }
            >
              {monthBlock.weeks.map((weekItem) => {
                const summary = summaryMap.get(weekItem.week);
                const sections = summary?.sections ?? [];
                const doneTopics = sections.filter(
                  (s) => progress.topics[`${weekItem.week}:${s.key}`]?.completed
                ).length;
                const manualWeekDone = Boolean(progress.weeks[String(weekItem.week)]?.completed);
                const isWeekComplete =
                  manualWeekDone || (sections.length > 0 && doneTopics === sections.length);
                const totalQuestions = (summary?.mcqCount ?? 0) + (summary?.modelTestCount ?? 0);

                return (
                  <div
                    key={weekItem.week}
                    className="rounded-lg border p-3.5 sm:p-5 flex flex-col justify-between gap-4 min-w-0"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: isWeekComplete
                        ? "var(--answer-border)"
                        : focus?.week === weekItem.week
                          ? "var(--accent)"
                          : "var(--border-subtle)",
                    }}
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2 pb-2 border-b" style={{ borderColor: "var(--border-subtle)" }}>
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 min-w-0">
                          <span
                            className="font-bold text-base"
                            style={{ color: isWeekComplete ? "var(--answer-text)" : "var(--accent-text)" }}
                          >
                            সপ্তাহ {toBanglaDigits(weekItem.week)}
                          </span>
                          <span
                            className="px-2 py-0.5 rounded-md border text-xs font-medium"
                            style={{
                              backgroundColor: "var(--bg-surface-alt)",
                              borderColor: "var(--border-subtle)",
                              color:
                                summary?.status === "complete"
                                  ? "var(--accent-text)"
                                  : "var(--text-muted)",
                            }}
                          >
                            {summary?.status === "complete"
                              ? `পূর্ণাঙ্গ শিট (${toBanglaDigits(totalQuestions)} প্রশ্ন)`
                              : "খসড়া রূপরেখা"}
                          </span>
                        </div>

                        <button
                          type="button"
                          onClick={() => toggleWeek(weekItem.week)}
                          title="সপ্তাহটি Complete / Unmark করুন"
                          className="inline-flex shrink-0 items-center gap-1 whitespace-nowrap text-xs font-semibold px-2.5 py-1.5 rounded-md border cursor-pointer"
                          style={
                            isWeekComplete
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
                          {isWeekComplete ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <Circle className="w-3.5 h-3.5" />
                          )}
                          <span>{isWeekComplete ? "সম্পন্ন" : "মার্ক"}</span>
                        </button>
                      </div>

                      {/* Topic list */}
                      <div className="space-y-2">
                        {sections.map((sec) => {
                          const tKey = `${weekItem.week}:${sec.key}`;
                          const done = Boolean(progress.topics[tKey]?.completed);
                          return (
                            <div
                              key={sec.key}
                              className="flex items-start gap-2 sm:gap-2.5 text-sm sm:text-base rounded-md px-2 sm:px-2.5 py-1.5 min-w-0"
                              style={{
                                backgroundColor: done ? "var(--answer-bg)" : "var(--bg-surface-alt)",
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => toggleTopic(tKey)}
                                className="mt-0.5 shrink-0 cursor-pointer p-1 -m-1"
                                title={done ? "Unmark করুন" : "Mark as complete"}
                                style={{
                                  color: done ? "var(--answer-text)" : "var(--text-muted)",
                                }}
                              >
                                {done ? (
                                  <CheckCircle2 className="w-4 h-4" />
                                ) : (
                                  <Circle className="w-4 h-4" />
                                )}
                              </button>
                              <div className="flex-1 min-w-0 break-words leading-relaxed">
                                <span className="font-semibold">{sec.title}: </span>
                                <span
                                  className={done ? "line-through opacity-75" : ""}
                                  style={{ color: "var(--text-secondary)" }}
                                >
                                  {sec.topic}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div
                      className="pt-3 border-t flex flex-wrap items-center justify-between gap-x-2 gap-y-2"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      <div className="min-w-[8rem] flex-1 space-y-1">
                        <span className="text-xs sm:text-sm" style={{ color: "var(--text-muted)" }}>
                          অগ্রগতি: {toBanglaDigits(doneTopics)} / {toBanglaDigits(sections.length)} টপিক
                        </span>
                        <div className="h-1.5 rounded-sm overflow-hidden" style={{ backgroundColor: "var(--bg-surface-alt)" }}>
                          <div
                            className="h-full transition-all duration-500"
                            style={{
                              width: `${sections.length ? Math.round((doneTopics / sections.length) * 100) : 0}%`,
                              backgroundColor: isWeekComplete ? "var(--answer-text)" : "var(--accent)",
                            }}
                          />
                        </div>
                      </div>
                      <Link
                        href={`/week/${weekItem.week}`}
                        className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap px-3.5 py-2 rounded-md text-sm font-semibold text-white"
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
          </details>
        ))}
      </div>
    </div>
  );
}

export function DashboardClient({
  studyPlan,
  weekSummaries,
  initialProgress,
}: {
  studyPlan: StudyPlan;
  weekSummaries: WeekSummary[];
  initialProgress: ProgressData;
}) {
  return (
    <>
      <DashboardContent
        studyPlan={studyPlan}
        weekSummaries={weekSummaries}
        initialProgress={initialProgress}
      />
    </>
  );
}
