"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, BarChart3, CheckCircle2, Circle } from "lucide-react";
import { AppShell, useAppShell } from "./AppShell";
import { toBanglaDigits } from "@/lib/format";
import type { ProgressData, StudyPlan, WeekSummary } from "@/lib/types";

function DashboardContent({
  studyPlan,
  weekSummaries,
  initialProgress,
}: {
  studyPlan: StudyPlan;
  weekSummaries: WeekSummary[];
  initialProgress: ProgressData;
}) {
  const [progress, setProgress] = useState<ProgressData>(initialProgress);
  const { settings, showToast } = useAppShell();

  const todayKey = new Date().toISOString().slice(0, 10);
  const todayTyping = progress.typingLogs.find((l) => l.date === todayKey);
  const [bnWpm, setBnWpm] = useState<string>(todayTyping?.banglaWpm ? String(todayTyping.banglaWpm) : "");
  const [enWpm, setEnWpm] = useState<string>(todayTyping?.englishWpm ? String(todayTyping.englishWpm) : "");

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

  const toggleTopic = async (topicKey: string) => {
    const current = Boolean(progress.topics[topicKey]?.completed);
    const nextCompleted = !current;
    const nextEntry = {
      completed: nextCompleted,
      completedAt: nextCompleted ? new Date().toISOString() : undefined,
      autoMarked: false,
      manuallyUnmarked: !nextCompleted,
    };

    setProgress((prev) => ({
      ...prev,
      topics: { ...prev.topics, [topicKey]: nextEntry },
    }));

    try {
      const res = await fetch("/api/progress", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "setTopicStatus",
          topicKey,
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
      showToast("প্রগ্রেস সেভ করতে সমস্যা হয়েছে।");
    }
  };

  const toggleWeek = async (weekNumber: number) => {
    const current = Boolean(progress.weeks[String(weekNumber)]?.completed);
    const nextCompleted = !current;

    setProgress((prev) => ({
      ...prev,
      weeks: {
        ...prev.weeks,
        [String(weekNumber)]: {
          completed: nextCompleted,
          completedAt: nextCompleted ? new Date().toISOString() : undefined,
        },
      },
    }));

    try {
      const res = await fetch("/api/progress", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "setWeekStatus",
          week: weekNumber,
          completed: nextCompleted,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { progress: ProgressData };
        setProgress(data.progress);
      }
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

    setProgress((prev) => {
      const others = prev.typingLogs.filter((l) => l.date !== todayKey);
      return { ...prev, typingLogs: [entry, ...others] };
    });

    try {
      const res = await fetch("/api/progress", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logTyping", entry }),
      });
      if (res.ok) {
        const data = (await res.json()) as { progress: ProgressData };
        setProgress(data.progress);
        showToast("আজকের টাইপিং অনুশীলন সেভ হয়েছে!");
      }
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
            <div className="text-sm font-semibold" style={{ color: "var(--accent-text)" }}>
              বাংলাদেশ সরকারি চাকরি প্রস্তুতি (১১–২০তম গ্রেড) • ৬ মাস / ২৪ সপ্তাহ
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
          <h1 className="text-2xl sm:text-3xl font-bold">
            সাপ্তাহিক স্টাডি সূচিপত্র ও কোচিং লেকচার শিট
          </h1>
          <p className="text-base" style={{ color: "var(--text-secondary)" }}>
            প্রতিটি সপ্তাহে বইয়ের মতো গোছানো নোট, বিগত চাকরির ৪০টি MCQ এবং ২০ নম্বরের মডেল টেস্ট রয়েছে।
            পড়া শেষ হলে টপিক অটো-মার্ক হবে এবং চাইলে যেকোনো সময় আনমার্ক বা প্রশ্ন এডিট করা যাবে।
          </p>
        </div>

        {/* Clean 4-column editorial summary strip */}
        <div
          className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x border rounded-md"
          style={{
            borderColor: "var(--border-subtle)",
            backgroundColor: "var(--bg-surface-alt)",
          }}
        >
          <div className="p-3.5">
            <div className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
              সামগ্রিক অগ্রগতি
            </div>
            <div className="text-xl font-bold mt-0.5" style={{ color: "var(--accent-text)" }}>
              {toBanglaDigits(stats.overallPct)}% ({toBanglaDigits(stats.completedTopics)}/
              {toBanglaDigits(stats.totalTopics)} টপিক)
            </div>
          </div>

          <div className="p-3.5" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
              সম্পন্ন সপ্তাহ
            </div>
            <div className="text-xl font-bold mt-0.5">
              {toBanglaDigits(stats.completedWeeks)} / {toBanglaDigits(stats.totalWeeks)} সপ্তাহ
            </div>
          </div>

          <div className="p-3.5" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
              মোট সংরক্ষিত MCQ
            </div>
            <div className="text-xl font-bold mt-0.5 flex items-baseline justify-between gap-2">
              <span>{toBanglaDigits(stats.totalMcqs)}টি</span>
              <Link
                href="/questions"
                className="text-xs font-semibold hover:underline"
                style={{ color: "var(--accent-text)" }}
              >
                ফিল্টার করুন →
              </Link>
            </div>
          </div>

          <div className="p-3.5" style={{ borderColor: "var(--border-subtle)" }}>
            <div className="text-xs font-medium" style={{ color: "var(--text-muted)" }}>
              সর্বশেষ মডেল টেস্ট
            </div>
            <div className="text-xl font-bold mt-0.5">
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

      {/* Daily Mandatory Habit Strip */}
      <section
        className="rounded-lg border p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div>
          <h2 className="font-bold text-base">
            দৈনিক বাধ্যতামূলক টাইপিং অনুশীলন ({toBanglaDigits(studyPlan.daily_mandatory_habit.typing_practice_minutes)} মিনিট)
          </h2>
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            টার্গেট: বাংলা বিজয় {studyPlan.daily_mandatory_habit.typing_target.bangla_bijoy_wpm} WPM •
            ইংরেজি {studyPlan.daily_mandatory_habit.typing_target.english_wpm} WPM • সাপ্তাহিক রিভিশন ও পরীক্ষা: প্রতি শুক্রবার
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <input
            type="number"
            placeholder="বাংলা WPM"
            value={bnWpm}
            onChange={(e) => setBnWpm(e.target.value)}
            className="w-28 rounded-md border px-3 py-1.5 text-sm"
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
            className="w-32 rounded-md border px-3 py-1.5 text-sm"
            style={{
              backgroundColor: "var(--bg-surface-alt)",
              borderColor: "var(--border-subtle)",
            }}
          />
          <button
            type="button"
            onClick={() => handleSaveTyping(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-md text-sm font-semibold cursor-pointer border"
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
          <section key={monthBlock.month} className="space-y-4">
            <h2
              className="text-xl font-bold pb-2 border-b-2"
              style={{
                borderColor: "var(--border-strong)",
                color: "var(--accent-text)",
              }}
            >
              মাস {toBanglaDigits(monthBlock.month)} — {monthBlock.theme}
            </h2>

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
                    className="rounded-lg border p-5 flex flex-col justify-between gap-4"
                    style={{
                      backgroundColor: "var(--bg-surface)",
                      borderColor: isWeekComplete
                        ? "var(--answer-border)"
                        : "var(--border-subtle)",
                    }}
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between gap-2 pb-2 border-b" style={{ borderColor: "var(--border-subtle)" }}>
                        <div className="flex flex-wrap items-center gap-2">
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
                          className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-md border cursor-pointer"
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
                              className="flex items-start gap-2.5 text-base rounded-md px-2.5 py-1.5"
                              style={{
                                backgroundColor: done ? "var(--answer-bg)" : "var(--bg-surface-alt)",
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => toggleTopic(tKey)}
                                className="mt-1 shrink-0 cursor-pointer"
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
                              <div className="flex-1 leading-relaxed">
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
                      className="pt-3 border-t flex items-center justify-between gap-2"
                      style={{ borderColor: "var(--border-subtle)" }}
                    >
                      <span className="text-sm" style={{ color: "var(--text-muted)" }}>
                        অগ্রগতি: {toBanglaDigits(doneTopics)} / {toBanglaDigits(sections.length)} টপিক
                      </span>
                      <Link
                        href={`/week/${weekItem.week}`}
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
    <AppShell initialSettings={initialProgress.settings}>
      <DashboardContent
        studyPlan={studyPlan}
        weekSummaries={weekSummaries}
        initialProgress={initialProgress}
      />
    </AppShell>
  );
}
