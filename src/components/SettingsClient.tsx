"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Check,
  ChevronRight,
  Cloud,
  CloudOff,
  CloudUpload,
  Loader2,
  LogIn,
  Megaphone,
  LogOut,
  RotateCcw,
  Settings as SettingsIcon,
  UserPlus,
} from "lucide-react";
import { useAppShell } from "./AppShell";
import { useAuth } from "./AuthProvider";
import { useProgress } from "./ProgressProvider";
import { toBanglaDigits } from "@/lib/format";
import type {
  DashboardLayoutOption,
  FontFamilyOption,
  FontSizeOption,
  LayoutWidthOption,
  OptionColumnsOption,
  ProgressData,
  ThemeMode,
  UserSettings,
} from "@/lib/types";

const THEME_OPTIONS: {
  id: ThemeMode;
  title: string;
  desc: string;
  bgPreview: string;
  inkPreview: string;
  borderPreview: string;
}[] = [
  {
    id: "light",
    title: "কাগজ (সাদা বই)",
    desc: "দিনের বেলা পড়ার জন্য উজ্জ্বল ছাপা কাগজের রং",
    bgPreview: "#fffefb",
    inkPreview: "#1a1816",
    borderPreview: "#1d3557",
  },
  {
    id: "sepia",
    title: "সেপিয়া (পুরনো বই)",
    desc: "চোখের আরামের জন্য হালকা ক্রিম কাগজের রং",
    bgPreview: "#f7f0df",
    inkPreview: "#2a2118",
    borderPreview: "#5c3718",
  },
  {
    id: "dark",
    title: "ডার্ক (রাতের পড়া)",
    desc: "রাতের বেলা পড়ার জন্য চোখের সহনীয় অন্ধকার থিম",
    bgPreview: "#1d1c19",
    inkPreview: "#eae4d6",
    borderPreview: "#8fb3d9",
  },
];

const FONT_OPTIONS: {
  id: FontFamilyOption;
  title: string;
  subtitle: string;
  fontCss: string;
}[] = [
  {
    id: "noto-serif",
    title: "পাঠ্যবই সেরিফ (Noto Serif Bengali)",
    subtitle: "বাংলা ছাপা বই ও লেকচার শিটের জন্য সবচেয়ে উপযোগী",
    fontCss: "var(--font-noto-serif), serif",
  },
  {
    id: "tiro-bangla",
    title: "ক্লাসিক ছাপার বই (Tiro Bangla)",
    subtitle: "সাহিত্য ও ঐতিহ্যবাহী বাংলা বইয়ের ছাপার ধরন",
    fontCss: "var(--font-tiro-bangla), serif",
  },
  {
    id: "noto-sans",
    title: "আধুনিক পরিষ্কার (Noto Sans Bengali)",
    subtitle: "সরল ও সোজা অক্ষরের আধুনিক ডিজিটাল ফন্ট",
    fontCss: "var(--font-noto-sans), sans-serif",
  },
  {
    id: "anek-bangla",
    title: "সহজ পাঠ্য (Anek Bangla)",
    subtitle: "হালকা ও প্রশস্ত অক্ষরের ঝকঝকে ফন্ট",
    fontCss: "var(--font-anek-bangla), sans-serif",
  },
  {
    id: "system-book",
    title: "সিস্টেম বইয়ের ফন্ট (SolaimanLipi / Kalpurush)",
    subtitle: "আপনার কম্পিউটারে ইনস্টল থাকা প্রচলিত বাংলা ফন্ট",
    fontCss: '"SolaimanLipi", "Kalpurush", "Siyam Rupali", "Nikosh", serif',
  },
];

const FONT_SIZE_OPTIONS: { id: FontSizeOption; label: string; pxLabel: string }[] = [
  { id: "sm", label: "ছোট (A-)", pxLabel: "১৬px" },
  { id: "md", label: "মাঝারি (A)", pxLabel: "১৮px — ডিফল্ট" },
  { id: "lg", label: "বড় (A+)", pxLabel: "২০px" },
  { id: "xl", label: "অনেক বড় (A++)", pxLabel: "২২px" },
];

