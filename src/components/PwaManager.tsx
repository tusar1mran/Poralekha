"use client";

import { Download, Share, WifiOff, X } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { useProgress } from "./ProgressProvider";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
}

type ShowToast = (message: string, actionLabel?: string, onAction?: () => void) => void;

const INSTALL_DISMISSED_KEY = "poralekha_install_dismissed_at";
const PRECACHE_AT_KEY = "poralekha_precache_at";
const INSTALL_SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;
const PRECACHE_REFRESH_MS = 24 * 60 * 60 * 1000;
const INSTALL_PROMPT_DELAY_MS = 1500;

function isStandalone(): boolean {
  if (typeof window === "undefined") return false;
  const nav = window.navigator as Navigator & { standalone?: boolean };
  return window.matchMedia("(display-mode: standalone)").matches || nav.standalone === true;
}

function isIosSafari(): boolean {
  if (typeof window === "undefined") return false;
  const ua = window.navigator.userAgent;
  const isIos = /iphone|ipad|ipod/i.test(ua);
  const isWebkitSafari = /safari/i.test(ua) && !/crios|fxios|edgios|opios/i.test(ua);
  return isIos && isWebkitSafari;
}

function wasRecentlyDismissed(): boolean {
  try {
    const raw = window.localStorage.getItem(INSTALL_DISMISSED_KEY);
    return raw ? Date.now() - Number(raw) < INSTALL_SNOOZE_MS : false;
  } catch {
    return false;
  }
}

function rememberDismissal(): void {
  try {
    window.localStorage.setItem(INSTALL_DISMISSED_KEY, String(Date.now()));
  } catch {
    // storage unavailable: the banner may show again next visit
  }
}

/**
 * PWA glue: registers the service worker, asks the browser to keep the lecture pages
 * offline, shows the install prompt on app open, and reports offline / back-online state.
 * Offline progress itself is handled by ProgressProvider (localStorage / Firestore queue).
 */
