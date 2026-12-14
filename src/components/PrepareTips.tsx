"use client";

import React, { useMemo } from "react";
import { Lightbulb, Repeat, TrendingUp } from "lucide-react";
import { getSubjectLabel, toBanglaDigits } from "@/lib/format";
import {
  SUBJECT_TIPS,
  TOPIC_TIPS,
  computeInsights,
  expectedMarks,
  type SubjectStat,
} from "@/lib/prepare-tips";
import type { Exam, ExamSet, MCQQuestion } from "@/lib/types";

const card = { backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" } as const;
const field = { backgroundColor: "var(--bg-surface-alt)", borderColor: "var(--border-subtle)" } as const;

const bn = (n: number, digits = 0) => toBanglaDigits(n.toFixed(digits));

function marks(n: number): string {
  return toBanglaDigits(Number(n.toFixed(2)).toString());
}

/** Tips and tricks at the top of an exam's preparation page, computed from its past papers. */
export function PrepareTips({
  exam,
  sets,
  questions,
  loading,
}: {
  exam: Exam;
  sets: ExamSet[];
  questions: MCQQuestion[];
  loading: boolean;
}) {
  const insights = useMemo(() => computeInsights(questions, sets), [questions, sets]);
  if (questions.length === 0) return null;

  const { subjects, repeatedQuestions, repeatedShare, repeatedTopics, trend, recentYears } = insights;
  const p = exam.negativeMark;

  return (
    <section className="rounded-lg border p-4 sm:p-5 space-y-5" style={card}>
      <div>
        <h2 className="font-bold flex items-center gap-2">
          <Lightbulb className="w-4 h-4" style={{ color: "var(--accent-text)" }} />
          <span>টিপস ও ট্রিকস: কোন টপিক থেকে কীভাবে প্রশ্ন আসে</span>
        </h2>
        <p className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
          সংখ্যাগুলো {exam.name}-এর {toBanglaDigits(insights.papers)}টি বিগত পরীক্ষার {toBanglaDigits(insights.total)}টি
          প্রশ্ন থেকে হিসাব করা{loading ? " (প্রশ্ন লোড হচ্ছে, সংখ্যা বদলাতে পারে)" : ""}। এটি আমাদের প্রশ্নব্যাংকের বিশ্লেষণ,
          সরকারি সিলেবাস নয়।
        </p>
      </div>

      <div className="grid gap-2 sm:grid-cols-2 text-sm">
        <div className="rounded-lg border p-3" style={field}>
          <div className="text-xs" style={{ color: "var(--text-muted)" }}>
            গড়ে প্রতি পরীক্ষায়
          </div>
          <div className="font-bold">{toBanglaDigits(insights.avgPerPaper)}টি প্রশ্ন (আমাদের সংগ্রহে)</div>
        </div>
        <div className="rounded-lg border p-3" style={field}>
          <div className="text-xs" style={{ color: "var(--text-muted)" }}>
            ভুল উত্তরে কাটা
          </div>
          <div className="font-bold">{p > 0 ? `${marks(p)} নম্বর` : "নেগেটিভ মার্ক নেই"}</div>
        </div>
      </div>

      <div className="space-y-3">
        <h3 className="text-sm font-semibold">কোন বিষয় থেকে কত প্রশ্ন, কোন টপিক আগে পড়বেন</h3>
        {subjects
          .filter((s) => s.count >= 5)
          .map((s) => (
          <SubjectBlock key={s.subject} stat={s} />
        ))}
      </div>

      {(repeatedQuestions > 0 || trend.length > 0) && (
        <div className="grid gap-3 sm:grid-cols-2">
          {repeatedQuestions > 0 && (
            <div className="rounded-lg border p-3 space-y-1" style={field}>
              <h3 className="text-sm font-semibold flex items-center gap-1.5">
                <Repeat className="w-4 h-4" /> বারবার আসা প্রশ্ন
              </h3>
              <p className="text-sm">
                {toBanglaDigits(repeatedQuestions)}টি প্রশ্ন একাধিক পরীক্ষায় হুবহু এসেছে (মোট প্রশ্নের প্রায়{" "}
                {bn(repeatedShare)}%)।
                {repeatedTopics.length > 0 &&
                  ` সবচেয়ে বেশি পুনরাবৃত্তি: ${repeatedTopics.map((t) => `${t.topic} (${toBanglaDigits(t.count)}টি)`).join(", ")}।`}
              </p>
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                টিপস: বিগত বছরের প্রশ্ন আগে সমাধান করুন। একই প্রশ্ন আবার সামনে এলে উত্তর মনে থাকবে।
              </p>
            </div>
          )}
          {trend.length > 0 && (
            <div className="rounded-lg border p-3 space-y-1" style={field}>
              <h3 className="text-sm font-semibold flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4" /> সাম্প্রতিক প্রবণতা
              </h3>
              <p className="text-sm">
                সাম্প্রতিক {toBanglaDigits(recentYears.length)} বছরে ({toBanglaDigits(Math.min(...recentYears))}–
                {toBanglaDigits(Math.max(...recentYears))}) এই টপিকের অংশ বেড়েছে:{" "}
                {trend
                  .map((t) => `${t.topic} (${bn(t.overallShare)}% থেকে ${bn(t.recentShare)}%)`)
                  .join(", ")}
                ।
              </p>
            </div>
          )}
        </div>
      )}

      {p > 0 && (
        <div className="rounded-lg border p-3 space-y-1" style={field}>
          <h3 className="text-sm font-semibold">নেগেটিভ মার্কিং ট্রিক ({marks(p)} কাটা)</h3>
          <p className="text-sm">
            একটি প্রশ্নে অনুমান করলে গড়ে পাওয়া নম্বর: ৪টি অপশন থেকে {marks(expectedMarks(4, p))}, ৩টি বাকি থাকলে{" "}
            {marks(expectedMarks(3, p))}, ২টি বাকি থাকলে {marks(expectedMarks(2, p))}।
          </p>
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            {expectedMarks(3, p) > 1e-9
              ? "অন্তত একটি অপশন বাদ দিতে পারলে উত্তর দেওয়া লাভজনক।"
              : expectedMarks(2, p) > 1e-9
              ? "অন্তত দুটি অপশন বাদ দিতে না পারলে অনুমান না করাই ভালো।"
              : "অনুমান করে উত্তর দিলে নম্বর কমতে পারে, নিশ্চিত না হলে ফাঁকা রাখুন।"}{" "}
            কঠিন প্রশ্নে বেশি সময় না দিয়ে পরে ফিরে আসুন।
          </p>
        </div>
      )}
    </section>
  );
}

function SubjectBlock({ stat }: { stat: SubjectStat }) {
  const top = stat.topics.slice(0, 4);
  return (
    <details className="rounded-lg border" style={field}>
      <summary className="cursor-pointer list-none p-3 flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="font-semibold text-sm">{getSubjectLabel(stat.subject as MCQQuestion["subject"])}</div>
          <div className="text-xs" style={{ color: "var(--text-muted)" }}>
            প্রতি ১০০ প্রশ্নে প্রায় {bn(stat.share)}টি • মোট {toBanglaDigits(stat.count)}টি প্রশ্ন
          </div>
          <div className="mt-1.5 h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: "var(--border-subtle)" }}>
            <div
              className="h-full rounded-full"
              style={{ width: `${Math.max(2, Math.round(stat.share))}%`, backgroundColor: "var(--accent)" }}
            />
          </div>
        </div>
        <span className="text-xs shrink-0" style={{ color: "var(--accent-text)" }}>
          কীভাবে পড়বেন
        </span>
      </summary>
      <div className="px-3 pb-3 space-y-2">
        <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
          {SUBJECT_TIPS[stat.subject] ?? ""}
        </p>
        <ul className="space-y-2">
          {top.map((t) => (
            <li key={t.topic} className="text-sm">
              <div className="font-medium">
                {t.topic}{" "}
                <span className="text-xs font-normal" style={{ color: "var(--text-muted)" }}>
                  — {toBanglaDigits(t.count)}টি প্রশ্ন, এই বিষয়ের {bn(t.share)}%
                </span>
              </div>
              {TOPIC_TIPS[t.topic] && (
                <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                  {TOPIC_TIPS[t.topic]}
                </p>
              )}
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
