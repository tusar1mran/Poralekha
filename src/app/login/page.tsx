"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowRight, CheckCircle2, Cloud, LogOut, Settings } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AuthForm } from "@/components/AuthModal";
import { useAuth } from "@/components/AuthProvider";
import { useProgress } from "@/components/ProgressProvider";
import { toBanglaDigits } from "@/lib/format";

function LoginContent() {
  const { user, loading, logout } = useAuth();
  const { progress, syncStatus } = useProgress();
  const [imgError, setImgError] = useState(false);

  const completedTopics = Object.values(progress.topics).filter((t) => t?.completed).length;
  const completedBankModules = Object.values(progress.bankModules).filter(
    (m) => m?.completed
  ).length;

  return (
    <div className="mx-auto max-w-md py-4 sm:py-8">
      <div
        className="rounded-xl border p-6 sm:p-7 space-y-5 shadow-sm"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        {loading ? (
          <div className="py-10 text-center text-sm" style={{ color: "var(--text-muted)" }}>
            অ্যাকাউন্ট তথ্য লোড হচ্ছে...
          </div>
        ) : user ? (
          <div className="space-y-5">
            <div className="flex items-center gap-3.5">
              {user.photoURL && !imgError ? (
                <img
                  src={user.photoURL}
                  alt={user.displayName || "ব্যবহারকারী"}
                  referrerPolicy="no-referrer"
                  onError={() => setImgError(true)}
                  className="w-14 h-14 rounded-full object-cover border"
                  style={{ borderColor: "var(--border-strong)" }}
                />
              ) : (
                <div
                  className="w-14 h-14 rounded-full flex items-center justify-center text-xl font-bold text-white shrink-0"
                  style={{ backgroundColor: "var(--accent)" }}
                >
                  {(user.displayName || user.email || "U").slice(0, 1).toUpperCase()}
                </div>
              )}

              <div className="min-w-0">
                <div className="text-lg font-bold truncate">
                  {user.displayName || "পড়ালেখা শিক্ষার্থী"}
                </div>
                <div className="text-xs truncate" style={{ color: "var(--text-muted)" }}>
                  {user.email}
                </div>
                <div
                  className="inline-flex items-center gap-1 mt-1 px-2 py-0.5 rounded text-xs font-medium"
                  style={{
                    backgroundColor: "var(--answer-bg)",
                    color: "var(--answer-text)",
                  }}
                >
                  <Cloud className="w-3 h-3" />
                  <span>
                    {syncStatus === "saving"
                      ? "সিঙ্ক হচ্ছে..."
                      : syncStatus === "error"
                      ? "সিঙ্ক সমস্যা"
                      : "Firebase ক্লাউড সংযুক্ত"}
                  </span>
                </div>
              </div>
            </div>

            <div
              className="rounded-md border p-3.5 grid grid-cols-2 gap-3 text-center"
              style={{
                backgroundColor: "var(--bg-surface-alt)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div>
                <div className="text-xs" style={{ color: "var(--text-muted)" }}>
                  সাপ্তাহিক টপিক
                </div>
                <div className="text-lg font-bold" style={{ color: "var(--accent-text)" }}>
                  {toBanglaDigits(completedTopics)}টি সম্পন্ন
                </div>
              </div>
              <div>
                <div className="text-xs" style={{ color: "var(--text-muted)" }}>
                  ব্যাংক মডিউল
                </div>
                <div className="text-lg font-bold" style={{ color: "var(--accent-text)" }}>
                  {toBanglaDigits(completedBankModules)}টি সম্পন্ন
                </div>
              </div>
            </div>

            <div className="space-y-2.5">
              <Link
                href="/"
                className="w-full py-2.5 px-4 rounded-md text-sm font-semibold text-white flex items-center justify-center gap-2"
                style={{ backgroundColor: "var(--accent)" }}
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>ড্যাশবোর্ডে যান</span>
                <ArrowRight className="w-4 h-4" />
              </Link>

              <Link
                href="/settings"
                className="w-full py-2.5 px-4 rounded-md border text-sm font-semibold flex items-center justify-center gap-2"
                style={{
                  backgroundColor: "var(--bg-surface-alt)",
                  borderColor: "var(--border-subtle)",
                }}
              >
                <Settings className="w-4 h-4" />
                <span>সেটিংস ও সিঙ্ক অপশন</span>
              </Link>

              <button
                type="button"
                onClick={() => void logout()}
                className="w-full py-2.5 px-4 rounded-md border text-sm font-semibold flex items-center justify-center gap-2 cursor-pointer"
                style={{
                  backgroundColor: "var(--highlight-bg)",
                  borderColor: "var(--highlight-border)",
                  color: "var(--highlight-text)",
                }}
              >
                <LogOut className="w-4 h-4" />
                <span>লগআউট করুন</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="space-y-1">
              <h1 className="text-xl font-bold" style={{ color: "var(--accent-text)" }}>
                অ্যাকাউন্ট লগইন / সাইন আপ
              </h1>
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                সাপ্তাহিক লেসন, ব্যাংক মডিউল, মডেল টেস্ট ও বুকমার্ক যেকোনো ডিভাইস থেকে পেতে লগইন করুন।
              </p>
            </div>
            <AuthForm />
          </>
        )}
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <AppShell>
      <LoginContent />
    </AppShell>
  );
}
