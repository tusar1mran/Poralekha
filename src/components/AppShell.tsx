"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Check,
  Database,
  Filter,
  Landmark,
  Moon,
  Settings,
  Sun,
  Type,
  X,
} from "lucide-react";
import type { ProgressData, UserSettings } from "@/lib/types";

interface ToastItem {
  id: string;
  message: string;
  actionLabel?: string;
  onAction?: () => void;
}

interface AppContextValue {
  settings: UserSettings;
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  showToast: (message: string, actionLabel?: string, onAction?: () => void) => void;
}

const DEFAULT_SETTINGS: UserSettings = {
  theme: "light",
  fontSize: "md",
  fontFamily: "noto-serif",
  layoutWidth: "comfortable",
  dashboardLayout: "grid",
  optionColumns: 2,
  showAnswersByDefault: true,
  autoMarkAsRead: true,
};

const AppContext = createContext<AppContextValue>({
  settings: DEFAULT_SETTINGS,
  updateSettings: async () => {},
  showToast: () => {},
});

export function useAppShell() {
  return useContext(AppContext);
}

export function AppShell({
  children,
  initialSettings,
}: {
  children: React.ReactNode;
  initialSettings?: UserSettings;
}) {
  const pathname = usePathname();
  const [settings, setSettings] = useState<UserSettings>(initialSettings ?? DEFAULT_SETTINGS);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    if (initialSettings) {
      setSettings(initialSettings);
      return;
    }
    fetch("/api/progress", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { progress?: ProgressData } | null) => {
        if (data?.progress?.settings) {
          setSettings(data.progress.settings);
        }
      })
      .catch(() => undefined);
  }, [initialSettings]);

  useEffect(() => {
    const html = document.documentElement;
    html.setAttribute("data-theme", settings.theme);
    html.setAttribute("data-font-size", settings.fontSize);
    html.setAttribute("data-font", settings.fontFamily || "noto-serif");
    html.setAttribute("data-layout", settings.layoutWidth || "comfortable");
  }, [settings.theme, settings.fontSize, settings.fontFamily, settings.layoutWidth]);

  const showToast = useCallback(
    (message: string, actionLabel?: string, onAction?: () => void) => {
      const id = `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev, { id, message, actionLabel, onAction }]);
      setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 6000);
    },
    []
  );

  const updateSettings = useCallback(async (patch: Partial<UserSettings>) => {
    setSettings((prev) => ({ ...prev, ...patch }));
    try {
      const res = await fetch("/api/progress", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "updateSettings", settings: patch }),
      });
      if (res.ok) {
        const data = (await res.json()) as { progress: ProgressData };
        if (data.progress?.settings) {
          setSettings(data.progress.settings);
        }
      }
    } catch {
      // keep optimistic UI update
    }
  }, []);

  const cycleTheme = () => {
    const order: UserSettings["theme"][] = ["light", "sepia", "dark"];
    const next = order[(order.indexOf(settings.theme) + 1) % order.length];
    void updateSettings({ theme: next });
  };

  const cycleFontSize = () => {
    const order: UserSettings["fontSize"][] = ["sm", "md", "lg", "xl"];
    const next = order[(order.indexOf(settings.fontSize) + 1) % order.length];
    void updateSettings({ fontSize: next });
  };

  const themeLabel =
    settings.theme === "light" ? "কাগজ" : settings.theme === "sepia" ? "সেপিয়া" : "ডার্ক";
  const fontLabel =
    settings.fontSize === "sm"
      ? "A-"
      : settings.fontSize === "md"
      ? "A"
      : settings.fontSize === "lg"
      ? "A+"
      : "A++";

  const navLinks = [
    {
      href: "/",
      label: "ড্যাশবোর্ড (২৪ সপ্তাহ)",
      icon: BookOpen,
      active:
        pathname === "/" ||
        pathname.startsWith("/week") ||
        pathname.startsWith("/analysis"),
    },
    {
      href: "/bank",
      label: "ব্যাংক প্রস্তুতি",
      icon: Landmark,
      active: pathname.startsWith("/bank"),
    },
    {
      href: "/questions",
      label: "প্রশ্নব্যাংক ও ফিল্টার",
      icon: Filter,
      active: pathname.startsWith("/questions"),
    },
    {
      href: "/manage",
      label: "ডাটা ও প্রম্পট",
      icon: Database,
      active: pathname.startsWith("/manage"),
    },
    {
      href: "/settings",
      label: "সেটিংস",
      icon: Settings,
      active: pathname.startsWith("/settings"),
    },
  ];

  return (
    <AppContext.Provider value={{ settings, updateSettings, showToast }}>
      <div className="min-h-screen flex flex-col">
        <header
          className="no-print sticky top-0 z-40 border-b-2"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div
            className="mx-auto px-4 sm:px-6 min-h-16 py-2 flex items-center justify-between gap-4"
            style={{ maxWidth: "var(--shell-max-width, 72rem)" }}
          >
            <Link href="/" className="shrink-0 leading-normal">
              <div className="font-bold text-xl" style={{ color: "var(--accent-text)" }}>
                পড়ালেখা
              </div>
              <div className="text-xs hidden sm:block" style={{ color: "var(--text-muted)" }}>
                সরকারি চাকরি ও ব্যাংক প্রস্তুতি
              </div>
            </Link>

            <nav className="hidden md:flex items-center gap-5">
              {navLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex items-center gap-1.5 py-2 text-sm border-b-2 transition-colors"
                    style={
                      item.active
                        ? {
                            borderColor: "var(--accent)",
                            color: "var(--accent-text)",
                            fontWeight: 700,
                          }
                        : {
                            borderColor: "transparent",
                            color: "var(--text-secondary)",
                            fontWeight: 500,
                          }
                    }
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => updateSettings({ autoMarkAsRead: !settings.autoMarkAsRead })}
                title="পড়া শেষ হলে অটো-মার্ক অন/অফ করুন"
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium cursor-pointer"
                style={{
                  borderColor: settings.autoMarkAsRead ? "var(--accent)" : "var(--border-subtle)",
                  backgroundColor: settings.autoMarkAsRead
                    ? "var(--accent-soft)"
                    : "var(--bg-surface-alt)",
                  color: settings.autoMarkAsRead ? "var(--accent-text)" : "var(--text-secondary)",
                }}
              >
                <Check className="w-3.5 h-3.5" />
                <span>অটো-রিড: {settings.autoMarkAsRead ? "চালু" : "বন্ধ"}</span>
              </button>

              <button
                type="button"
                onClick={cycleFontSize}
                title="ফন্টের আকার পরিবর্তন করুন"
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border text-xs font-semibold cursor-pointer"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-surface-alt)",
                  color: "var(--text-primary)",
                }}
              >
                <Type className="w-3.5 h-3.5" />
                <span>{fontLabel}</span>
              </button>

              <button
                type="button"
                onClick={cycleTheme}
                title="পড়ার থিম পরিবর্তন (কাগজ / সেপিয়া / ডার্ক)"
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium cursor-pointer"
                style={{
                  borderColor: "var(--border-subtle)",
                  backgroundColor: "var(--bg-surface-alt)",
                  color: "var(--text-primary)",
                }}
              >
                {settings.theme === "dark" ? (
                  <Moon className="w-3.5 h-3.5" />
                ) : (
                  <Sun className="w-3.5 h-3.5" />
                )}
                <span>{themeLabel}</span>
              </button>
            </div>
          </div>

          {/* Mobile navigation bar */}
          <div
            className="md:hidden border-t px-2 py-1.5 flex items-center justify-between gap-1 overflow-x-auto whitespace-nowrap"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            {navLinks.map((item) => {
              const Icon = item.icon;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 text-xs border-b-2"
                  style={
                    item.active
                      ? {
                          borderColor: "var(--accent)",
                          color: "var(--accent-text)",
                          fontWeight: 700,
                        }
                      : {
                          borderColor: "transparent",
                          color: "var(--text-secondary)",
                          fontWeight: 500,
                        }
                  }
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{item.label.split(" ")[0]}</span>
                </Link>
              );
            })}
          </div>
        </header>

        <main
          className="flex-1 w-full mx-auto px-4 sm:px-6 py-6 sm:py-8"
          style={{ maxWidth: "var(--shell-max-width, 72rem)" }}
        >
          {children}
        </main>

        {/* Toast stack */}
        <div className="no-print fixed bottom-5 right-5 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className="pointer-events-auto rounded-md border shadow-md px-4 py-3 flex items-center justify-between gap-3 text-sm"
              style={{
                backgroundColor: "var(--bg-elevated)",
                borderColor: "var(--border-strong)",
                color: "var(--text-primary)",
              }}
            >
              <span>{toast.message}</span>
              <div className="flex items-center gap-2 shrink-0">
                {toast.actionLabel && toast.onAction && (
                  <button
                    type="button"
                    onClick={() => {
                      toast.onAction?.();
                      setToasts((prev) => prev.filter((t) => t.id !== toast.id));
                    }}
                    className="px-2.5 py-1 rounded-md text-xs font-semibold text-white cursor-pointer"
                    style={{ backgroundColor: "var(--accent)" }}
                  >
                    {toast.actionLabel}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setToasts((prev) => prev.filter((t) => t.id !== toast.id))}
                  className="p-1 rounded-md opacity-70 hover:opacity-100 cursor-pointer"
                  aria-label="বন্ধ করুন"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </AppContext.Provider>
  );
}
