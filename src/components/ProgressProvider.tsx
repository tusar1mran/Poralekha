"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useAuth } from "./AuthProvider";
import {
  saveCloudProgress,
  subscribeCloudProgress,
  waitForCloudWrites,
} from "@/lib/firebase-progress";
import {
  DEFAULT_PROGRESS,
  applyProgressPatch,
  hasMeaningfulProgress,
  mergeProgressData,
  normalizeProgress,
  type ProgressPatchAction,
} from "@/lib/progress-utils";
import type { ProgressData } from "@/lib/types";

const GUEST_STORAGE_KEY = "poralekha_guest_progress";
const LOCAL_IMPORTED_PREFIX = "poralekha_local_imported_";

export type SyncStatus = "idle" | "saving" | "saved" | "error" | "local" | "offline";

interface ProgressContextValue {
  progress: ProgressData;
  loading: boolean;
  syncStatus: SyncStatus;
  lastSyncedAt: string | null;
  hasUnsyncedLocalProgress: boolean;
  dispatchProgress: (action: ProgressPatchAction) => Promise<ProgressData>;
  syncLocalProgressToCloud: () => Promise<void>;
  dismissLocalSyncPrompt: () => void;
}

const ProgressContext = createContext<ProgressContextValue>({
  progress: DEFAULT_PROGRESS,
  loading: false,
  syncStatus: "local",
  lastSyncedAt: null,
  hasUnsyncedLocalProgress: false,
  dispatchProgress: async () => DEFAULT_PROGRESS,
  syncLocalProgressToCloud: async () => {},
  dismissLocalSyncPrompt: () => {},
});

export function useProgress() {
  return useContext(ProgressContext);
}

function readGuestLocalStorage(): ProgressData | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(GUEST_STORAGE_KEY);
    if (!raw) return null;
    return normalizeProgress(JSON.parse(raw) as Partial<ProgressData>);
  } catch {
    return null;
  }
}

function writeGuestLocalStorage(data: ProgressData): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(GUEST_STORAGE_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota / privacy mode errors
  }
}