export function PwaManager({ showToast }: { showToast: ShowToast }) {
  const { syncStatus } = useProgress();
  const [online, setOnline] = useState(true);
  const [installEvent, setInstallEvent] = useState<BeforeInstallPromptEvent | null>(null);
  const [iosHint, setIosHint] = useState(false);
  const [bannerVisible, setBannerVisible] = useState(false);

  const showToastRef = useRef(showToast);
  useEffect(() => {
    showToastRef.current = showToast;
  }, [showToast]);

  // ---- Service worker + offline precache ----------------------------------------------
  const requestPrecache = useCallback(async (registration: ServiceWorkerRegistration) => {
    try {
      const last = Number(window.localStorage.getItem(PRECACHE_AT_KEY) ?? "0");
      if (Date.now() - last < PRECACHE_REFRESH_MS) return;
      const res = await fetch("/api/precache", { cache: "no-store" });
      if (!res.ok) return;
      const { urls } = (await res.json()) as { urls: string[] };
      const worker = registration.active;
      if (worker && Array.isArray(urls) && urls.length > 0) {
        worker.postMessage({ type: "PRECACHE", urls });
      }
    } catch {
      // offline or API unavailable: try again on the next visit
    }
  }, []);

  useEffect(() => {
    if (typeof window === "undefined" || !("serviceWorker" in navigator)) return;
    // Skip in `next dev`: a service worker would serve stale chunks and fight hot reload.
    if (process.env.NODE_ENV !== "production") return;

    let cancelled = false;

    const onMessage = (event: MessageEvent) => {
      const data = event.data as { type?: string; total?: number; failed?: number } | undefined;
      if (data?.type !== "PRECACHE_DONE") return;
      const total = data.total ?? 0;
      const failed = data.failed ?? 0;
      if (total > 0 && failed < total / 2) {
        const firstTime = !window.localStorage.getItem(PRECACHE_AT_KEY);
        window.localStorage.setItem(PRECACHE_AT_KEY, String(Date.now()));
        if (firstTime) {
          showToastRef.current("অফলাইনে পড়ার জন্য সব সপ্তাহ ও ব্যাংক মডিউল ডিভাইসে সেভ হয়েছে।");
        }
      }
    };
    navigator.serviceWorker.addEventListener("message", onMessage);

    const register = async () => {
      try {
        const registration = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        await navigator.serviceWorker.ready;
        if (!cancelled && navigator.onLine) void requestPrecache(registration);
      } catch {
        // registration failed (e.g. private mode): the app still works online
      }
    };

    if (document.readyState === "complete") {
      void register();
    } else {
      window.addEventListener("load", register, { once: true });
    }

    return () => {
      cancelled = true;
      navigator.serviceWorker.removeEventListener("message", onMessage);
      window.removeEventListener("load", register);
    };
  }, [requestPrecache]);

  // ---- Online / offline state ---------------------------------------------------------
  const wasOfflineRef = useRef(false);

  useEffect(() => {
    setOnline(navigator.onLine);
    wasOfflineRef.current = !navigator.onLine;

    const handleOffline = () => {
      wasOfflineRef.current = true;
      setOnline(false);
      showToastRef.current("আপনি অফলাইনে আছেন। সেভ করা পেজ পড়া যাবে, পরিবর্তন ডিভাইসে জমা থাকবে।");
    };
    const handleOnline = () => {
      setOnline(true);
      showToastRef.current("আবার অনলাইনে ফিরেছেন।");
      if ("serviceWorker" in navigator) {
        void navigator.serviceWorker.getRegistration().then((registration) => {
          if (registration) void requestPrecache(registration);
        });
      }
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);
    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
    };
  }, [requestPrecache]);

  // Tell the user when changes made offline have reached the cloud.
  const previousSyncRef = useRef(syncStatus);
  useEffect(() => {
    const previous = previousSyncRef.current;
    previousSyncRef.current = syncStatus;
    if (previous === "offline" && syncStatus === "saving") {
      showToastRef.current("অনলাইন হয়েছে — প্রগ্রেস সিঙ্ক হচ্ছে...");
    } else if (previous === "saving" && syncStatus === "saved" && wasOfflineRef.current) {
      wasOfflineRef.current = false;
      showToastRef.current("অফলাইনে করা সব পরিবর্তন সিঙ্ক হয়েছে।");
    }
  }, [syncStatus]);

  // ---- Install prompt -----------------------------------------------------------------
  useEffect(() => {
    if (isStandalone()) return;

    const handlePrompt = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as BeforeInstallPromptEvent);
    };
    const handleInstalled = () => {
      setInstallEvent(null);
      setBannerVisible(false);
      showToastRef.current("অ্যাপ ইনস্টল হয়েছে। এখন হোম স্ক্রিন থেকে খুলুন।");
    };

    window.addEventListener("beforeinstallprompt", handlePrompt);
    window.addEventListener("appinstalled", handleInstalled);

    if (isIosSafari()) setIosHint(true);

    return () => {
      window.removeEventListener("beforeinstallprompt", handlePrompt);
      window.removeEventListener("appinstalled", handleInstalled);
    };
  }, []);

  // Show the banner shortly after the app opens, unless it was dismissed recently.
  useEffect(() => {
    if (!installEvent && !iosHint) return;
    if (wasRecentlyDismissed()) return;
    const timer = setTimeout(() => setBannerVisible(true), INSTALL_PROMPT_DELAY_MS);
    return () => clearTimeout(timer);
  }, [installEvent, iosHint]);

  const handleInstall = async () => {
    if (!installEvent) return;
    setBannerVisible(false);
    try {
      await installEvent.prompt();
      const choice = await installEvent.userChoice;
      if (choice.outcome === "dismissed") rememberDismissal();
    } catch {
      rememberDismissal();
    }
    setInstallEvent(null);
  };

  const handleDismiss = () => {
    rememberDismissal();
    setBannerVisible(false);
  };

  return (
    <>
      {!online && (
        <div
          role="status"
          className="no-print flex items-center justify-center gap-2 px-4 py-1.5 text-xs font-medium text-center"
          style={{ backgroundColor: "var(--highlight-bg)", color: "var(--highlight-text)" }}
        >
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>অফলাইন মোড — সেভ করা পেজ পড়ছেন। প্রগ্রেস ডিভাইসে জমা হচ্ছে, অনলাইন হলে সিঙ্ক হবে।</span>
        </div>
      )}

      {bannerVisible && (installEvent || iosHint) && (
        <div
          role="dialog"
          aria-label="অ্যাপ ইনস্টল করুন"
          className="no-print fixed z-40 left-3 right-3 top-[calc(var(--header-h,4.5rem)+0.5rem)] sm:left-auto sm:right-5 sm:w-96 rounded-lg border shadow-lg p-3.5 flex items-start gap-3"
          style={{
            backgroundColor: "var(--bg-elevated)",
            borderColor: "var(--border-strong)",
            color: "var(--text-primary)",
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icons/icon-192.png" alt="" width={44} height={44} className="w-11 h-11 rounded-lg shrink-0" />
          <div className="min-w-0 flex-1 space-y-2">
            <div>
              <div className="font-bold text-sm">পড়ালেখা অ্যাপ ইনস্টল করুন</div>
              {installEvent ? (
                <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                  হোম স্ক্রিনে যোগ করুন। ইন্টারনেট ছাড়াও পড়তে পারবেন, অনলাইন হলে প্রগ্রেস সিঙ্ক হবে।
                </p>
              ) : (
                <p className="text-xs mt-0.5" style={{ color: "var(--text-secondary)" }}>
                  Safari-র <Share className="inline w-3.5 h-3.5 -mt-0.5" /> Share বাটনে ট্যাপ করে{" "}
                  <strong>Add to Home Screen</strong> বেছে নিন।
                </p>
              )}
            </div>
            <div className="flex items-center gap-2">
              {installEvent && (
                <button
                  type="button"
                  onClick={handleInstall}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap px-3.5 py-2 rounded-md text-xs font-semibold text-white cursor-pointer"
                  style={{ backgroundColor: "var(--accent)" }}
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>ইনস্টল করুন</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleDismiss}
                className="whitespace-nowrap px-3 py-2 rounded-md border text-xs font-medium cursor-pointer"
                style={{ backgroundColor: "var(--bg-surface)", borderColor: "var(--border-subtle)" }}
              >
                {installEvent ? "পরে" : "বুঝেছি"}
              </button>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDismiss}
            aria-label="বন্ধ করুন"
            className="p-1 -m-1 rounded-md opacity-70 hover:opacity-100 cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </>
  );
}
