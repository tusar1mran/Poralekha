import type {
  BankModelTestAttempt,
  CustomTestAttempt,
  ModelTestAttempt,
  ProgressData,
  TopicProgressEntry,
  TypingLogEntry,
  UserSettings,
  WeekProgressEntry,
} from "./types";

export const DEFAULT_SETTINGS: UserSettings = {
  theme: "light",
  fontSize: "md",
  fontFamily: "noto-serif",
  layoutWidth: "comfortable",
  dashboardLayout: "grid",
  optionColumns: 2,
  showAnswersByDefault: true,
  autoMarkAsRead: true,
};

export const DEFAULT_PROGRESS: ProgressData = {
  topics: {},
  weeks: {},
  bookmarks: [],
  modelTestAttempts: [],
  typingLogs: [],
  settings: DEFAULT_SETTINGS,
  bankModules: {},
  bankChecklist: {},
  bankTestAttempts: [],
  customTestAttempts: [],
  analysisCompleted: {},
};

export type ProgressPatchAction =
  | {
      action: "setTopicStatus";
      topicKey: string;
      completed: boolean;
      autoMarked?: boolean;
      manuallyUnmarked?: boolean;
    }
  | {
      action: "setWeekStatus";
      week: number;
      completed: boolean;
    }
  | {
      action: "toggleBookmark";
      questionId: string;
    }
  | {
      action: "saveModelTestAttempt";
      attempt: ModelTestAttempt;
    }
  | {
      action: "logTyping";
      entry: TypingLogEntry;
    }
  | {
      action: "updateSettings";
      settings: Partial<UserSettings>;
    }
  | {
      action: "setBankModuleStatus";
      slug: string;
      completed: boolean;
      autoMarked?: boolean;
      manuallyUnmarked?: boolean;
    }
  | {
      action: "toggleBankChecklist";
      itemId: string;
      completed: boolean;
    }
  | {
      action: "saveBankTestAttempt";
      attempt: BankModelTestAttempt;
    }
  | {
      action: "saveCustomTestAttempt";
      attempt: CustomTestAttempt;
    }
  | {
      action: "toggleAnalysisTopic";
      topicId: string;
      completed: boolean;
    }
  | {
      action: "deleteTestAttempt";
      kind: "week" | "bank" | "custom";
      id: string;
    }
  | {
      action: "clearTestAttempts";
    };

export function normalizeProgress(data?: Partial<ProgressData> | null): ProgressData {
  if (!data) {
    return {
      ...DEFAULT_PROGRESS,
      settings: { ...DEFAULT_SETTINGS },
    };
  }

  return {
    topics: data.topics ?? {},
    weeks: data.weeks ?? {},
    bookmarks: Array.isArray(data.bookmarks) ? data.bookmarks : [],
    modelTestAttempts: Array.isArray(data.modelTestAttempts) ? data.modelTestAttempts : [],
    typingLogs: Array.isArray(data.typingLogs) ? data.typingLogs : [],
    bankModules: data.bankModules ?? {},
    bankChecklist: data.bankChecklist ?? {},
    bankTestAttempts: Array.isArray(data.bankTestAttempts) ? data.bankTestAttempts : [],
    customTestAttempts: Array.isArray(data.customTestAttempts) ? data.customTestAttempts : [],
    analysisCompleted: data.analysisCompleted ?? {},
    settings: {
      ...DEFAULT_SETTINGS,
      ...(data.settings ?? {}),
    },
  };
}