export function ProgressProvider({
  initialGuestProgress,
  children,
}: {
  initialGuestProgress: ProgressData;
  children: React.ReactNode;
}) {
  const { user, loading: authLoading } = useAuth();
  const normalizedInitial = useMemo(
    () => normalizeProgress(initialGuestProgress),
    [initialGuestProgress]
  );

  const [progress, setProgress] = useState<ProgressData>(normalizedInitial);
  const [loading, setLoading] = useState<boolean>(false);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>("local");
  const [lastSyncedAt, setLastSyncedAt] = useState<string | null>(null);
  const [hasUnsyncedLocalProgress, setHasUnsyncedLocalProgress] = useState<boolean>(false);

  const progressRef = useRef<ProgressData>(normalizedInitial);
  const guestProgressRef = useRef<ProgressData>(normalizedInitial);
  const writeQueueRef = useRef<Promise<void>>(Promise.resolve());
  const pendingWritesRef = useRef<number>(0);
  const initializedCloudUidRef = useRef<string | null>(null);
  const guestHydratedRef = useRef<boolean>(false);
  // True while changes made offline are still waiting to reach Firestore.
  const pendingOfflineRef = useRef<boolean>(false);

  // Hydrate guest localStorage once on mount
  useEffect(() => {
    if (guestHydratedRef.current) return;
    guestHydratedRef.current = true;
    const stored = readGuestLocalStorage();
    if (stored) {
      guestProgressRef.current = stored;
      if (!user) {
        progressRef.current = stored;
        setProgress(stored);
      }
    }
  }, [user]);

  // Keep DOM theme / typography attributes in sync with active progress settings
  useEffect(() => {
    const html = document.documentElement;
    const s = progress.settings;
    html.setAttribute("data-theme", s.theme || "light");
    html.setAttribute("data-font-size", s.fontSize || "md");
    html.setAttribute("data-font", s.fontFamily || "noto-serif");
    html.setAttribute("data-layout", s.layoutWidth || "comfortable");
  }, [
    progress.settings,
    progress.settings.theme,
    progress.settings.fontSize,
    progress.settings.fontFamily,
    progress.settings.layoutWidth,
  ]);

  // Switch between Guest mode and Firebase Cloud Firestore mode when auth state changes
  useEffect(() => {
    if (authLoading) return;

    if (!user) {
      initializedCloudUidRef.current = null;
      const guest = guestProgressRef.current;
      progressRef.current = guest;
      setProgress(guest);
      setSyncStatus("local");
      setLoading(false);
      setHasUnsyncedLocalProgress(false);
      return;
    }

    const uid = user.uid;
    setLoading(true);
    setSyncStatus("idle");

    const alreadyHandledLocal =
      typeof window !== "undefined" &&
      window.localStorage.getItem(`${LOCAL_IMPORTED_PREFIX}${uid}`) === "1";

    if (!alreadyHandledLocal && hasMeaningfulProgress(guestProgressRef.current)) {
      setHasUnsyncedLocalProgress(true);
    } else {
      setHasUnsyncedLocalProgress(false);
    }

    const unsubscribe = subscribeCloudProgress(
      uid,
      (cloudData, meta) => {
        if (pendingWritesRef.current > 0 && !meta.hasPendingWrites) {
          return;
        }

        if (cloudData !== null) {
          progressRef.current = cloudData;
          setProgress(cloudData);
          const offline = typeof navigator !== "undefined" && navigator.onLine === false;
          if (!offline && !meta.hasPendingWrites) {
            pendingOfflineRef.current = false;
          }
          setSyncStatus(offline || pendingOfflineRef.current ? "offline" : "saved");
          if (!offline) setLastSyncedAt(new Date().toISOString());
          setLoading(false);
          return;
        }

        // First login for this account: initialize cloud document once
        if (initializedCloudUidRef.current !== uid) {
          initializedCloudUidRef.current = uid;
          const initialCloud: ProgressData = {
            ...DEFAULT_PROGRESS,
            settings: { ...guestProgressRef.current.settings },
          };
          progressRef.current = initialCloud;
          setProgress(initialCloud);
          setLoading(false);
          setSyncStatus("saving");
          void saveCloudProgress(uid, initialCloud)
            .then(() => {
              setSyncStatus("saved");
              setLastSyncedAt(new Date().toISOString());
            })
            .catch(() => {
              setSyncStatus("error");
            });
        }
      },
      () => {
        setSyncStatus("error");
        setLoading(false);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [user, authLoading]);

  const dispatchProgress = useCallback(
    async (action: ProgressPatchAction): Promise<ProgressData> => {
      const next = applyProgressPatch(progressRef.current, action);
      progressRef.current = next;
      setProgress(next);

      if (user) {
        const uid = user.uid;
        pendingWritesRef.current += 1;
        setSyncStatus("saving");

        const writePromise = writeQueueRef.current
          .then(() => saveCloudProgress(uid, next))
          .then(() => {
            if (typeof navigator !== "undefined" && navigator.onLine === false) {
              // Stored on this device; Firestore sends it when the connection returns.
              pendingOfflineRef.current = true;
              setSyncStatus("offline");
              return;
            }
            setSyncStatus("saved");
            setLastSyncedAt(new Date().toISOString());
          })
          .catch(() => {
            setSyncStatus("error");
          })
          .finally(() => {
            pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
          });

        writeQueueRef.current = writePromise.catch(() => undefined);
        await writePromise;
        return next;
      }

      // Guest mode: save to localStorage and best-effort local API
      guestProgressRef.current = next;
      writeGuestLocalStorage(next);
      setSyncStatus("local");

      try {
        await fetch("/api/progress", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(action),
        });
      } catch {
        // Non-fatal (e.g. read-only serverless environment)
      }

      return next;
    },
    [user]
  );

  // When the connection returns, flush changes that were made offline.
  useEffect(() => {
    if (!user) return;

    const handleOnline = () => {
      if (!pendingOfflineRef.current) return;
      setSyncStatus("saving");
      waitForCloudWrites()
        .then(() => {
          pendingOfflineRef.current = false;
          setSyncStatus("saved");
          setLastSyncedAt(new Date().toISOString());
        })
        .catch(() => {
          setSyncStatus("error");
        });
    };
    const handleOffline = () => {
      setSyncStatus((prev) => (prev === "saving" || prev === "saved" ? "offline" : prev));
    };

    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, [user]);

  const syncLocalProgressToCloud = useCallback(async () => {
    if (!user) return;
    const uid = user.uid;
    const merged = mergeProgressData(progressRef.current, guestProgressRef.current);
    progressRef.current = merged;
    setProgress(merged);
    pendingWritesRef.current += 1;
    setSyncStatus("saving");

    try {
      await saveCloudProgress(uid, merged);
      if (typeof window !== "undefined") {
        window.localStorage.setItem(`${LOCAL_IMPORTED_PREFIX}${uid}`, "1");
      }
      setHasUnsyncedLocalProgress(false);
      setSyncStatus("saved");
      setLastSyncedAt(new Date().toISOString());
    } catch {
      setSyncStatus("error");
      throw new Error("লোকাল প্রগ্রেস ক্লাউডে সিঙ্ক করা যায়নি।");
    } finally {
      pendingWritesRef.current = Math.max(0, pendingWritesRef.current - 1);
    }
  }, [user]);

  const dismissLocalSyncPrompt = useCallback(() => {
    if (user && typeof window !== "undefined") {
      window.localStorage.setItem(`${LOCAL_IMPORTED_PREFIX}${user.uid}`, "1");
    }
    setHasUnsyncedLocalProgress(false);
  }, [user]);

  const value = useMemo<ProgressContextValue>(
    () => ({
      progress,
      loading,
      syncStatus,
      lastSyncedAt,
      hasUnsyncedLocalProgress,
      dispatchProgress,
      syncLocalProgressToCloud,
      dismissLocalSyncPrompt,
    }),
    [
      progress,
      loading,
      syncStatus,
      lastSyncedAt,
      hasUnsyncedLocalProgress,
      dispatchProgress,
      syncLocalProgressToCloud,
      dismissLocalSyncPrompt,
    ]
  );

  return <ProgressContext.Provider value={value}>{children}</ProgressContext.Provider>;
}
