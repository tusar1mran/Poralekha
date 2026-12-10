"use client";

import React, { useEffect, useRef } from "react";
import { CheckCircle2 } from "lucide-react";
import { useAppShell } from "./AppShell";
import type { TopicProgressEntry } from "@/lib/types";

export function TopicReadObserver({
  topicKey,
  topicLabel,
  topicStatus,
  onAutoMark,
}: {
  topicKey: string;
  topicLabel: string;
  topicStatus?: TopicProgressEntry;
  onAutoMark: (topicKey: string) => Promise<void>;
}) {
  const { settings } = useAppShell();
  const sentinelRef = useRef<HTMLDivElement | null>(null);
  const mountedAtRef = useRef<number>(Date.now());
  const triggeredRef = useRef<boolean>(false);

  useEffect(() => {
    mountedAtRef.current = Date.now();
    triggeredRef.current = false;
  }, [topicKey]);

  useEffect(() => {
    if (!settings.autoMarkAsRead) return;
    if (topicStatus?.completed) return;
    if (topicStatus?.manuallyUnmarked) return;

    const el = sentinelRef.current;
    if (!el) return;

    let timer: ReturnType<typeof setTimeout> | null = null;

    const tryAutoMark = () => {
      if (triggeredRef.current) return;
      const elapsed = Date.now() - mountedAtRef.current;
      const remaining = Math.max(0, 3000 - elapsed);
      timer = setTimeout(() => {
        if (!triggeredRef.current) {
          triggeredRef.current = true;
          void onAutoMark(topicKey);
        }
      }, remaining);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          tryAutoMark();
        } else if (timer) {
          clearTimeout(timer);
          timer = null;
        }
      },
      { threshold: 0.4 }
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
      if (timer) clearTimeout(timer);
    };
  }, [
    topicKey,
    settings.autoMarkAsRead,
    topicStatus?.completed,
    topicStatus?.manuallyUnmarked,
    onAutoMark,
  ]);

  return (
    <div
      ref={sentinelRef}
      className="no-print mt-6 rounded-md border border-dashed p-4 text-center text-sm"
      style={{
        borderColor: topicStatus?.completed ? "var(--answer-border)" : "var(--border-strong)",
        backgroundColor: topicStatus?.completed ? "var(--answer-bg)" : "var(--bg-surface-alt)",
        color: topicStatus?.completed ? "var(--answer-text)" : "var(--text-muted)",
      }}
    >
      {topicStatus?.completed ? (
        <span className="inline-flex items-center gap-1.5 font-semibold">
          <CheckCircle2 className="w-4 h-4" />
          "{topicLabel}" টপিকটি পড়া সম্পন্ন হয়েছে {topicStatus.autoMarked ? "(অটো-মার্ক)" : "(ম্যানুয়াল)"}।
        </span>
      ) : topicStatus?.manuallyUnmarked ? (
        <span>আপনি এই টপিকটি ম্যানুয়ালি আনমার্ক করেছেন (আবার অটো-মার্ক হবে না; চাইলে উপরের বাটন থেকে Complete করতে পারবেন)।</span>
      ) : settings.autoMarkAsRead ? (
        <span>এই অংশের শেষ পর্যন্ত পড়লে টপিকটি অটোমেটিক "পড়া সম্পন্ন (Read)" হিসেবে মার্ক হবে।</span>
      ) : (
        <span>অটো-রিড বন্ধ আছে — পড়া শেষে উপরের "Mark as Complete" বাটনে ক্লিক করুন।</span>
      )}
    </div>
  );
}