export function applyProgressPatch(
  current: ProgressData,
  patch: ProgressPatchAction
): ProgressData {
  const progress = normalizeProgress(current);

  switch (patch.action) {
    case "setTopicStatus": {
      const entry: TopicProgressEntry = {
        completed: patch.completed,
        autoMarked: Boolean(patch.autoMarked),
        manuallyUnmarked: Boolean(patch.manuallyUnmarked),
        ...(patch.completed ? { completedAt: new Date().toISOString() } : {}),
      };
      return {
        ...progress,
        topics: {
          ...progress.topics,
          [patch.topicKey]: entry,
        },
      };
    }

    case "setWeekStatus": {
      const entry: WeekProgressEntry = {
        completed: patch.completed,
        ...(patch.completed ? { completedAt: new Date().toISOString() } : {}),
      };
      return {
        ...progress,
        weeks: {
          ...progress.weeks,
          [String(patch.week)]: entry,
        },
      };
    }

    case "toggleBookmark": {
      const exists = progress.bookmarks.includes(patch.questionId);
      return {
        ...progress,
        bookmarks: exists
          ? progress.bookmarks.filter((id) => id !== patch.questionId)
          : [...progress.bookmarks, patch.questionId],
      };
    }

    case "saveModelTestAttempt": {
      return {
        ...progress,
        modelTestAttempts: [
          patch.attempt,
          ...progress.modelTestAttempts.filter((a) => a.id !== patch.attempt.id).slice(0, 49),
        ],
      };
    }

    case "logTyping": {
      const existingIdx = progress.typingLogs.findIndex((l) => l.date === patch.entry.date);
      if (existingIdx >= 0) {
        const nextLogs = [...progress.typingLogs];
        nextLogs[existingIdx] = patch.entry;
        return {
          ...progress,
          typingLogs: nextLogs,
        };
      }
      return {
        ...progress,
        typingLogs: [patch.entry, ...progress.typingLogs.slice(0, 89)],
      };
    }

    case "updateSettings": {
      return {
        ...progress,
        settings: {
          ...progress.settings,
          ...patch.settings,
        },
      };
    }

    case "setBankModuleStatus": {
      const entry: TopicProgressEntry = {
        completed: patch.completed,
        autoMarked: Boolean(patch.autoMarked),
        manuallyUnmarked: Boolean(patch.manuallyUnmarked),
        ...(patch.completed ? { completedAt: new Date().toISOString() } : {}),
      };
      return {
        ...progress,
        bankModules: {
          ...progress.bankModules,
          [patch.slug]: entry,
        },
      };
    }

    case "toggleBankChecklist": {
      return {
        ...progress,
        bankChecklist: {
          ...progress.bankChecklist,
          [patch.itemId]: Boolean(patch.completed),
        },
      };
    }

    case "saveBankTestAttempt": {
      return {
        ...progress,
        bankTestAttempts: [
          patch.attempt,
          ...progress.bankTestAttempts.filter((a) => a.id !== patch.attempt.id).slice(0, 49),
        ],
      };
    }

    case "saveCustomTestAttempt": {
      return {
        ...progress,
        customTestAttempts: [
          patch.attempt,
          ...progress.customTestAttempts.filter((a) => a.id !== patch.attempt.id).slice(0, 49),
        ],
      };
    }

    case "deleteTestAttempt": {
      if (patch.kind === "week") {
        return { ...progress, modelTestAttempts: progress.modelTestAttempts.filter((a) => a.id !== patch.id) };
      }
      if (patch.kind === "bank") {
        return { ...progress, bankTestAttempts: progress.bankTestAttempts.filter((a) => a.id !== patch.id) };
      }
      return { ...progress, customTestAttempts: progress.customTestAttempts.filter((a) => a.id !== patch.id) };
    }

    case "clearTestAttempts": {
      return { ...progress, modelTestAttempts: [], bankTestAttempts: [], customTestAttempts: [] };
    }

    case "toggleAnalysisTopic": {
      return {
        ...progress,
        analysisCompleted: {
          ...progress.analysisCompleted,
          [patch.topicId]: Boolean(patch.completed),
        },
      };
    }

    default:
      return progress;
  }
}

export function stripUndefined<T>(value: T): T {
  if (Array.isArray(value)) {
    return value
      .filter((item) => item !== undefined)
      .map((item) => stripUndefined(item)) as unknown as T;
  }

  if (value !== null && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }

  return value;
}

export function hasMeaningfulProgress(raw: ProgressData): boolean {
  const p = normalizeProgress(raw);
  if (Object.values(p.topics).some((t) => t?.completed)) return true;
  if (Object.values(p.weeks).some((w) => w?.completed)) return true;
  if (Object.values(p.bankModules).some((m) => m?.completed)) return true;
  if (Object.values(p.bankChecklist).some(Boolean)) return true;
  if (Object.values(p.analysisCompleted).some(Boolean)) return true;
  if (p.bookmarks.length > 0) return true;
  if (p.modelTestAttempts.length > 0) return true;
  if (p.bankTestAttempts.length > 0) return true;
  if (p.customTestAttempts.length > 0) return true;
  if (p.typingLogs.length > 0) return true;
  return false;
}

