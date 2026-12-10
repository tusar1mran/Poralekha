"use client";

import React, { useMemo } from "react";
import { BookOpen, ClipboardList, TrendingUp } from "lucide-react";
import { LATEST_EXAM_YEAR } from "./QuestionCard";
import { toBanglaDigits } from "@/lib/format";
import type { MCQQuestion, SubjectSection } from "@/lib/types";

export function ExamTrendBox({ section }: { section: Pick<SubjectSection, "examTrend"> }) {
  if (!section.examTrend) return null;
  return (
    <div
      className="print-avoid-break rounded-md border px-4 py-3 flex gap-3 text-base"
      style={{
        backgroundColor: "var(--accent-soft)",
        borderColor: "var(--border-subtle)",
        color: "var(--text-primary)",
      }}
    >
      <TrendingUp className="w-4 h-4 shrink-0 mt-1.5" style={{ color: "var(--accent-text)" }} />
      <div>
        <span className="font-bold" style={{ color: "var(--accent-text)" }}>
          পরীক্ষার ট্রেন্ড:{" "}
        </span>
        {section.examTrend}
      </div>
    </div>
  );
}

export function RevisionList({ section }: { section: Pick<SubjectSection, "revision"> }) {
  if (!section.revision || section.revision.length === 0) return null;
  return (
    <div
      className="print-avoid-break rounded-md border-2 px-4 py-3.5 space-y-2"
      style={{ borderColor: "var(--highlight-border)", backgroundColor: "var(--highlight-bg)" }}
    >
      <div className="flex items-center gap-2 font-bold text-base" style={{ color: "var(--highlight-text)" }}>
        <ClipboardList className="w-4 h-4" />
        <span>শেষ মুহূর্তের রিভিশন ({toBanglaDigits(section.revision.length)}টি পয়েন্ট)</span>
      </div>
      <ol className="list-decimal pl-6 space-y-1 text-base" style={{ color: "var(--text-primary)" }}>
        {section.revision.map((point, i) => (
          <li key={i}>{point}</li>
        ))}
      </ol>
    </div>
  );
}

export function ReferencesList({ section }: { section: Pick<SubjectSection, "references"> }) {
  if (!section.references || section.references.length === 0) return null;
  return (
    <div className="text-sm space-y-1" style={{ color: "var(--text-muted)" }}>
      <div className="flex items-center gap-1.5 font-semibold">
        <BookOpen className="w-3.5 h-3.5" />
        <span>আরও পড়ুন</span>
      </div>
      <ul className="list-disc pl-6">
        {section.references.map((r, i) => (
          <li key={i}>{r}</li>
        ))}
      </ul>
    </div>
  );
}

export type McqSort = "book" | "latest";

export interface McqFilterState {
  subtopic: string; // "" = all
  latestOnly: boolean;
  sort: McqSort;
}

export const DEFAULT_MCQ_FILTER: McqFilterState = { subtopic: "", latestOnly: false, sort: "book" };

export function useFilteredMcqs<T extends Pick<MCQQuestion, "subtopic" | "year">>(
  mcqs: T[],
  filter: McqFilterState
): T[] {
  return useMemo(() => {
    let list = mcqs;
    if (filter.subtopic) list = list.filter((q) => (q.subtopic ?? "") === filter.subtopic);
    if (filter.latestOnly) list = list.filter((q) => q.year >= LATEST_EXAM_YEAR);
    if (filter.sort === "latest") list = [...list].sort((a, b) => b.year - a.year);
    return list;
  }, [mcqs, filter]);
}

export function McqFilterBar({
  mcqs,
  filter,
  onChange,
  shownCount,
}: {
  mcqs: Pick<MCQQuestion, "subtopic" | "year">[];
  filter: McqFilterState;
  onChange: (next: McqFilterState) => void;
  shownCount: number;
}) {
  const subtopics = useMemo(() => {
    const counts = new Map<string, number>();
    for (const q of mcqs) if (q.subtopic) counts.set(q.subtopic, (counts.get(q.subtopic) ?? 0) + 1);
    return Array.from(counts.entries());
  }, [mcqs]);
  const latestCount = mcqs.filter((q) => q.year >= LATEST_EXAM_YEAR).length;

  const chip = (active: boolean): React.CSSProperties =>
    active
      ? { backgroundColor: "var(--accent)", borderColor: "var(--accent)", color: "#ffffff" }
      : { backgroundColor: "var(--bg-surface-alt)", borderColor: "var(--border-subtle)", color: "var(--text-secondary)" };

  return (
    <div className="no-print space-y-2">
      {subtopics.length > 1 && (
        <div className="flex flex-wrap gap-1.5 text-xs">
          <button
            type="button"
            onClick={() => onChange({ ...filter, subtopic: "" })}
            className="px-2.5 py-1 rounded-full border font-medium cursor-pointer"
            style={chip(filter.subtopic === "")}
          >
            সব টপিক ({toBanglaDigits(mcqs.length)})
          </button>
          {subtopics.map(([name, count]) => (
            <button
              key={name}
              type="button"
              onClick={() => onChange({ ...filter, subtopic: filter.subtopic === name ? "" : name })}
              className="px-2.5 py-1 rounded-full border font-medium cursor-pointer"
              style={chip(filter.subtopic === name)}
            >
              {name} ({toBanglaDigits(count)})
            </button>
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <button
          type="button"
          disabled={latestCount === 0}
          onClick={() => onChange({ ...filter, latestOnly: !filter.latestOnly })}
          className="px-2.5 py-1 rounded-md border font-semibold cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
          style={chip(filter.latestOnly)}
        >
          শুধু সর্বশেষ ({toBanglaDigits(LATEST_EXAM_YEAR)}+): {toBanglaDigits(latestCount)}টি
        </button>
        <div className="inline-flex rounded-md border p-0.5" style={{ borderColor: "var(--border-subtle)" }}>
          {(
            [
              ["book", "টপিক অনুযায়ী"],
              ["latest", "নতুন সাল আগে"],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => onChange({ ...filter, sort: key })}
              className="px-2.5 py-1 rounded-sm font-medium cursor-pointer"
              style={
                filter.sort === key
                  ? { backgroundColor: "var(--accent)", color: "#ffffff" }
                  : { color: "var(--text-secondary)" }
              }
            >
              {label}
            </button>
          ))}
        </div>
        {shownCount !== mcqs.length && (
          <span style={{ color: "var(--text-muted)" }}>
            দেখানো হচ্ছে {toBanglaDigits(shownCount)}/{toBanglaDigits(mcqs.length)}
          </span>
        )}
      </div>
    </div>
  );
}
