"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,
  ClipboardCopy,
  Database,
  Download,
  FileJson,
  Save,
  Upload,
} from "lucide-react";
import { useAppShell } from "./AppShell";
import { buildLecturePrompt, toBanglaDigits } from "@/lib/format";
import { saveWeekDocument } from "@/lib/content-admin";
import { fetchWithSessionCache, getCached, setCached } from "@/lib/session-cache";
import type {
  ProgressData,
  PromptTemplateData,
  StudyPlan,
  WeekData,
} from "@/lib/types";

function ManageContent({
  studyPlan,
  promptTemplate,
  initialProgress,
  initialWeek1,
}: {
  studyPlan: StudyPlan;
  promptTemplate: PromptTemplateData;
  initialProgress: ProgressData;
  initialWeek1: WeekData | null;
}) {
  const [selectedWeek, setSelectedWeek] = useState<number>(3);
  const [includeJsonSchema, setIncludeJsonSchema] = useState<boolean>(true);
  const [jsonText, setJsonText] = useState<string>(
    initialWeek1 ? JSON.stringify(initialWeek1, null, 2) : ""
  );
  const [loadingJson, setLoadingJson] = useState(false);
  const [savingJson, setSavingJson] = useState(false);
  const [error, setError] = useState("");
  const { showToast } = useAppShell();

  const weekPlanMeta = useMemo(() => {
    for (const m of studyPlan.study_plan) {
      const found = m.weeks.find((w) => w.week === selectedWeek);
      if (found) {
        return { month: m.month, theme: m.theme, weekItem: found };
      }
    }
    return null;
  }, [studyPlan, selectedWeek]);

  const generatedPrompt = useMemo(() => {
    if (!weekPlanMeta) return "";
    const base = buildLecturePrompt(
      promptTemplate.lecturePromptTemplate,
      selectedWeek,
      weekPlanMeta.month,
      weekPlanMeta.theme,
      weekPlanMeta.weekItem.subjects,
      weekPlanMeta.weekItem.focus
    );
    if (!includeJsonSchema) return base;
    const schemaPart = buildLecturePrompt(
      promptTemplate.jsonImportPromptInstruction,
      selectedWeek,
      weekPlanMeta.month,
      weekPlanMeta.theme,
      weekPlanMeta.weekItem.subjects,
      weekPlanMeta.weekItem.focus
    );
    return `${base}\n\n${schemaPart}`;
  }, [weekPlanMeta, promptTemplate, selectedWeek, includeJsonSchema]);

  // Seed initialWeek1 (week 3) into session cache so initial mount skips duplicate /api/weeks/3 fetch
  if (initialWeek1 && getCached<WeekData>(`week:json:${initialWeek1.week}`) === undefined) {
    setCached(`week:json:${initialWeek1.week}`, initialWeek1);
  }

  const loadWeekJson = async (weekNum: number, force = false) => {
    const key = `week:json:${weekNum}`;
    const cached = !force ? getCached<WeekData>(key) : undefined;
    if (cached !== undefined) {
      setError("");
      setLoadingJson(false);
      setJsonText(JSON.stringify(cached, null, 2));
      return;
    }
    setLoadingJson(true);
    setError("");
    try {
      const week = await fetchWithSessionCache<WeekData>(
        key,
        async () => {
          const res = await fetch(`/api/weeks/${weekNum}`, { cache: "no-store" });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "লোড ব্যর্থ হয়েছে");
          return data.week as WeekData;
        },
        { force }
      );
      setJsonText(JSON.stringify(week, null, 2));
    } catch (err) {
      setError(err instanceof Error ? err.message : "লোড করা যায়নি");
    } finally {
      setLoadingJson(false);
    }
  };

  useEffect(() => {
    void loadWeekJson(selectedWeek);
  }, [selectedWeek]);

  const handleCopyPrompt = async () => {
    try {
      await navigator.clipboard.writeText(generatedPrompt);
      showToast(`সপ্তাহ ${toBanglaDigits(selectedWeek)}-এর প্রম্পট কপি হয়েছে!`);
    } catch {
      showToast("কপি করতে সমস্যা হয়েছে।");
    }
  };

  const handleSaveWeekJson = async () => {
    setError("");
    let parsed: WeekData;
    try {
      parsed = JSON.parse(jsonText) as WeekData;
    } catch (err) {
      setError(`JSON সিনট্যাক্স সঠিক নয়: ${err instanceof Error ? err.message : "Invalid JSON"}`);
      return;
    }

    if (!parsed || !Array.isArray(parsed.sections) || !parsed.modelTest) {
      setError("JSON-এ অবশ্যই 'sections' (array) এবং 'modelTest' থাকতে হবে।");
      return;
    }

    setSavingJson(true);
    try {
      const targetWeek = parsed.week || selectedWeek;
      const saved = await saveWeekDocument(targetWeek, parsed);
      setJsonText(JSON.stringify(saved, null, 2));
      showToast(`সপ্তাহ ${toBanglaDigits(targetWeek)}-এর JSON ফাইলে সেভ হয়েছে!`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "সেভ করা যায়নি");
    } finally {
      setSavingJson(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as WeekData;
      if (parsed.week && parsed.week >= 1 && parsed.week <= 24) {
        setSelectedWeek(parsed.week);
      }
      setJsonText(JSON.stringify(parsed, null, 2));
      setError("");
      showToast("JSON ফাইল লোড হয়েছে — এখন 'JSON সেভ করুন' বাটনে ক্লিক করুন।");
    } catch {
      setError("আপলোড করা ফাইলটি সঠিক JSON নয়।");
    }
  };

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
            <Database className="w-5 h-5" style={{ color: "var(--accent-text)" }} />
            <span>ডাটা ও প্রম্পট স্টুডিও (JSON ম্যানেজার)</span>
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
            যেকোনো সপ্তাহের জন্য আপনার নির্দিষ্ট প্রম্পট জেনারেট করুন এবং ভবিষ্যতে নতুন প্রশ্ন বা লেকচার শিট JSON সরাসরি আপডেট করুন।
          </p>
        </div>

        <a
          href="/api/export"
          className="inline-flex w-full sm:w-auto items-center justify-center gap-2 whitespace-nowrap px-3 sm:px-4 py-2.5 rounded-md text-[13px] sm:text-sm font-semibold text-white shrink-0"
          style={{ backgroundColor: "var(--accent)" }}
        >
          <Download className="w-4 h-4" />
          <span>সম্পূর্ণ ব্যাকআপ ডাউনলোড (.json)</span>
        </a>
      </div>

      {/* Week selector */}
      <div
        className="rounded-lg border p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex items-center gap-3">
          <label className="text-sm font-bold">সপ্তাহ নির্বাচন করুন:</label>
          <select
            value={selectedWeek}
            onChange={(e) => setSelectedWeek(Number(e.target.value))}
            className="rounded-md border px-3.5 py-2 text-sm font-semibold"
            style={{
              backgroundColor: "var(--bg-surface-alt)",
              borderColor: "var(--border-subtle)",
            }}
          >
            {Array.from({ length: 24 }, (_, i) => i + 1).map((w) => (
              <option key={w} value={w}>
                সপ্তাহ {toBanglaDigits(w)}
              </option>
            ))}
          </select>
        </div>

        {weekPlanMeta && (
          <div className="text-xs sm:text-sm" style={{ color: "var(--text-secondary)" }}>
            মাস {toBanglaDigits(weekPlanMeta.month)} • <strong>{weekPlanMeta.theme}</strong>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Prompt Generator */}
        <section
          className="rounded-lg border p-5 space-y-4 flex flex-col"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-base sm:text-lg">
              সাপ্তাহিক লেকচার শিট প্রম্পট (New Text Document.txt অনুযায়ী)
            </h2>
            <button
              type="button"
              onClick={handleCopyPrompt}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-white cursor-pointer"
              style={{ backgroundColor: "var(--accent)" }}
            >
              <ClipboardCopy className="w-3.5 h-3.5" />
              <span>প্রম্পট কপি করুন</span>
            </button>
          </div>

          <label className="inline-flex items-center gap-2 text-xs sm:text-sm cursor-pointer">
            <input
              type="checkbox"
              checked={includeJsonSchema}
              onChange={(e) => setIncludeJsonSchema(e.target.checked)}
            />
            <span>সাথে অ্যাপের JSON ফরম্যাট নির্দেশনা যুক্ত করুন (সরাসরি ইমপোর্টের জন্য)</span>
          </label>

          <textarea
            readOnly
            rows={18}
            value={generatedPrompt}
            className="w-full flex-1 rounded-md border p-3.5 text-sm leading-relaxed"
            style={{
              backgroundColor: "var(--bg-surface-alt)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          />
        </section>

        {/* Week JSON Editor / Importer */}
        <section
          className="rounded-lg border p-5 space-y-4 flex flex-col"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-bold text-base sm:text-lg flex items-center gap-2">
              <FileJson className="w-4 h-4" style={{ color: "var(--accent-text)" }} />
              <span>সপ্তাহ {toBanglaDigits(selectedWeek)}-এর JSON এডিটর ও ইমপোর্ট</span>
            </h2>

            <div className="flex flex-wrap items-center gap-2">
              <label
                className="inline-flex items-center gap-1.5 whitespace-nowrap px-3 py-2 sm:py-1.5 rounded-md border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-surface-alt)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>JSON ফাইল আপলোড</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>

              <button
                type="button"
                disabled={savingJson || loadingJson}
                onClick={handleSaveWeekJson}
                className="inline-flex items-center gap-1.5 whitespace-nowrap px-3.5 py-2 sm:py-1.5 rounded-md text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                style={{ backgroundColor: "var(--accent)" }}
              >
                <Save className="w-3.5 h-3.5" />
                <span>{savingJson ? "সেভ হচ্ছে..." : "JSON সেভ করুন"}</span>
              </button>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-rose-500/12 border border-rose-500/30 text-rose-600 px-3.5 py-2.5 text-xs sm:text-sm">
              {error}
            </div>
          )}

          <textarea
            rows={18}
            value={loadingJson ? "লোড হচ্ছে..." : jsonText}
            onChange={(e) => setJsonText(e.target.value)}
            spellCheck={false}
            className="w-full flex-1 rounded-md border p-3.5 text-sm leading-relaxed"
            style={{
              fontFamily: "var(--active-bangla-font), ui-monospace, SFMono-Regular, Menlo, monospace",
              backgroundColor: "var(--bg-surface-alt)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-primary)",
            }}
          />

          <div className="flex items-center gap-2 text-xs" style={{ color: "var(--text-muted)" }}>
            <CheckCircle2 className="w-4 h-4 shrink-0" style={{ color: "var(--accent-text)" }} />
            <span>
              সেভ করলে সরাসরি Firestore-এর{" "}
              <code className="font-mono">weeks/{selectedWeek}</code> ডকুমেন্ট আপডেট হবে
              (শুধু অ্যাডমিন)।
            </span>
          </div>
        </section>
      </div>
    </div>
  );
}

export function ManageClient({
  studyPlan,
  promptTemplate,
  initialProgress,
  initialWeek1,
}: {
  studyPlan: StudyPlan;
  promptTemplate: PromptTemplateData;
  initialProgress: ProgressData;
  initialWeek1: WeekData | null;
}) {
  return (
    <>
      <ManageContent
        studyPlan={studyPlan}
        promptTemplate={promptTemplate}
        initialProgress={initialProgress}
        initialWeek1={initialWeek1}
      />
    </>
  );
}