function mergeCompletionMap<T extends { completed: boolean; completedAt?: string }>(
  cloudMap: Record<string, T>,
  localMap: Record<string, T>
): Record<string, T> {
  const keys = new Set([...Object.keys(cloudMap), ...Object.keys(localMap)]);
  const merged: Record<string, T> = {};

  for (const key of keys) {
    const c = cloudMap[key];
    const l = localMap[key];
    if (c && !l) {
      merged[key] = c;
    } else if (!c && l) {
      merged[key] = l;
    } else if (c && l) {
      if (c.completed && !l.completed) {
        merged[key] = c;
      } else if (!c.completed && l.completed) {
        merged[key] = l;
      } else if (c.completed && l.completed) {
        const cTime = c.completedAt ? Date.parse(c.completedAt) : 0;
        const lTime = l.completedAt ? Date.parse(l.completedAt) : 0;
        merged[key] = lTime > cTime ? l : c;
      } else {
        merged[key] = c;
      }
    }
  }

  return merged;
}

export function mergeProgressData(cloudRaw: ProgressData, localRaw: ProgressData): ProgressData {
  const cloud = normalizeProgress(cloudRaw);
  const local = normalizeProgress(localRaw);

  const topics = mergeCompletionMap(cloud.topics, local.topics);
  const weeks = mergeCompletionMap(cloud.weeks, local.weeks);
  const bankModules = mergeCompletionMap(cloud.bankModules, local.bankModules);

  const bankChecklist: Record<string, boolean> = {};
  for (const key of new Set([...Object.keys(cloud.bankChecklist), ...Object.keys(local.bankChecklist)])) {
    bankChecklist[key] = Boolean(cloud.bankChecklist[key] || local.bankChecklist[key]);
  }

  const analysisCompleted: Record<string, boolean> = {};
  for (const key of new Set([
    ...Object.keys(cloud.analysisCompleted),
    ...Object.keys(local.analysisCompleted),
  ])) {
    analysisCompleted[key] = Boolean(cloud.analysisCompleted[key] || local.analysisCompleted[key]);
  }

  const bookmarks = Array.from(new Set([...cloud.bookmarks, ...local.bookmarks]));

  const mtMap = new Map<string, ModelTestAttempt>();
  for (const item of [...cloud.modelTestAttempts, ...local.modelTestAttempts]) {
    if (!mtMap.has(item.id)) mtMap.set(item.id, item);
  }
  const modelTestAttempts = Array.from(mtMap.values())
    .sort((a, b) => Date.parse(b.takenAt) - Date.parse(a.takenAt))
    .slice(0, 50);

  const bmtMap = new Map<string, BankModelTestAttempt>();
  for (const item of [...cloud.bankTestAttempts, ...local.bankTestAttempts]) {
    if (!bmtMap.has(item.id)) bmtMap.set(item.id, item);
  }
  const bankTestAttempts = Array.from(bmtMap.values())
    .sort((a, b) => Date.parse(b.takenAt) - Date.parse(a.takenAt))
    .slice(0, 50);

  const customMap = new Map<string, CustomTestAttempt>();
  for (const item of [...cloud.customTestAttempts, ...local.customTestAttempts]) {
    if (!customMap.has(item.id)) customMap.set(item.id, item);
  }
  const customTestAttempts = Array.from(customMap.values())
    .sort((a, b) => Date.parse(b.takenAt) - Date.parse(a.takenAt))
    .slice(0, 50);

  const typingMap = new Map<string, TypingLogEntry>();
  for (const item of local.typingLogs) {
    typingMap.set(item.date, item);
  }
  for (const item of cloud.typingLogs) {
    const existing = typingMap.get(item.date);
    if (!existing || item.completed || !existing.completed) {
      typingMap.set(item.date, item);
    }
  }
  const typingLogs = Array.from(typingMap.values())
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 90);

  return {
    topics,
    weeks,
    bookmarks,
    modelTestAttempts,
    typingLogs,
    settings: {
      ...DEFAULT_SETTINGS,
      ...cloud.settings,
    },
    bankModules,
    bankChecklist,
    bankTestAttempts,
    customTestAttempts,
    analysisCompleted,
  };
}