const LAYOUT_WIDTH_OPTIONS: { id: LayoutWidthOption; title: string; desc: string }[] = [
  { id: "book", title: "বইয়ের পাতা (সংকীর্ণ)", desc: "বইয়ের মতো মাঝারি-সরু কলামে ফোকাসড পড়া" },
  { id: "comfortable", title: "লেকচার শিট (মাঝারি)", desc: "পড়া ও টেবিল দেখার জন্য আদর্শ প্রস্থ" },
  { id: "wide", title: "সম্পূর্ণ স্ক্রিন (প্রশস্ত)", desc: "বড় মনিটরে পুরো জায়গা জুড়ে পড়া" },
];

const DASHBOARD_LAYOUT_OPTIONS: { id: DashboardLayoutOption; title: string; desc: string }[] = [
  { id: "grid", title: "২ কলাম গ্রিড", desc: "একসাথে পাশাপাশি ২টি সপ্তাহ দেখাবে" },
  { id: "list", title: "১ কলাম সূচিপত্র", desc: "বইয়ের সূচিপত্রের মতো একটির নিচে আরেকটি" },
];

const OPTION_COLUMN_CHOICES: { id: OptionColumnsOption; title: string; desc: string }[] = [
  { id: 2, title: "২ কলাম (ক-খ / গ-ঘ)", desc: "গাইড বই ও লেকচার শিটের মতো ২ কলামে" },
  { id: 1, title: "১ কলাম (নিচে নিচে)", desc: "বড় অপশন পড়ার সুবিধার্থে ১ কলামে" },
];

const DEFAULT_RESET_SETTINGS: UserSettings = {
  theme: "light",
  fontSize: "md",
  fontFamily: "noto-serif",
  layoutWidth: "comfortable",
  dashboardLayout: "grid",
  optionColumns: 2,
  showAnswersByDefault: true,
  autoMarkAsRead: true,
};

