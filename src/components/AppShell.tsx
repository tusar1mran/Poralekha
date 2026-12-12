"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BookOpen,
  Check,
  ChevronDown,
  Cloud,
  CloudOff,
  ClipboardCheck,
  CloudUpload,
  Database,
  Filter,
  Landmark,
  Loader2,
  LogIn,
  LogOut,
  MoreHorizontal,
  Moon,
  Settings,
  ShieldCheck,
  SlidersHorizontal,
  Sun,
  Type,
  X,
} from "lucide-react";
import { useAuth } from "./AuthProvider";
import { useProgress } from "./ProgressProvider";
import { PwaManager } from "./PwaManager";
import { toBanglaDigits } from "@/lib/format";
import { DEFAULT_SETTINGS } from "@/lib/progress-utils";
import type { UserSettings } from "@/lib/types";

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
}: {
  children: React.ReactNode;
  initialSettings?: UserSettings;
}) {
  const pathname = usePathname();
  const { user, loading: authLoading, isAdmin, openAuthModal, logout } = useAuth();
  const {
    progress,
    syncStatus,
    hasUnsyncedLocalProgress,
    dispatchProgress,
    syncLocalProgressToCloud,
    dismissLocalSyncPrompt,
  } = useProgress();

  const settings = progress.settings;
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [menuOpen, setMenuOpen] = useState(false);
  const [imgError, setImgError] = useState(false);
  const [syncingLocal, setSyncingLocal] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [displayOpen, setDisplayOpen] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const moreRef = useRef<HTMLDivElement | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);
  const displayRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setImgError(false);
    setMenuOpen(false);
  }, [user?.uid, user?.photoURL]);

  // Close every header dropdown when navigating to another page.
  useEffect(() => {
    setMenuOpen(false);
    setMoreOpen(false);
    setDisplayOpen(false);
    setSheetOpen(false);
  }, [pathname]);

  // One outside-click / Escape handler for the account, "more" and display dropdowns.
  useEffect(() => {
    if (!menuOpen && !moreOpen && !displayOpen) return;
    const onPointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (menuRef.current && !menuRef.current.contains(target)) setMenuOpen(false);
      if (moreRef.current && !moreRef.current.contains(target)) setMoreOpen(false);
      if (displayRef.current && !displayRef.current.contains(target)) setDisplayOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setMoreOpen(false);
        setDisplayOpen(false);
      }
    };
    document.addEventListener("mousedown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [menuOpen, moreOpen, displayOpen]);

  // Publish the sticky header height so sticky bars below it (exam timer) never hide behind it.
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const publish = () =>
      document.documentElement.style.setProperty("--header-h", `${el.offsetHeight}px`);
    publish();
    const observer = new ResizeObserver(publish);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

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

  const updateSettings = useCallback(
    async (patch: Partial<UserSettings>) => {
      try {
        await dispatchProgress({ action: "updateSettings", settings: patch });
      } catch {
        // optimistic update remains in UI
      }
    },
    [dispatchProgress]
  );

  const handleSyncLocalToCloud = async () => {
    setSyncingLocal(true);
    try {
      await syncLocalProgressToCloud();
      setMenuOpen(false);
      showToast("লোকাল প্রগ্রেস আপনার ক্লাউড অ্যাকাউন্টে সিঙ্ক হয়েছে!");
    } catch {
      showToast("লোকাল প্রগ্রেস সিঙ্ক করা যায়নি। আবার চেষ্টা করুন।");
    } finally {
      setSyncingLocal(false);
    }
  };

  const handleLogout = async () => {
    setMenuOpen(false);
    try {
      await logout();
      showToast("সফলভাবে লগআউট হয়েছেন।");
    } catch {
      showToast("লগআউট করতে সমস্যা হয়েছে।");
    }
  };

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

  const completedTopicCount = Object.values(progress.topics).filter((t) => t?.completed).length;
  const completedBankCount = Object.values(progress.bankModules).filter(
    (m) => m?.completed
  ).length;
  const bookmarkCount = progress.bookmarks.length;

  const displayName = user?.displayName || user?.email?.split("@")[0] || "শিক্ষার্থী";
  const shortName = displayName.split(" ")[0];
  const avatarInitial = displayName.slice(0, 1).toUpperCase();

  const syncStatusLabel =
    syncStatus === "saving"
      ? "সেভ হচ্ছে..."
      : syncStatus === "error"
      ? "সিঙ্ক এরর"
      : syncStatus === "offline"
      ? "অফলাইন — অনলাইন হলে সিঙ্ক হবে"
      : "ক্লাউড সিঙ্কড (Firebase)";

  const navLinks = [
    {
      href: "/",
      label: "ড্যাশবোর্ড",
      title: "ড্যাশবোর্ড (২৪ সপ্তাহ)",
      primary: true,
      icon: BookOpen,
      active:
        pathname === "/" ||
        pathname.startsWith("/week") ||
        pathname.startsWith("/analysis"),
    },
    {
      href: "/bank",
      label: "ব্যাংক",
      title: "ব্যাংক প্রস্তুতি",
      primary: true,
      icon: Landmark,
      active: pathname.startsWith("/bank"),
    },
    {
      href: "/questions",
      label: "প্রশ্নব্যাংক",
      title: "প্রশ্নব্যাংক ও ফিল্টার",
      primary: true,
      icon: Filter,
      active: pathname.startsWith("/questions"),
    },
    {
      href: "/exam",
      label: "পরীক্ষা",
      title: "কাস্টম মডেল টেস্ট",
      primary: true,
      icon: ClipboardCheck,
      active: pathname.startsWith("/exam"),
    },
    {
      href: "/manage",
      label: "ডাটা ও প্রম্পট",
      title: "ডাটা ও প্রম্পট",
      primary: false,
      icon: Database,
      active: pathname.startsWith("/manage"),
    },
    {
      href: "/settings",
      label: "সেটিংস",
      title: "সেটিংস",
      primary: false,
      icon: Settings,
      active: pathname.startsWith("/settings"),
    },
  ];
  if (isAdmin) {
    navLinks.push({
      href: "/admin",
      label: "অ্যাডমিন",
      title: "অ্যাডমিন ড্যাশবোর্ড",
      primary: false,
      icon: ShieldCheck,
      active: pathname.startsWith("/admin"),
    });
  }
  const primaryLinks = navLinks.filter((item) => item.primary);
  const moreLinks = navLinks.filter((item) => !item.primary);
  const moreActive = moreLinks.some((item) => item.active);

  return (
    <AppContext.Provider value={{ settings, updateSettings, showToast }}>
      <div className="min-h-screen flex flex-col">
        <header
          ref={headerRef}
          className="no-print sticky top-0 z-40 border-b-2"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <div
            className="mx-auto px-4 sm:px-6 min-h-16 py-2 flex items-center justify-between gap-3"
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

            <nav className="hidden md:flex items-center gap-4 lg:gap-5">
              {primaryLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    title={item.title}
                    className="flex items-center gap-1.5 py-2 text-sm border-b-2 transition-colors whitespace-nowrap"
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

              <div className="relative" ref={moreRef}>
                <button
                  type="button"
                  onClick={() => setMoreOpen((prev) => !prev)}
                  aria-haspopup="menu"
                  aria-expanded={moreOpen}
                  className="flex items-center gap-1.5 py-2 text-sm border-b-2 transition-colors whitespace-nowrap cursor-pointer"
                  style={
                    moreActive || moreOpen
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
                  <MoreHorizontal className="w-4 h-4" />
                  <span>আরও</span>
                  <ChevronDown className="w-3 h-3 opacity-70" />
                </button>

                {moreOpen && (
                  <div
                    role="menu"
                    className="absolute left-0 mt-2 w-52 rounded-lg border shadow-lg p-1.5 space-y-0.5 z-50"
                    style={{
                      backgroundColor: "var(--bg-elevated)",
                      borderColor: "var(--border-strong)",
                      color: "var(--text-primary)",
                    }}
                  >
                    {moreLinks.map((item) => {
                      const Icon = item.icon;
                      return (
                        <Link
                          key={item.href}
                          href={item.href}
                          role="menuitem"
                          onClick={() => setMoreOpen(false)}
                          className="flex items-center gap-2 px-2.5 py-2 rounded-md text-sm hover:opacity-80"
                          style={{
                            backgroundColor: item.active ? "var(--accent-soft)" : "transparent",
                            color: item.active ? "var(--accent-text)" : "var(--text-primary)",
                            fontWeight: item.active ? 700 : 500,
                          }}
                        >
                          <Icon className="w-4 h-4" />
                          <span>{item.title}</span>
                        </Link>
                      );
                    })}
                  </div>
                )}
              </div>
            </nav>

            <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
              {/* Display controls: auto-read, font size, theme */}
              <div className="sm:relative" ref={displayRef}>
                <button
                  type="button"
                  onClick={() => setDisplayOpen((prev) => !prev)}
                  aria-haspopup="menu"
                  aria-expanded={displayOpen}
                  title="ডিসপ্লে সেটিংস (থিম, ফন্ট, অটো-রিড)"
                  className="inline-flex items-center justify-center gap-1.5 min-h-9 min-w-9 px-2 sm:px-2.5 py-1.5 rounded-md border text-xs font-medium cursor-pointer"
                  style={{
                    borderColor: displayOpen ? "var(--accent)" : "var(--border-subtle)",
                    backgroundColor: displayOpen ? "var(--accent-soft)" : "var(--bg-surface-alt)",
                    color: "var(--text-primary)",
                  }}
                >
                  <SlidersHorizontal className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">ডিসপ্লে</span>
                  <ChevronDown className="w-3 h-3 opacity-70" />
                </button>

                {displayOpen && (
                  <div
                    role="menu"
                    className="fixed left-3 right-3 top-[4.25rem] sm:absolute sm:left-auto sm:right-0 sm:top-auto sm:mt-2 sm:w-64 rounded-lg border shadow-lg p-2 space-y-1.5 z-50"
                    style={{
                      backgroundColor: "var(--bg-elevated)",
                      borderColor: "var(--border-strong)",
                      color: "var(--text-primary)",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => updateSettings({ autoMarkAsRead: !settings.autoMarkAsRead })}
                      title="পড়া শেষ হলে অটো-মার্ক অন/অফ করুন"
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-xs font-medium cursor-pointer"
                      style={{
                        backgroundColor: settings.autoMarkAsRead
                          ? "var(--accent-soft)"
                          : "var(--bg-surface-alt)",
                        color: settings.autoMarkAsRead
                          ? "var(--accent-text)"
                          : "var(--text-secondary)",
                      }}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5" />
                        অটো-রিড
                      </span>
                      <span className="font-semibold">{settings.autoMarkAsRead ? "চালু" : "বন্ধ"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={cycleFontSize}
                      title="ফন্টের আকার পরিবর্তন করুন"
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-xs font-medium cursor-pointer"
                      style={{ backgroundColor: "var(--bg-surface-alt)", color: "var(--text-primary)" }}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Type className="w-3.5 h-3.5" />
                        ফন্টের আকার
                      </span>
                      <span className="font-semibold">{fontLabel}</span>
                    </button>

                    <button
                      type="button"
                      onClick={cycleTheme}
                      title="পড়ার থিম পরিবর্তন (কাগজ / সেপিয়া / ডার্ক)"
                      className="w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-md text-xs font-medium cursor-pointer"
                      style={{ backgroundColor: "var(--bg-surface-alt)", color: "var(--text-primary)" }}
                    >
                      <span className="inline-flex items-center gap-1.5">
                        {settings.theme === "dark" ? (
                          <Moon className="w-3.5 h-3.5" />
                        ) : (
                          <Sun className="w-3.5 h-3.5" />
                        )}
                        থিম
                      </span>
                      <span className="font-semibold">{themeLabel}</span>
                    </button>
                  </div>
                )}
              </div>


              {/* Auth Control */}
              {authLoading ? (
                <div
                  className="h-8 w-20 rounded-md border animate-pulse"
                  style={{
                    borderColor: "var(--border-subtle)",
                    backgroundColor: "var(--bg-surface-alt)",
                  }}
                />
              ) : !user ? (
                <button
                  type="button"
                  onClick={() => openAuthModal("login")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-semibold text-white cursor-pointer"
                  style={{ backgroundColor: "var(--accent)" }}
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>লগইন</span>
                </button>
              ) : (
                <div className="relative" ref={menuRef}>
                  <button
                    type="button"
                    onClick={() => setMenuOpen((prev) => !prev)}
                    className="inline-flex items-center gap-1.5 pl-1.5 pr-2 py-1 rounded-full border text-xs font-semibold cursor-pointer"
                    style={{
                      borderColor: menuOpen ? "var(--accent)" : "var(--border-subtle)",
                      backgroundColor: menuOpen ? "var(--accent-soft)" : "var(--bg-surface-alt)",
                      color: "var(--text-primary)",
                    }}
                    title={`${displayName} (${syncStatusLabel})`}
                  >
                    {user.photoURL && !imgError ? (
                      <img
                        src={user.photoURL}
                        alt={displayName}
                        referrerPolicy="no-referrer"
                        onError={() => setImgError(true)}
                        className="w-6 h-6 rounded-full object-cover shrink-0"
                      />
                    ) : (
                      <span
                        className="w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-bold text-white shrink-0"
                        style={{ backgroundColor: "var(--accent)" }}
                      >
                        {avatarInitial}
                      </span>
                    )}

                    <span className="hidden sm:inline max-w-[90px] truncate">{shortName}</span>

                    {syncStatus === "saving" ? (
                      <Loader2
                        className="w-3.5 h-3.5 animate-spin shrink-0"
                        style={{ color: "var(--accent-text)" }}
                      />
                    ) : (syncStatus === "error" || syncStatus === "offline") ? (
                      <CloudOff
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: "var(--highlight-text)" }}
                      />
                    ) : (
                      <Cloud
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: "var(--answer-text)" }}
                      />
                    )}

                    <ChevronDown className="w-3 h-3 opacity-70 shrink-0" />
                  </button>

                  {menuOpen && (
                    <div
                      className="absolute right-0 mt-2 w-72 max-w-[calc(100vw-1.5rem)] rounded-lg border shadow-lg p-3.5 space-y-3 z-50"
                      style={{
                        backgroundColor: "var(--bg-elevated)",
                        borderColor: "var(--border-strong)",
                        color: "var(--text-primary)",
                      }}
                    >
                      <div
                        className="border-b pb-2.5 space-y-1"
                        style={{ borderColor: "var(--border-subtle)" }}
                      >
                        <div className="font-bold text-sm truncate">{displayName}</div>
                        {user.email && (
                          <div
                            className="text-xs truncate"
                            style={{ color: "var(--text-muted)" }}
                          >
                            {user.email}
                          </div>
                        )}
                        <div
                          className="inline-flex items-center gap-1.5 text-[11px] font-semibold px-2 py-0.5 rounded"
                          style={{
                            backgroundColor:
                              syncStatus === "error" || syncStatus === "offline"
                                ? "var(--highlight-bg)"
                                : "var(--answer-bg)",
                            color:
                              syncStatus === "error" || syncStatus === "offline"
                                ? "var(--highlight-text)"
                                : "var(--answer-text)",
                          }}
                        >
                          {syncStatus === "saving" ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (syncStatus === "error" || syncStatus === "offline") ? (
                            <CloudOff className="w-3 h-3" />
                          ) : (
                            <Cloud className="w-3 h-3" />
                          )}
                          <span>{syncStatusLabel}</span>
                        </div>
                      </div>

                      <div
                        className="grid grid-cols-3 gap-2 rounded-md border p-2 text-center text-xs"
                        style={{
                          backgroundColor: "var(--bg-surface-alt)",
                          borderColor: "var(--border-subtle)",
                        }}
                      >
                        <div>
                          <div className="font-bold" style={{ color: "var(--accent-text)" }}>
                            {toBanglaDigits(completedTopicCount)}
                          </div>
                          <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                            টপিক
                          </div>
                        </div>
                        <div>
                          <div className="font-bold" style={{ color: "var(--accent-text)" }}>
                            {toBanglaDigits(completedBankCount)}
                          </div>
                          <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                            ব্যাংক
                          </div>
                        </div>
                        <div>
                          <div className="font-bold" style={{ color: "var(--accent-text)" }}>
                            {toBanglaDigits(bookmarkCount)}
                          </div>
                          <div className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                            বুকমার্ক
                          </div>
                        </div>
                      </div>

                      {hasUnsyncedLocalProgress && (
                        <button
                          type="button"
                          disabled={syncingLocal}
                          onClick={handleSyncLocalToCloud}
                          className="w-full py-2 px-3 rounded-md text-xs font-semibold text-white flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60"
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

                      <div className="space-y-1">
                        <Link
                          href="/settings"
                          onClick={() => setMenuOpen(false)}
                          className="w-full px-2.5 py-2 rounded-md text-xs font-semibold flex items-center gap-2 hover:opacity-80"
                          style={{ backgroundColor: "var(--bg-surface-alt)" }}
                        >
                          <Settings className="w-3.5 h-3.5" />
                          <span>সেটিংস ও অ্যাকাউন্ট</span>
                        </Link>
                        <button
                          type="button"
                          onClick={handleLogout}
                          className="w-full px-2.5 py-2 rounded-md text-xs font-semibold flex items-center gap-2 cursor-pointer"
                          style={{
                            backgroundColor: "var(--highlight-bg)",
                            color: "var(--highlight-text)",
                          }}
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>লগআউট</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

        </header>

        <PwaManager showToast={showToast} />

        <main
          className="flex-1 w-full mx-auto px-4 sm:px-6 pt-5 sm:py-8 pb-[calc(5.5rem+env(safe-area-inset-bottom))] md:pb-8"
          style={{ maxWidth: "var(--shell-max-width, 72rem)" }}
        >
          {user && hasUnsyncedLocalProgress && (
            <div
              className="no-print mb-5 rounded-lg border px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-sm"
              style={{
                backgroundColor: "var(--accent-soft)",
                borderColor: "var(--accent)",
                color: "var(--text-primary)",
              }}
            >
              <div className="flex items-start sm:items-center gap-2.5">
                <CloudUpload
                  className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0"
                  style={{ color: "var(--accent-text)" }}
                />
                <span className="text-xs sm:text-sm font-medium">
                  এই ব্রাউজারে লগইন করার আগের কিছু লোকাল প্রগ্রেস পাওয়া গেছে। আপনার Firebase
                  অ্যাকাউন্টে যোগ করতে চান?
                </span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  disabled={syncingLocal}
                  onClick={handleSyncLocalToCloud}
                  className="px-3 py-1.5 rounded-md text-xs font-semibold text-white cursor-pointer disabled:opacity-60"
                  style={{ backgroundColor: "var(--accent)" }}
                >
                  {syncingLocal ? "সিঙ্ক হচ্ছে..." : "লোকাল প্রগ্রেস ক্লাউডে সিঙ্ক করুন"}
                </button>
                <button
                  type="button"
                  onClick={dismissLocalSyncPrompt}
                  className="px-2.5 py-1.5 rounded-md border text-xs font-medium cursor-pointer"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                  }}
                >
                  বাদ দিন
                </button>
              </div>
            </div>
          )}

          {children}
        </main>

        {/* Mobile bottom navigation: Material 3 style navigation bar */}
        <nav
          aria-label="প্রধান নেভিগেশন"
          className="no-print md:hidden fixed bottom-0 inset-x-0 z-40 rounded-t-[28px] border-x border-t"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
            paddingBottom: "env(safe-area-inset-bottom)",
            boxShadow: "0 -4px 20px rgba(0,0,0,0.10)",
          }}
        >
          <div className="grid grid-cols-5 h-16 px-2 pt-1">
            {[
              ...primaryLinks.map((item) => ({
                key: item.href,
                label: item.label,
                Icon: item.icon,
                active: item.active,
                href: item.href as string | null,
              })),
              {
                key: "more",
                label: "আরও",
                Icon: MoreHorizontal,
                active: moreActive || sheetOpen,
                href: null as string | null,
              },
            ].map(({ key, label, Icon, active, href }) => {
              const inner = (
                <>
                  <span className="relative flex items-center justify-center w-16 h-8">
                    {/* active indicator pill: grows from the centre */}
                    <span
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full transition-all duration-300 ease-out group-active:opacity-100"
                      style={{
                        backgroundColor: active ? "var(--accent-soft)" : "var(--border-subtle)",
                        opacity: active ? 1 : 0,
                        transform: active ? "scaleX(1)" : "scaleX(0.4)",
                      }}
                    />
                    <Icon
                      className="relative w-6 h-6 transition-colors duration-200"
                      strokeWidth={active ? 2.4 : 1.9}
                      style={{ color: active ? "var(--accent-text)" : "var(--text-secondary)" }}
                    />
                  </span>
                  <span
                    className="mt-1 text-xs leading-none truncate max-w-full px-0.5 transition-colors duration-200"
                    style={{
                      color: active ? "var(--accent-text)" : "var(--text-secondary)",
                      fontWeight: active ? 700 : 500,
                    }}
                  >
                    {label}
                  </span>
                </>
              );
              const cls =
                "group flex flex-col items-center justify-center min-w-0 select-none [-webkit-tap-highlight-color:transparent]";
              return href ? (
                <Link
                  key={key}
                  href={href}
                  aria-current={active ? "page" : undefined}
                  className={cls}
                >
                  {inner}
                </Link>
              ) : (
                <button
                  key={key}
                  type="button"
                  onClick={() => setSheetOpen((v) => !v)}
                  aria-expanded={sheetOpen}
                  aria-label="আরও মেনু"
                  className={`${cls} cursor-pointer`}
                >
                  {inner}
                </button>
              );
            })}
          </div>
        </nav>

        {sheetOpen && (
          <div className="no-print md:hidden fixed inset-0 z-[39]" onClick={() => setSheetOpen(false)}>
            <div className="absolute inset-0 bg-black/40" />
            <div
              role="dialog"
              aria-label="আরও"
              onClick={(e) => e.stopPropagation()}
              className="absolute inset-x-0 bottom-0 rounded-t-[28px] border-t p-4 space-y-1 shadow-2xl"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
                paddingBottom: "calc(5rem + env(safe-area-inset-bottom))",
                animation: "sheet-up 0.22s ease-out",
              }}
            >
              <div
                className="mx-auto mb-2 h-1 w-10 rounded-full"
                style={{ backgroundColor: "var(--border-strong)" }}
              />
              {moreLinks.map((item) => {
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className="flex items-center gap-4 rounded-full px-4 py-3.5 text-sm"
                    style={{
                      backgroundColor: item.active ? "var(--accent-soft)" : "transparent",
                      color: item.active ? "var(--accent-text)" : "var(--text-primary)",
                      fontWeight: item.active ? 700 : 500,
                    }}
                  >
                    <Icon className="w-5 h-5" />
                    <span>{item.title}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Toast stack */}
        <div className="no-print fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] md:bottom-5 left-4 right-4 sm:left-auto sm:right-5 z-50 flex flex-col gap-2 sm:max-w-sm sm:w-full pointer-events-none">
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
