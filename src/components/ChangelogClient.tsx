"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  Bug,
  FileQuestion,
  Layers,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
  Wrench,
} from "lucide-react";
import { useAppShell } from "./AppShell";
import { useAuth } from "./AuthProvider";
import { Skeleton } from "./PageSkeleton";
import {
  addChangelogEntries,
  deleteChangelogEntry,
  fetchChangelog,
  getCachedChangelog,
  saveChangelogEntry,
  setCachedChangelog,
  sortChangelog,
} from "@/lib/content-admin";
import { INITIAL_CHANGELOG } from "@/lib/changelog-seed";
import { toBanglaDigits } from "@/lib/format";
import type { ChangelogEntry, ChangelogType } from "@/lib/types";

const TYPES: Record<
  ChangelogType,
  { label: string; Icon: typeof Sparkles; badge: string }
> = {
  feature: { label: "নতুন ফিচার", Icon: Sparkles, badge: "bg-indigo-500/10 text-indigo-700" },
  questions: { label: "নতুন প্রশ্ন", Icon: FileQuestion, badge: "bg-emerald-500/10 text-emerald-700" },
  module: { label: "নতুন মডিউল", Icon: Layers, badge: "bg-sky-500/10 text-sky-700" },
  improvement: { label: "উন্নতি", Icon: Wrench, badge: "bg-amber-500/10 text-amber-700" },
  fix: { label: "বাগ ফিক্স", Icon: Bug, badge: "bg-rose-500/10 text-rose-700" },
};

const MONTHS = [
  "জানুয়ারি", "ফেব্রুয়ারি", "মার্চ", "এপ্রিল", "মে", "জুন",
  "জুলাই", "আগস্ট", "সেপ্টেম্বর", "অক্টোবর", "নভেম্বর", "ডিসেম্বর",
];

function formatDay(date: string) {
  const [y, m, d] = date.split("-").map(Number);
  if (!y || !m || !d) return date;
  return `${toBanglaDigits(d)} ${MONTHS[m - 1]} ${toBanglaDigits(y)}`;
}
function monthKey(date: string) {
  const [y, m] = date.split("-").map(Number);
  return y && m ? `${MONTHS[m - 1]} ${toBanglaDigits(y)}` : date;
}
function today() {
  const n = new Date();
  const p = (v: number) => String(v).padStart(2, "0");
  return `${n.getFullYear()}-${p(n.getMonth() + 1)}-${p(n.getDate())}`;
}

