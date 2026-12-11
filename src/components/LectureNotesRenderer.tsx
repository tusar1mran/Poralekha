"use client";

import React from "react";
import {
  AlertTriangle,
  BookMarked,
  Brain,
  Calculator,
  Lightbulb,
  ListChecks,
  Star,
} from "lucide-react";
import type { CalloutVariant, LectureBlock } from "@/lib/types";

const CALLOUT_LABELS: Record<CalloutVariant, string> = {
  rule: "নিয়ম",
  shortcut: "শর্টকাট",
  highlight: "পরীক্ষায় বারবার আসে",
  tip: "টিপস",
  mnemonic: "মনে রাখার কৌশল",
  trap: "সতর্কতা / কমন ভুল",
};

function CalloutIcon({ variant }: { variant?: LectureBlock["variant"] }) {
  const cls = "w-4 h-4 shrink-0 mt-1";
  switch (variant) {
    case "shortcut":
      return <Lightbulb className={cls} />;
    case "highlight":
      return <Star className={cls} />;
    case "mnemonic":
      return <Brain className={cls} />;
    case "trap":
      return <AlertTriangle className={cls} />;
    default:
      return <BookMarked className={cls} />;
  }
}

function calloutVars(variant?: LectureBlock["variant"]) {
  const v = variant ?? "rule";
  return {
    backgroundColor: `var(--${v}-bg)`,
    borderColor: `var(--${v}-border)`,
    color: `var(--${v}-text)`,
  };
}

/** Stable DOM id for a heading block, used by the table of contents. */
export function headingAnchor(blockId: string) {
  return `h-${blockId}`;
}

/** Blocks shown in quick-revision mode: the parts guide books mark for last-minute reading. */
export function isRevisionBlock(block: LectureBlock) {
  if (block.type === "heading" || block.type === "qa") return true;
  if (block.type === "callout") {
    return ["highlight", "shortcut", "mnemonic", "trap"].includes(block.variant ?? "");
  }
  return false;
}

export function NotesTableOfContents({ notes }: { notes: LectureBlock[] }) {
  const headings = notes.filter((b) => b.type === "heading" && b.content);
  if (headings.length < 2) return null;

  return (
    <nav
      aria-label="এই টপিকের সূচিপত্র"
      className="no-print rounded-md border px-4 py-3"
      style={{ backgroundColor: "var(--bg-surface-alt)", borderColor: "var(--border-subtle)" }}
    >
      <div className="flex items-center gap-2 text-sm font-bold mb-1.5" style={{ color: "var(--accent-text)" }}>
        <ListChecks className="w-4 h-4" />
        <span>সূচিপত্র</span>
      </div>
      <ol className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-0 sm:gap-y-0.5 text-sm">
        {headings.map((h) => (
          <li key={h.id}>
            <a
              href={`#${headingAnchor(h.id)}`}
              onClick={(e) => {
                e.preventDefault();
                document
                  .getElementById(headingAnchor(h.id))
                  ?.scrollIntoView({ behavior: "smooth", block: "start" });
              }}
              className="block py-2 sm:py-0.5 hover:underline"
              style={{ color: "var(--text-secondary)" }}
            >
              {h.content}
            </a>
          </li>
        ))}
      </ol>
    </nav>
  );
}

function BlockTitle({ children }: { children: React.ReactNode }) {
  return (
    <div className="font-bold text-base sm:text-lg" style={{ color: "var(--text-primary)" }}>
      {children}
    </div>
  );
}