function SettingsContent() {
  const { settings, updateSettings, showToast } = useAppShell();
  const { user, loading: authLoading, openAuthModal, logout } = useAuth();
  const {
    progress,
    syncStatus,
    hasUnsyncedLocalProgress,
    syncLocalProgressToCloud,
  } = useProgress();
  const [imgError, setImgError] = useState(false);
  const [syncingLocal, setSyncingLocal] = useState(false);

  const completedTopics = Object.values(progress.topics).filter((t) => t?.completed).length;
  const completedWeeks = Object.values(progress.weeks).filter((w) => w?.completed).length;
  const completedBankModules = Object.values(progress.bankModules).filter(
    (m) => m?.completed
  ).length;
  const completedAnalysis = Object.values(progress.analysisCompleted).filter(Boolean).length;
  const bookmarkCount = progress.bookmarks.length;
  const modelTestCount =
    progress.modelTestAttempts.length +
    progress.bankTestAttempts.length +
    progress.customTestAttempts.length;

  const handleSyncLocal = async () => {
    setSyncingLocal(true);
    try {
      await syncLocalProgressToCloud();
      showToast("লোকাল প্রগ্রেস Firebase ক্লাউডে সিঙ্ক হয়েছে!");
    } catch {
      showToast("লোকাল প্রগ্রেস সিঙ্ক করা যায়নি।");
    } finally {
      setSyncingLocal(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      showToast("সফলভাবে লগআউট হয়েছেন।");
    } catch {
      showToast("লগআউট করতে সমস্যা হয়েছে।");
    }
  };

  const applyPatch = async (patch: Partial<UserSettings>) => {
    await updateSettings(patch);
    showToast("সেটিংস সেভ করা হয়েছে।");
  };

  const handleReset = async () => {
    await updateSettings(DEFAULT_RESET_SETTINGS);
    showToast("ডিফল্ট সেটিংস ফিরিয়ে আনা হয়েছে।");
  };

  return (
    <div
      className="mx-auto space-y-6"
      style={{ maxWidth: "var(--reading-max-width, 58rem)" }}
    >
      {/* Updates / changelog */}
      <Link
        href="/settings/changelog"
        className="flex items-center gap-3 rounded-lg border px-4 py-3.5 transition-colors hover:border-[var(--accent)]"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <span
          className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full"
          style={{ backgroundColor: "var(--accent-soft)" }}
        >
          <Megaphone className="w-5 h-5" style={{ color: "var(--accent-text)" }} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-bold">আপডেট ও চেঞ্জলগ</span>
          <span className="block text-xs" style={{ color: "var(--text-secondary)" }}>
            নতুন ফিচার, প্রশ্ন ও মডিউল কবে যোগ হয়েছে দেখুন
          </span>
        </span>
        <ChevronRight className="w-4 h-4 shrink-0 opacity-60" />
      </Link>

      {/* Account & Firebase Cloud Sync */}
      <section
        className="rounded-lg border p-5 sm:p-6 space-y-4"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b pb-2" style={{ borderColor: "var(--border-subtle)" }}>
          <h2 className="text-lg font-bold flex items-center gap-2">
            <Cloud className="w-5 h-5" style={{ color: "var(--accent-text)" }} />
            <span>অ্যাকাউন্ট ও ক্লাউড প্রগ্রেস সিঙ্ক (Firebase)</span>
          </h2>
          {user && (
            <span
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded text-xs font-semibold"
              style={{
                backgroundColor:
                  syncStatus === "error" ? "var(--highlight-bg)" : "var(--answer-bg)",
                color:
                  syncStatus === "error" ? "var(--highlight-text)" : "var(--answer-text)",
              }}
            >
              {syncStatus === "saving" ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : syncStatus === "error" ? (
                <CloudOff className="w-3.5 h-3.5" />
              ) : (
                <Cloud className="w-3.5 h-3.5" />
              )}
              <span>
                {syncStatus === "saving"
                  ? "সিঙ্ক হচ্ছে..."
                  : syncStatus === "error"
                  ? "সিঙ্ক সমস্যা"
                  : "ক্লাউড সিঙ্কড"}
              </span>
            </span>
          )}
        </div>

        {authLoading ? (
          <div className="text-sm py-2" style={{ color: "var(--text-muted)" }}>
            অ্যাকাউন্ট তথ্য লোড হচ্ছে...
          </div>
        ) : user ? (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3.5 min-w-0">
              {user.photoURL && !imgError ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || "ব্যবহারকারী"}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-12 h-12 rounded-full object-cover border shrink-0"
                  style={{ borderColor: "var(--border-strong)" }}
                />
              ) : (
                <div
                  className="w-12 h-12 rounded-full flex items-center justify-center text-lg font-bold text-white shrink-0"
                  style={{ backgroundColor: "var(--accent)" }}
                >
                  {(user.displayName || user.email || "U").slice(0, 1).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="font-bold text-base truncate">
                  {user.displayName || "পড়ালেখা শিক্ষার্থী"}
                </div>
                <div className="text-xs truncate" style={{ color: "var(--text-muted)" }}>
                  {user.email}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {hasUnsyncedLocalProgress && (
                <button
                  type="button"
                  disabled={syncingLocal}
                  onClick={handleSyncLocal}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                  style={{ backgroundColor: "var(--accent)" }}
                >
                  {syncingLocal ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <CloudUpload className="w-3.5 h-3.5" />
                  )}
                  <span>লোকাল প্রগ্রেস ক্লাউডে সিঙ্ক করুন</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: "var(--highlight-bg)",
                  borderColor: "var(--highlight-border)",
                  color: "var(--highlight-text)",
                }}
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>লগআউট</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="font-bold text-sm">আপনি বর্তমানে গেস্ট মোডে আছেন</div>
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                আপনার সাপ্তাহিক টপিক, ব্যাংক মডিউল, মডেল টেস্ট ও সেটিংস ক্লাউডে সংরক্ষণ করতে Google
                বা ইমেইল দিয়ে লগইন করুন।
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => openAuthModal("login")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md text-xs font-semibold text-white cursor-pointer"
                style={{ backgroundColor: "var(--accent)" }}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>লগইন করুন</span>
              </button>
              <button
                type="button"
                onClick={() => openAuthModal("signup")}
                className="inline-flex items-center gap-1.5 whitespace-nowrap px-3.5 py-2 rounded-md border text-xs font-semibold cursor-pointer"
                style={{
                  backgroundColor: "var(--bg-surface-alt)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>নতুন অ্যাকাউন্ট</span>
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 pt-1">
          {[
            { label: "সাপ্তাহিক টপিক", value: completedTopics },
            { label: "সম্পন্ন সপ্তাহ", value: completedWeeks },
            { label: "ব্যাংক মডিউল", value: completedBankModules },
            { label: "অ্যানালাইসিস", value: completedAnalysis },
            { label: "বুকমার্ক", value: bookmarkCount },
            { label: "মডেল টেস্ট", value: modelTestCount },
          ].map((item) => (
            <div
              key={item.label}
              className="rounded-md border px-3 py-2 text-center"
              style={{
                backgroundColor: "var(--bg-surface-alt)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="text-base font-bold" style={{ color: "var(--accent-text)" }}>
                {toBanglaDigits(item.value)}
              </div>
              <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                {item.label}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Header */}
      <div
        className="rounded-lg border p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div>
          <h1 className="text-2xl font-bold flex items-center gap-2">
            <SettingsIcon className="w-5 h-5" style={{ color: "var(--accent-text)" }} />
            <span>পড়ার সেটিংস (থিম, ফন্ট, সাইজ ও লেআউট)</span>
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
            {user
              ? "যেকোনো পরিবর্তন সাথে সাথেই পুরো অ্যাপে কার্যকর হবে এবং আপনার Firebase ক্লাউড অ্যাকাউন্টে সিঙ্ক হবে।"
              : "যেকোনো পরিবর্তন সাথে সাথেই পুরো অ্যাপে কার্যকর হবে এবং লোকাল স্টোরেজে সংরক্ষিত থাকবে; লগইন করলে ক্লাউডে সিঙ্ক হবে।"}
          </p>
        </div>

        <button
          type="button"
          onClick={handleReset}
          className="inline-flex items-center gap-1.5 whitespace-nowrap px-3.5 py-2 rounded-md border text-sm font-semibold shrink-0 cursor-pointer"
          style={{
            backgroundColor: "var(--bg-surface-alt)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <RotateCcw className="w-4 h-4" />
          <span>ডিফল্ট সেটিংস</span>
        </button>
      </div>

      {/* 1. Theme */}
      <section
        className="rounded-lg border p-5 sm:p-6 space-y-4"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <h2 className="text-lg font-bold border-b pb-2" style={{ borderColor: "var(--border-subtle)" }}>
          ১. থিম ও কাগজের রং
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {THEME_OPTIONS.map((item) => {
            const active = settings.theme === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => applyPatch({ theme: item.id })}
                className="text-left rounded-md border p-4 space-y-2 cursor-pointer transition-colors"
                style={{
                  borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                  borderWidth: active ? "2px" : "1px",
                  backgroundColor: active ? "var(--accent-soft)" : "var(--bg-surface-alt)",
                }}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span
                      className="w-5 h-5 rounded-sm border inline-block shrink-0"
                      style={{
                        backgroundColor: item.bgPreview,
                        borderColor: item.borderPreview,
                      }}
                    />
                    <span className="font-bold text-base">{item.title}</span>
                  </div>
                  {active && <Check className="w-4 h-4 shrink-0" style={{ color: "var(--accent-text)" }} />}
                </div>
                <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                  {item.desc}
                </p>
              </button>
            );
          })}
        </div>
      </section>

      {/* 2. Font Family */}
      <section
        className="rounded-lg border p-5 sm:p-6 space-y-4"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <h2 className="text-lg font-bold border-b pb-2" style={{ borderColor: "var(--border-subtle)" }}>
          ২. বাংলা ফন্ট (বই / লেকচার শিট ফন্ট)
        </h2>
        <div className="grid grid-cols-1 gap-3">
          {FONT_OPTIONS.map((font) => {
            const active = (settings.fontFamily || "noto-serif") === font.id;
            return (
              <button
                key={font.id}
                type="button"
                onClick={() => applyPatch({ fontFamily: font.id })}
                className="text-left rounded-md border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 cursor-pointer"
                style={{
                  borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                  borderWidth: active ? "2px" : "1px",
                  backgroundColor: active ? "var(--accent-soft)" : "var(--bg-surface-alt)",
                }}
              >
                <div className="space-y-1">
                  <div className="font-bold text-base flex items-center gap-2">
                    <span>{font.title}</span>
                    {active && <Check className="w-4 h-4" style={{ color: "var(--accent-text)" }} />}
                  </div>
                  <div className="text-xs" style={{ color: "var(--text-muted)" }}>
                    {font.subtitle}
                  </div>
                </div>
                <div
                  className="text-base px-3 py-1.5 rounded-sm border shrink-0"
                  style={{
                    fontFamily: font.fontCss,
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  আমার সোনার বাংলা, আমি তোমায় ভালোবাসি।
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. Font Size */}
      <section
        className="rounded-lg border p-5 sm:p-6 space-y-4"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <h2 className="text-lg font-bold border-b pb-2" style={{ borderColor: "var(--border-subtle)" }}>
          ৩. লেখার আকার (Font Size)
        </h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {FONT_SIZE_OPTIONS.map((opt) => {
            const active = settings.fontSize === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => applyPatch({ fontSize: opt.id })}
                className="rounded-md border p-3.5 text-left cursor-pointer"
                style={{
                  borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                  borderWidth: active ? "2px" : "1px",
                  backgroundColor: active ? "var(--accent-soft)" : "var(--bg-surface-alt)",
                }}
              >
                <div className="font-bold text-sm sm:text-base flex items-center justify-between gap-1">
                  <span className="min-w-0 break-words">{opt.label}</span>
                  {active && <Check className="w-4 h-4" style={{ color: "var(--accent-text)" }} />}
                </div>
                <div className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                  {opt.pxLabel}
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 4. Layout Options */}
      <section
        className="rounded-lg border p-5 sm:p-6 space-y-5"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <h2 className="text-lg font-bold border-b pb-2" style={{ borderColor: "var(--border-subtle)" }}>
          ৪. পৃষ্ঠা ও প্রশ্নের লেআউট (Layout)
        </h2>

        {/* Reading width */}
        <div className="space-y-2">
          <div className="text-sm font-bold">পড়ার পৃষ্ঠার প্রস্থ:</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {LAYOUT_WIDTH_OPTIONS.map((opt) => {
              const active = (settings.layoutWidth || "comfortable") === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => applyPatch({ layoutWidth: opt.id })}
                  className="text-left rounded-md border p-3.5 cursor-pointer"
                  style={{
                    borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                    borderWidth: active ? "2px" : "1px",
                    backgroundColor: active ? "var(--accent-soft)" : "var(--bg-surface-alt)",
                  }}
                >
                  <div className="font-bold text-sm flex items-center justify-between">
                    <span>{opt.title}</span>
                    {active && <Check className="w-4 h-4" style={{ color: "var(--accent-text)" }} />}
                  </div>
                  <div className="text-xs mt-1" style={{ color: "var(--text-muted)" }}>
                    {opt.desc}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Option columns & Dashboard layout */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          <div className="space-y-2">
            <div className="text-sm font-bold">MCQ অপশন সাজানো (ক, খ, গ, ঘ):</div>
            <div className="grid grid-cols-1 gap-2.5">
              {OPTION_COLUMN_CHOICES.map((opt) => {
                const active = (settings.optionColumns ?? 2) === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => applyPatch({ optionColumns: opt.id })}
                    className="text-left rounded-md border p-3 cursor-pointer"
                    style={{
                      borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                      borderWidth: active ? "2px" : "1px",
                      backgroundColor: active ? "var(--accent-soft)" : "var(--bg-surface-alt)",
                    }}
                  >
                    <div className="font-bold text-sm flex items-center justify-between">
                      <span>{opt.title}</span>
                      {active && <Check className="w-4 h-4" style={{ color: "var(--accent-text)" }} />}
                    </div>
                    <div className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <div className="text-sm font-bold">ড্যাশবোর্ড (২৪ সপ্তাহের তালিকা):</div>
            <div className="grid grid-cols-1 gap-2.5">
              {DASHBOARD_LAYOUT_OPTIONS.map((opt) => {
                const active = (settings.dashboardLayout || "grid") === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => applyPatch({ dashboardLayout: opt.id })}
                    className="text-left rounded-md border p-3 cursor-pointer"
                    style={{
                      borderColor: active ? "var(--accent)" : "var(--border-subtle)",
                      borderWidth: active ? "2px" : "1px",
                      backgroundColor: active ? "var(--accent-soft)" : "var(--bg-surface-alt)",
                    }}
                  >
                    <div className="font-bold text-sm flex items-center justify-between">
                      <span>{opt.title}</span>
                      {active && <Check className="w-4 h-4" style={{ color: "var(--accent-text)" }} />}
                    </div>
                    <div className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                      {opt.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* 5. Reading Behavior */}
      <section
        className="rounded-lg border p-5 sm:p-6 space-y-4"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <h2 className="text-lg font-bold border-b pb-2" style={{ borderColor: "var(--border-subtle)" }}>
          ৫. পড়ার অভ্যাস ও প্রগ্রেস নিয়ম
        </h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div
            className="rounded-md border p-4 flex items-center justify-between gap-3"
            style={{
              backgroundColor: "var(--bg-surface-alt)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div>
              <div className="font-bold text-sm">ডিফল্ট প্রশ্ন দেখার মোড</div>
              <div className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                লেকচার শিটে উত্তর ও ব্যাখ্যা শুরুতেই দেখাবে কিনা
              </div>
            </div>
            <button
              type="button"
              onClick={() => applyPatch({ showAnswersByDefault: !settings.showAnswersByDefault })}
              className="px-3 py-1.5 rounded-md border text-xs font-bold shrink-0 cursor-pointer"
              style={
                settings.showAnswersByDefault
                  ? {
                      backgroundColor: "var(--accent)",
                      borderColor: "var(--accent)",
                      color: "#ffffff",
                    }
                  : {
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-strong)",
                    }
              }
            >
              {settings.showAnswersByDefault ? "উত্তরসহ (গাইড)" : "প্র্যাকটিস মোড"}
            </button>
          </div>

          <div
            className="rounded-md border p-4 flex items-center justify-between gap-3"
            style={{
              backgroundColor: "var(--bg-surface-alt)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div>
              <div className="font-bold text-sm">অটো-মার্ক অ্যাজ রিড</div>
              <div className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                টপিক শেষ পর্যন্ত পড়লে স্বয়ংক্রিয়ভাবে Complete হবে
              </div>
            </div>
            <button
              type="button"
              onClick={() => applyPatch({ autoMarkAsRead: !settings.autoMarkAsRead })}
              className="px-3 py-1.5 rounded-md border text-xs font-bold shrink-0 cursor-pointer"
              style={
                settings.autoMarkAsRead
                  ? {
                      backgroundColor: "var(--answer-bg)",
                      borderColor: "var(--answer-border)",
                      color: "var(--answer-text)",
                    }
                  : {
                      backgroundColor: "var(--bg-surface)",
                      borderColor: "var(--border-strong)",
                    }
              }
            >
              {settings.autoMarkAsRead ? "চালু আছে" : "বন্ধ আছে"}
            </button>
          </div>
        </div>
      </section>

      {/* 6. Live Preview */}
      <section
        className="rounded-lg border p-5 sm:p-6 space-y-4"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-strong)",
        }}
      >
        <div className="text-xs font-bold" style={{ color: "var(--accent-text)" }}>
          লাইভ প্রিভিউ — আপনার বর্তমান সেটিংস অনুযায়ী লেখার রূপ
        </div>
        <h3 className="text-xl font-bold">ধ্বনি ও বর্ণের মৌলিক ধারণা</h3>
        <p className="text-base" style={{ color: "var(--text-secondary)" }}>
          বাংলা বর্ণমালায় মোট ৫০টি বর্ণ রয়েছে। এর মধ্যে স্বরবর্ণ ১১টি এবং ব্যঞ্জনবর্ণ ৩৯টি।
          বাংলা বর্ণমালায় অর্ধমাত্রার বর্ণ ৮টি (ঋ, খ, গ, ণ, থ, ধ, প, শ) এবং মাত্রাহীন বর্ণ ১০টি।
        </p>
        <div
          className="rounded-r-md border border-l-4 px-4 py-3 text-base"
          style={{
            backgroundColor: "var(--answer-bg)",
            borderColor: "var(--border-subtle)",
            borderLeftColor: "var(--answer-border)",
            color: "var(--answer-text)",
          }}
        >
          <strong>উদাহরণ (গাইড বক্স):</strong> প্রশ্ন, অপশন, উত্তর এবং ব্যাখ্যা পড়তে এখন কেমন লাগছে তা এখান থেকেই যাচাই করে নিতে পারেন।
        </div>
      </section>
    </div>
  );
}

export function SettingsClient({ initialProgress }: { initialProgress: ProgressData }) {
  return (
    <>
      <SettingsContent />
    </>
  );
}
