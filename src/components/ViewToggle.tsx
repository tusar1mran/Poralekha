"use client";

import React, { useCallback, useEffect, useState } from "react";
import { LayoutGrid, List } from "lucide-react";

export type ViewMode = "grid" | "list";
const STORAGE_KEY = "poralekha_exam_view";

/** Grid/list preference, remembered per browser and shared by the exam screens. */
export function useViewMode(): [ViewMode, (mode: ViewMode) => void] {
  const [mode, setMode] = useState<ViewMode>("grid");

  useEffect(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved === "grid" || saved === "list") setMode(saved);
    } catch {
      // storage unavailable: keep default
    }
  }, []);

  const update = useCallback((next: ViewMode) => {
    setMode(next);
    try {
      localStorage.setItem(STORAGE_KEY, next);
    } catch {
      // ignore
    }
  }, []);

  return [mode, update];
}

export function ViewToggle({
  mode,
  onChange,
}: {
  mode: ViewMode;
  onChange: (mode: ViewMode) => void;
}) {
  const options: { key: ViewMode; label: string; Icon: typeof List }[] = [
    { key: "grid", label: "গ্রিড ভিউ", Icon: LayoutGrid },
    { key: "list", label: "লিস্ট ভিউ", Icon: List },
  ];
  return (
    <div
      role="group"
      aria-label="ভিউ পরিবর্তন"
      className="inline-flex rounded-lg border p-0.5"
      style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
    >
      {options.map(({ key, label, Icon }) => {
        const active = mode === key;
        return (
          <button
            key={key}
            type="button"
            onClick={() => onChange(key)}
            aria-pressed={active}
            title={label}
            aria-label={label}
            className="p-1.5 rounded-md cursor-pointer"
            style={{
              backgroundColor: active ? "var(--accent)" : "transparent",
              color: active ? "#fff" : "var(--text-secondary)",
            }}
          >
            <Icon className="w-4 h-4" />
          </button>
        );
      })}
    </div>
  );
}