export function LectureNotesRenderer({
  notes,
  revisionOnly = false,
}: {
  notes: LectureBlock[];
  /** Show only headings, one-line facts and key callouts */
  revisionOnly?: boolean;
}) {
  if (!notes || notes.length === 0) {
    return (
      <div
        className="rounded-md border p-4 text-base"
        style={{
          backgroundColor: "var(--bg-surface-alt)",
          borderColor: "var(--border-subtle)",
          color: "var(--text-muted)",
        }}
      >
        এই টপিকের জন্য এখনো লেকচার নোট যোগ করা হয়নি।
      </div>
    );
  }

  const visible = revisionOnly ? notes.filter(isRevisionBlock) : notes;

  return (
    <div className="space-y-5 study-prose">
      {visible.map((block) => {
        if (block.type === "heading") {
          return (
            <h3
              key={block.id}
              id={headingAnchor(block.id)}
              className="text-xl font-bold pt-3 pb-1.5 border-b scroll-mt-24"
              style={{ color: "var(--accent-text)", borderColor: "var(--border-strong)" }}
            >
              {block.content}
            </h3>
          );
        }

        if (block.type === "paragraph") {
          return (
            <div key={block.id} className="space-y-1">
              {block.title && <BlockTitle>{block.title}</BlockTitle>}
              <p className="text-base" style={{ color: "var(--text-secondary)" }}>
                {block.content}
              </p>
            </div>
          );
        }

        if (block.type === "bullets") {
          return (
            <div key={block.id} className="print-avoid-break space-y-2 py-1">
              {block.title && <BlockTitle>{block.title}:</BlockTitle>}
              <ul className="space-y-2 list-disc pl-6 text-base">
                {(block.items ?? []).map((item, idx) => (
                  <li key={idx} style={{ color: "var(--text-secondary)" }}>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          );
        }

        if (block.type === "table") {
          return (
            <div key={block.id} className="print-avoid-break space-y-2">
              {block.title && <BlockTitle>{block.title}</BlockTitle>}
              <div className="overflow-x-auto rounded-md border" style={{ borderColor: "var(--border-strong)" }}>
                <table className="w-full text-base text-left border-collapse">
                  <thead>
                    <tr style={{ backgroundColor: "var(--bg-surface-alt)" }}>
                      {(block.headers ?? []).map((h, i) => (
                        <th
                          key={i}
                          className="px-4 py-3 font-bold border-b border-r last:border-r-0"
                          style={{ borderColor: "var(--border-strong)", color: "var(--text-primary)" }}
                        >
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {(block.rows ?? []).map((row, rIdx) => (
                      <tr
                        key={rIdx}
                        className="border-b last:border-b-0 even:bg-[var(--zebra-row)]"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className="px-4 py-3 align-top leading-relaxed border-r last:border-r-0"
                            style={{
                              borderColor: "var(--border-subtle)",
                              color: cIdx === 0 ? "var(--text-primary)" : "var(--text-secondary)",
                              fontWeight: cIdx === 0 ? 600 : undefined,
                            }}
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          );
        }

        if (block.type === "qa") {
          return (
            <div
              key={block.id}
              className="print-avoid-break rounded-md border"
              style={{ borderColor: "var(--border-strong)" }}
            >
              <div
                className="px-4 py-2 font-bold text-base border-b flex items-center gap-2"
                style={{
                  backgroundColor: "var(--accent-soft)",
                  borderColor: "var(--border-strong)",
                  color: "var(--accent-text)",
                }}
              >
                <ListChecks className="w-4 h-4" />
                <span>{block.title || "তথ্যকণিকা (এক নজরে)"}</span>
              </div>
              <dl className="divide-y" style={{ borderColor: "var(--border-subtle)" }}>
                {(block.pairs ?? []).map((p, i) => (
                  <div
                    key={i}
                    className="grid grid-cols-1 sm:grid-cols-[1fr_auto] gap-x-4 px-4 py-2 text-base"
                    style={{ borderColor: "var(--border-subtle)" }}
                  >
                    <dt style={{ color: "var(--text-secondary)" }}>
                      <span className="font-semibold mr-1" style={{ color: "var(--text-muted)" }}>
                        ▸
                      </span>
                      {p.q}
                    </dt>
                    <dd className="font-bold sm:text-right" style={{ color: "var(--answer-text)" }}>
                      {p.a}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          );
        }

        if (block.type === "example") {
          return (
            <div
              key={block.id}
              className="print-avoid-break rounded-md border border-dashed px-4 py-3.5 space-y-2"
              style={{ backgroundColor: "var(--bg-surface-alt)", borderColor: "var(--border-strong)" }}
            >
              <div className="flex items-center gap-2 font-bold text-base" style={{ color: "var(--accent-text)" }}>
                <Calculator className="w-4 h-4" />
                <span>{block.title || "উদাহরণ"}</span>
              </div>
              {block.content && (
                <p className="text-base font-semibold" style={{ color: "var(--text-primary)" }}>
                  {block.content}
                </p>
              )}
              {block.items && block.items.length > 0 && (
                <ol className="list-decimal pl-6 space-y-1 text-base" style={{ color: "var(--text-secondary)" }}>
                  {block.items.map((step, i) => (
                    <li key={i}>{step}</li>
                  ))}
                </ol>
              )}
              {block.answer && (
                <div className="text-base font-bold" style={{ color: "var(--answer-text)" }}>
                  উত্তর: {block.answer}
                </div>
              )}
            </div>
          );
        }

        // Callout box
        const styles = calloutVars(block.variant);
        const label = CALLOUT_LABELS[block.variant ?? "rule"];
        return (
          <div
            key={block.id}
            className="print-avoid-break rounded-r-md border border-l-4 px-4 py-3.5 flex gap-3"
            style={{
              backgroundColor: styles.backgroundColor,
              borderColor: "var(--border-subtle)",
              borderLeftColor: styles.borderColor,
              color: styles.color,
            }}
          >
            <CalloutIcon variant={block.variant} />
            <div className="space-y-1 min-w-0">
              <div className="text-xs font-bold uppercase tracking-wide opacity-80">{label}</div>
              {block.title && <div className="font-bold text-base">{block.title}</div>}
              {block.content && <p className="text-base opacity-95">{block.content}</p>}
              {block.items && block.items.length > 0 && (
                <ul className="list-disc pl-5 text-base opacity-95 space-y-1">
                  {block.items.map((item, i) => (
                    <li key={i}>{item}</li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}