const card = { backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" } as const;
const field = "rounded-md border px-3 py-2 text-sm w-full mt-1 font-normal";
const fieldStyle = { backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" } as const;

interface Draft {
  id: string | null;
  date: string;
  type: ChangelogType;
  title: string;
  itemsText: string;
}
const emptyDraft = (): Draft => ({ id: null, date: today(), type: "feature", title: "", itemsText: "" });

export function ChangelogClient() {
  const { isAdmin } = useAuth();
  const { showToast } = useAppShell();
  const [entries, setEntries] = useState<ChangelogEntry[] | null>(() => getCachedChangelog() ?? null);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState<ChangelogType | "all">("all");
  const [draft, setDraft] = useState<Draft | null>(null);
  const [saving, setSaving] = useState(false);

  const load = useCallback(async (force = false) => {
    try {
      setEntries(await fetchChangelog(force));
      setError("");
    } catch {
      setError("আপডেটের তালিকা লোড করা যায়নি।");
      setEntries([]);
    }
  }, []);

  useEffect(() => {
    const cached = getCachedChangelog();
    if (cached !== undefined) {
      setEntries(cached);
      return;
    }
    void load();
  }, [load]);

  const visible = useMemo(
    () => (entries ?? []).filter((e) => filter === "all" || e.type === filter),
    [entries, filter]
  );
  const groups = useMemo(() => {
    const out: { month: string; items: ChangelogEntry[] }[] = [];
    for (const e of visible) {
      const key = monthKey(e.date);
      const last = out[out.length - 1];
      if (last && last.month === key) last.items.push(e);
      else out.push({ month: key, items: [e] });
    }
    return out;
  }, [visible]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draft) return;
    const items = draft.itemsText
      .split("\n")
      .map((s) => s.trim())
      .filter(Boolean);
    if (!draft.title.trim() || items.length === 0) {
      showToast("শিরোনাম ও অন্তত একটি পয়েন্ট দিন।");
      return;
    }
    setSaving(true);
    try {
      await saveChangelogEntry({
        id: draft.id ?? `${draft.date}-${Date.now().toString(36)}`,
        date: draft.date,
        type: draft.type,
        title: draft.title.trim(),
        items,
      });
      showToast("আপডেট সেভ হয়েছে।");
      setDraft(null);
      await load(true);
    } catch {
      showToast("সেভ করা যায়নি।");
    } finally {
      setSaving(false);
    }
  };

  const remove = async (entry: ChangelogEntry) => {
    if (!window.confirm(`"${entry.title}" মুছে ফেলবেন?`)) return;
    try {
      await deleteChangelogEntry(entry.id);
      showToast("আপডেট মুছে ফেলা হয়েছে।");
      await load(true);
    } catch {
      showToast("মুছে ফেলা যায়নি।");
    }
  };

  const seed = async () => {
    try {
      await addChangelogEntries(INITIAL_CHANGELOG);
      showToast("শুরুর আপডেটগুলো যোগ হয়েছে।");
      // Show them straight away: a cached "document not found" can otherwise hide the new doc.
      const seeded = sortChangelog(INITIAL_CHANGELOG);
      setCachedChangelog(seeded);
      setEntries(seeded);
    } catch {
      showToast("যোগ করা যায়নি।");
    }
  };

  // Seed entries that are not in the live changelog yet (matched by id).
  const missingSeed = entries ? INITIAL_CHANGELOG.filter((s) => !entries.some((e) => e.id === s.id)) : [];

  const addMissing = async () => {
    try {
      await addChangelogEntries(missingSeed);
      showToast(`${missingSeed.length}টি আপডেট যোগ হয়েছে।`);
      await load(true);
    } catch {
      showToast("যোগ করা যায়নি।");
    }
  };

  return (
    <div className="mx-auto space-y-6" style={{ maxWidth: "var(--reading-max-width, 58rem)" }}>
      <div>
        <Link
          href="/settings"
          className="inline-flex items-center gap-1.5 text-sm"
          style={{ color: "var(--accent-text)" }}
        >
          <ArrowLeft className="w-4 h-4" /> সেটিংস
        </Link>
        <div className="flex flex-wrap items-center justify-between gap-3 mt-2">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold">আপডেট ও চেঞ্জলগ</h1>
            <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
              অ্যাপে কবে কী নতুন যোগ হয়েছে: ফিচার, প্রশ্ন, মডিউল ও উন্নতি।
            </p>
          </div>
          {isAdmin && (
            <button
              type="button"
              onClick={() => setDraft(emptyDraft())}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-sm font-semibold text-white cursor-pointer"
              style={{ backgroundColor: "var(--accent)" }}
            >
              <Plus className="w-4 h-4" /> নতুন আপডেট
            </button>
          )}
        </div>
      </div>

      {isAdmin && entries && entries.length > 0 && missingSeed.length > 0 && (
        <div
          className="rounded-lg border p-4 flex flex-wrap items-center justify-between gap-3"
          style={card}
        >
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            কোডে {missingSeed.length}টি নতুন আপডেট আছে যা এখনো লাইভ চেঞ্জলগে যোগ হয়নি।
          </p>
          <button
            type="button"
            onClick={addMissing}
            className="px-3.5 py-2 rounded-md text-sm font-semibold text-white cursor-pointer"
            style={{ backgroundColor: "var(--accent)" }}
          >
            নতুন আপডেটগুলো যোগ করুন
          </button>
        </div>
      )}

      {isAdmin && draft && (
        <form onSubmit={submit} className="rounded-lg border p-4 sm:p-5 space-y-3" style={card}>
          <h2 className="font-bold">{draft.id ? "আপডেট সম্পাদনা" : "নতুন আপডেট যোগ করুন"}</h2>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className="text-xs font-semibold">
              তারিখ
              <input
                type="date"
                value={draft.date}
                onChange={(e) => setDraft({ ...draft, date: e.target.value })}
                className={field}
                style={fieldStyle}
                required
              />
            </label>
            <label className="text-xs font-semibold">
              ধরন
              <select
                value={draft.type}
                onChange={(e) => setDraft({ ...draft, type: e.target.value as ChangelogType })}
                className={field}
                style={fieldStyle}
              >
                {(Object.keys(TYPES) as ChangelogType[]).map((t) => (
                  <option key={t} value={t}>
                    {TYPES[t].label}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs font-semibold">
              শিরোনাম
              <input
                value={draft.title}
                onChange={(e) => setDraft({ ...draft, title: e.target.value })}
                className={field}
                style={fieldStyle}
                placeholder="যেমন: নতুন ব্যাংক মডিউল"
                required
              />
            </label>
          </div>
          <label className="block text-xs font-semibold">
            বিবরণ (প্রতি লাইনে একটি পয়েন্ট)
            <textarea
              value={draft.itemsText}
              onChange={(e) => setDraft({ ...draft, itemsText: e.target.value })}
              rows={5}
              className={field}
              style={fieldStyle}
              required
            />
          </label>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="px-3.5 py-2 rounded-md text-sm font-semibold text-white cursor-pointer disabled:opacity-60"
              style={{ backgroundColor: "var(--accent)" }}
            >
              {saving ? "সেভ হচ্ছে..." : "সেভ করুন"}
            </button>
            <button
              type="button"
              onClick={() => setDraft(null)}
              className="px-3.5 py-2 rounded-md border text-sm cursor-pointer"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              বাতিল
            </button>
          </div>
        </form>
      )}

      <div className="flex flex-wrap gap-2">
        {(["all", ...Object.keys(TYPES)] as (ChangelogType | "all")[]).map((t) => {
          const on = filter === t;
          return (
            <button
              key={t}
              type="button"
              onClick={() => setFilter(t)}
              aria-pressed={on}
              className="px-3 py-1.5 rounded-full border text-xs font-medium cursor-pointer"
              style={{
                borderColor: on ? "var(--accent)" : "var(--border-subtle)",
                backgroundColor: on ? "var(--accent-soft)" : "transparent",
                color: on ? "var(--accent-text)" : "var(--text-secondary)",
              }}
            >
              {t === "all" ? "সব" : TYPES[t].label}
            </button>
          );
        })}
      </div>

      {entries === null && (
        <div className="space-y-4">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-28 w-full" />
          ))}
        </div>
      )}
      {error && <p className="text-sm text-rose-600">{error}</p>}

      {entries && entries.length === 0 && !error && (
        <div className="rounded-lg border p-6 text-center space-y-3" style={card}>
          <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
            এখনো কোনো আপডেট যোগ হয়নি।
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={seed}
              className="px-3.5 py-2 rounded-md border text-sm font-medium cursor-pointer"
              style={{ borderColor: "var(--border-subtle)" }}
            >
              এ পর্যন্ত যা যোগ হয়েছে সেগুলো যোগ করুন
            </button>
          )}
        </div>
      )}

      {groups.map((group) => (
        <section key={group.month} className="space-y-3">
          <h2 className="text-sm font-bold" style={{ color: "var(--text-secondary)" }}>
            {group.month}
          </h2>
          <ol className="relative space-y-4 border-l pl-5 ml-1.5" style={{ borderColor: "var(--border-subtle)" }}>
            {group.items.map((entry) => {
              const { label, Icon, badge } = TYPES[entry.type] ?? TYPES.improvement;
              return (
                <li key={entry.id} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[27px] top-5 h-2.5 w-2.5 rounded-full"
                    style={{ backgroundColor: "var(--accent)", boxShadow: "0 0 0 4px var(--bg-base, var(--bg-surface))" }}
                  />
                  <article className="rounded-lg border p-4 sm:p-5 space-y-2.5" style={card}>
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold ${badge}`}>
                        <Icon className="w-3 h-3" /> {label}
                      </span>
                      <span style={{ color: "var(--text-muted)" }}>{formatDay(entry.date)}</span>
                      {isAdmin && (
                        <span className="ml-auto flex gap-1.5">
                          <button
                            type="button"
                            title="সম্পাদনা"
                            onClick={() =>
                              setDraft({
                                id: entry.id,
                                date: entry.date,
                                type: entry.type,
                                title: entry.title,
                                itemsText: entry.items.join("\n"),
                              })
                            }
                            className="p-1.5 rounded-md border cursor-pointer"
                            style={{ borderColor: "var(--border-subtle)" }}
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            title="মুছুন"
                            onClick={() => void remove(entry)}
                            className="p-1.5 rounded-md border text-rose-700 cursor-pointer"
                            style={{ borderColor: "var(--border-subtle)" }}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-base leading-snug">{entry.title}</h3>
                    <ul className="list-disc pl-5 space-y-1 text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
                      {entry.items.map((it, i) => (
                        <li key={i}>{it}</li>
                      ))}
                    </ul>
                  </article>
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}
