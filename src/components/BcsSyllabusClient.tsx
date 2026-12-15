"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, ChevronDown, ChevronUp, Circle, ListChecks } from "lucide-react";
import { useAppShell } from "./AppShell";
import { useAuth } from "./AuthProvider";
import { useProgress } from "./ProgressProvider";
import { toBanglaDigits } from "@/lib/format";
import {
  BCS_SYLLABUS,
  BCS_SYLLABUS_SOURCE_NOTE,
  BCS_SYLLABUS_TOPIC_IDS,
} from "@/lib/bcs-syllabus";

export function BcsSyllabusClient() {
  const { progress, dispatchProgress } = useProgress();
  const { user } = useAuth();
  const { showToast } = useAppShell();
  const [expanded, setExpanded] = useState<string | null>(null);

  const checklist = progress.bankChecklist ?? {};
  const total = BCS_SYLLABUS_TOPIC_IDS.length;
  const done = useMemo(
    () => BCS_SYLLABUS_TOPIC_IDS.filter((id) => checklist[id]).length,
    [checklist]
  );
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  const totalMarks = BCS_SYLLABUS.reduce((sum, s) => sum + s.marks, 0);

  const toggleTopic = async (id: string) => {
    try {
      await dispatchProgress({
        action: "toggleBankChecklist",
        itemId: id,
        completed: !checklist[id],
      });
    } catch {
      showToast("সিলেবাস চেকলিস্ট সেভ করা যায়নি।");
    }
  };

  return (
    <div className="space-y-6">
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
          {user
            ? "টিক স্বয়ংক্রিয়ভাবে Firebase ক্লাউডে সংরক্ষণ হয়"
            : "টিক লোকাল স্টোরেজে সংরক্ষণ হয় (লগইন করলে ক্লাউডে থাকবে)"}
        </span>
      </div>

      <section
        className="rounded-lg border p-5 sm:p-7 space-y-4"
        style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
      >
        <div className="space-y-2">
          <div
            className="inline-flex items-center gap-1.5 text-sm font-semibold"
            style={{ color: "var(--accent-text)" }}
          >
            <ListChecks className="w-4 h-4" />
            <span>সিলেবাস ট্র্যাকার</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold">বিসিএস প্রিলিমিনারি সিলেবাস</h1>
          <p className="text-base" style={{ color: "var(--text-secondary)" }}>
            {toBanglaDigits(totalMarks)} নম্বর • {toBanglaDigits(BCS_SYLLABUS.length)}টি বিষয় •{" "}
            {toBanglaDigits(total)}টি টপিক
          </p>
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-sm font-semibold">
            <span>মোট অগ্রগতি</span>
            <span style={{ color: "var(--accent-text)" }}>
              {toBanglaDigits(done)}/{toBanglaDigits(total)} টপিক ({toBanglaDigits(pct)}%)
            </span>
          </div>
          <div
            className="h-2 rounded-full overflow-hidden"
            style={{ backgroundColor: "var(--accent-soft)" }}
            role="progressbar"
            aria-valuenow={pct}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${pct}%`, backgroundColor: "var(--accent)" }}
            />
          </div>
        </div>

        <p className="text-xs" style={{ color: "var(--text-muted)" }}>
          {BCS_SYLLABUS_SOURCE_NOTE}
        </p>
      </section>

      <section className="space-y-3">
        {BCS_SYLLABUS.map((subject) => {
          const isOpen = expanded === subject.key;
          const subjectDone = subject.topics.filter((t) => checklist[t.id]).length;
          const subjectPct = Math.round((subjectDone / subject.topics.length) * 100);
          return (
            <div
              key={subject.key}
              className="rounded-lg border overflow-hidden"
              style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
            >
              <button
                type="button"
                onClick={() => setExpanded(isOpen ? null : subject.key)}
                aria-expanded={isOpen}
                className="w-full flex items-center gap-3 p-4 text-left cursor-pointer"
              >
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="font-bold text-base">{subject.title}</div>
                  <div className="text-xs sm:text-sm" style={{ color: "var(--text-secondary)" }}>
                    {toBanglaDigits(subject.marks)} নম্বর • {toBanglaDigits(subjectDone)}/
                    {toBanglaDigits(subject.topics.length)} টপিক
                  </div>
                  <div
                    className="h-1.5 rounded-full overflow-hidden"
                    style={{ backgroundColor: "var(--accent-soft)" }}
                  >
                    <div
                      className="h-full rounded-full transition-all"
                      style={{ width: `${subjectPct}%`, backgroundColor: "var(--accent)" }}
                    />
                  </div>
                </div>
                {isOpen ? (
                  <ChevronUp className="w-5 h-5 shrink-0" style={{ color: "var(--text-secondary)" }} />
                ) : (
                  <ChevronDown className="w-5 h-5 shrink-0" style={{ color: "var(--text-secondary)" }} />
                )}
              </button>

              {isOpen && (
                <div className="border-t" style={{ borderColor: "var(--border-subtle)" }}>
                  {subject.note && (
                    <p className="px-4 pt-3 text-xs" style={{ color: "var(--text-muted)" }}>
                      {subject.note}
                    </p>
                  )}
                  <ul className="p-2 sm:p-3 space-y-1.5">
                    {subject.topics.map((topic) => {
                      const checked = Boolean(checklist[topic.id]);
                      const sub = [
                        topic.marks !== undefined ? `${toBanglaDigits(topic.marks)} নম্বর` : null,
                        topic.detail ?? null,
                      ]
                        .filter(Boolean)
                        .join(" • ");
                      return (
                        <li key={topic.id}>
                          <button
                            type="button"
                            onClick={() => toggleTopic(topic.id)}
                            aria-pressed={checked}
                            className="w-full text-left rounded-md border p-3 flex items-start gap-3 cursor-pointer transition-colors"
                            style={{
                              backgroundColor: checked ? "var(--answer-bg)" : "var(--bg-surface-alt)",
                              borderColor: checked ? "var(--answer-border)" : "var(--border-subtle)",
                            }}
                          >
                            <span
                              className="mt-0.5 shrink-0"
                              style={{ color: checked ? "var(--answer-text)" : "var(--text-muted)" }}
                            >
                              {checked ? <CheckCircle2 className="w-5 h-5" /> : <Circle className="w-5 h-5" />}
                            </span>
                            <span className="space-y-0.5 min-w-0">
                              <span
                                className={`block font-semibold text-sm sm:text-base ${
                                  checked ? "line-through opacity-80" : ""
                                }`}
                              >
                                {topic.title}
                              </span>
                              {sub && (
                                <span
                                  className="block text-xs sm:text-sm"
                                  style={{ color: "var(--text-secondary)" }}
                                >
                                  {sub}
                                </span>
                              )}
                            </span>
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
          );
        })}
      </section>
    </div>
  );
}
