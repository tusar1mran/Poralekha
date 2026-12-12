"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckCircle2,

  Loader2,
  Pencil,
  RotateCcw,
  Search,
  ShieldAlert,
  Trash2,
  XCircle,
} from "lucide-react";
import { useAppShell } from "./AppShell";
import { useAuth } from "./AuthProvider";
import { QuestionEditorModal } from "./QuestionEditorModal";
import { REPORT_REASONS } from "./ReportQuestionModal";
import {
  deleteQuestion,
  deleteReport,
  fetchAllQuestions,
  getCachedAllQuestions,
  getCachedQuestionReports,
  listQuestionReports,
  setReportStatus,
  type EditableQuestion,
} from "@/lib/content-admin";
import type { MCQQuestion, QuestionReport, ReportStatus, UserSettings } from "@/lib/types";

type Tab = "reports" | "questions";

const STATUS_LABEL: Record<ReportStatus, string> = {
  open: "অমীমাংসিত",
  resolved: "সমাধান হয়েছে",
  dismissed: "বাতিল",
};

const PAGE_SIZE = 25;

const card = {
  backgroundColor: "var(--bg-surface)",
  borderColor: "var(--border-subtle)",
} as const;

export function AdminClient({ initialSettings }: { initialSettings: UserSettings }) {
  return (
    <>
      <AdminGate />
    </>
  );
}

function AdminGate() {
  const { user, loading, isAdmin, openAuthModal, isConfigured } = useAuth();

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <Loader2 className="w-6 h-6 animate-spin" />
      </div>
    );
  }
  if (!isConfigured || !user) {
    return (
      <div className="rounded-lg border p-6 text-center space-y-3" style={card}>
        <ShieldAlert className="w-8 h-8 mx-auto" />
        <p>অ্যাডমিন ড্যাশবোর্ড দেখতে লগইন করুন।</p>
        <button
          type="button"
          onClick={() => openAuthModal("login")}
          className="px-4 py-2 rounded-md text-sm font-semibold text-white cursor-pointer"
          style={{ backgroundColor: "var(--accent)" }}
        >
          লগইন
        </button>
      </div>
    );
  }
  if (!isAdmin) {
    return (
      <div className="rounded-lg border p-6 space-y-2" style={card}>
        <h1 className="font-bold text-lg flex items-center gap-2">
          <ShieldAlert className="w-5 h-5" /> অনুমতি নেই
        </h1>
        <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
          এই পেজ শুধু অ্যাডমিনদের জন্য। আপনাকে অ্যাডমিন করতে হলে Firebase Console-এ
          Firestore-এর <code>admins</code> কালেকশনে নিচের UID নামে একটি ডকুমেন্ট তৈরি করতে হবে।
        </p>
        <code className="block text-xs break-all rounded border p-2" style={card}>
          {user.uid}
        </code>
      </div>
    );
  }
  return <AdminDashboard />;
}

function AdminDashboard() {
  const [tab, setTab] = useState<Tab>("reports");
  const tabs: { key: Tab; label: string }[] = [
    { key: "reports", label: "রিপোর্ট" },
    { key: "questions", label: "প্রশ্ন ম্যানেজ" },
  ];
  return (
    <div className="space-y-5">
      <h1 className="text-xl sm:text-2xl font-bold">অ্যাডমিন ড্যাশবোর্ড</h1>
      <div className="flex gap-2 border-b" style={{ borderColor: "var(--border-subtle)" }}>
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            onClick={() => setTab(t.key)}
            className="px-4 py-2 text-sm font-semibold cursor-pointer -mb-px border-b-2"
            style={{
              borderColor: tab === t.key ? "var(--accent)" : "transparent",
              color: tab === t.key ? "var(--accent-text)" : "var(--text-secondary)",
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
      {tab === "reports" && <ReportsPanel />}
      {tab === "questions" && <QuestionsPanel />}
    </div>
  );
}

// ---------------------------------------------------------------------------

function useQuestionEditor(onChanged: () => void) {
  const { showToast } = useAppShell();
  const [editing, setEditing] = useState<EditableQuestion | null>(null);

  const modal = (
    <QuestionEditorModal
      open={editing !== null}
      mode="edit"
      initialQuestion={editing as MCQQuestion | null}
      onClose={() => setEditing(null)}
      onSaved={() => {
        showToast("প্রশ্ন আপডেট হয়েছে।");
        onChanged();
      }}
    />
  );
  return { setEditing, modal };
}

function ReportsPanel() {
  const { showToast } = useAppShell();
  const [reports, setReports] = useState<QuestionReport[]>(() => getCachedQuestionReports() ?? []);
  const [questions, setQuestions] = useState<EditableQuestion[]>(() => getCachedAllQuestions() ?? []);
  const [filter, setFilter] = useState<ReportStatus | "all">("open");
  const [loading, setLoading] = useState<boolean>(
    () => getCachedQuestionReports() === undefined || getCachedAllQuestions() === undefined
  );
  const [error, setError] = useState("");

  const load = useCallback(async (force = false) => {
    setLoading(true);
    setError("");
    try {
      const [r, q] = await Promise.all([listQuestionReports(undefined, force), fetchAllQuestions(force)]);
      setReports(r);
      setQuestions(q);
    } catch (e) {
      setError(e instanceof Error ? e.message : "লোড করা যায়নি।");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const cr = getCachedQuestionReports();
    const cq = getCachedAllQuestions();
    if (cr !== undefined && cq !== undefined) {
      setReports(cr);
      setQuestions(cq);
      setLoading(false);
      return;
    }
    void load();
  }, [load]);

  const { setEditing, modal } = useQuestionEditor(() => void load(true));

  const byId = useMemo(() => new Map(questions.map((q) => [q.id, q])), [questions]);
  const visible = reports.filter((r) => filter === "all" || r.status === filter);

  const act = async (fn: () => Promise<void>, msg: string) => {
    try {
      await fn();
      showToast(msg);
      await load(true);
    } catch {
      showToast("কাজটি সম্পন্ন করা যায়নি।");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2 text-xs">
        {(["open", "resolved", "dismissed", "all"] as const).map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setFilter(s)}
            className="px-3 py-1.5 rounded-md border cursor-pointer font-medium"
            style={{
              borderColor: filter === s ? "var(--accent)" : "var(--border-subtle)",
              backgroundColor: filter === s ? "var(--accent-soft)" : "transparent",
            }}
          >
            {s === "all" ? "সব" : STATUS_LABEL[s]}
            {s !== "all" && ` (${reports.filter((r) => r.status === s).length})`}
          </button>
        ))}
      </div>

      {loading && <Loader2 className="w-5 h-5 animate-spin" />}
      {error && <p className="text-sm text-rose-600">{error}</p>}
      {!loading && !error && visible.length === 0 && (
        <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
          কোনো রিপোর্ট নেই।
        </p>
      )}

      {visible.map((r) => {
        const q = byId.get(r.questionId);
        return (
          <div key={r.id} className="rounded-lg border p-4 space-y-2" style={card}>
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="px-2 py-0.5 rounded-sm border font-bold">
                {REPORT_REASONS.find((x) => x.key === r.reason)?.label ?? r.reason}
              </span>
              <span style={{ color: "var(--text-muted)" }}>
                {STATUS_LABEL[r.status]} • {r.reporterName} •{" "}
                {r.createdAt ? new Date(r.createdAt).toLocaleString("en-AU") : "..."} •{" "}
                {r.week > 0 ? `সপ্তাহ ${r.week}` : "ব্যাংক"}
              </span>
            </div>
            <p className="font-medium leading-relaxed">{q?.question ?? r.questionText}</p>
            {q && (
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                বর্তমান উত্তর: {q.correctAnswer}) {q.options[q.correctAnswer]}
              </p>
            )}
            {!q && (
              <p className="text-xs text-rose-600">প্রশ্নটি আর পাওয়া যাচ্ছে না (মুছে ফেলা হয়েছে?)।</p>
            )}
            {r.note && (
              <p className="text-sm rounded border p-2" style={{ borderColor: "var(--border-subtle)" }}>
                {r.note}
              </p>
            )}
            <div className="flex flex-wrap gap-2 pt-1">
              {q && (
                <button type="button" onClick={() => setEditing(q)} className={btn}>
                  <Pencil className="w-3.5 h-3.5" /> প্রশ্ন এডিট
                </button>
              )}
              {r.status !== "resolved" && (
                <button
                  type="button"
                  className={btn}
                  onClick={() => act(() => setReportStatus(r.id, "resolved"), "সমাধান হিসেবে চিহ্নিত।")}
                >
                  <CheckCircle2 className="w-3.5 h-3.5" /> সমাধান হয়েছে
                </button>
              )}
              {r.status !== "dismissed" && (
                <button
                  type="button"
                  className={btn}
                  onClick={() => act(() => setReportStatus(r.id, "dismissed"), "রিপোর্ট বাতিল করা হয়েছে।")}
                >
                  <XCircle className="w-3.5 h-3.5" /> বাতিল
                </button>
              )}
              {r.status !== "open" && (
                <button
                  type="button"
                  className={btn}
                  onClick={() => act(() => setReportStatus(r.id, "open"), "আবার খোলা হয়েছে।")}
                >
                  <RotateCcw className="w-3.5 h-3.5" /> আবার খুলুন
                </button>
              )}
              <button
                type="button"
                className={btn + " text-rose-700"}
                onClick={() => {
                  if (window.confirm("রিপোর্টটি স্থায়ীভাবে মুছে ফেলবেন?"))
                    void act(() => deleteReport(r.id), "রিপোর্ট মুছে ফেলা হয়েছে।");
                }}
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        );
      })}
      {modal}
    </div>
  );
}

const btn =
  "inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md border text-xs font-medium cursor-pointer";

// ---------------------------------------------------------------------------

function QuestionsPanel() {
  const { showToast } = useAppShell();
  const [all, setAll] = useState<EditableQuestion[]>(() => getCachedAllQuestions() ?? []);
  const [loading, setLoading] = useState<boolean>(() => getCachedAllQuestions() === undefined);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [scope, setScope] = useState("all");
  const [shown, setShown] = useState(PAGE_SIZE);

  const load = useCallback(async (force = false) => {
    setLoading(true);
    setError("");
    try {
      setAll(await fetchAllQuestions(force));
    } catch (e) {
      setError(e instanceof Error ? e.message : "লোড করা যায়নি।");
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    const cq = getCachedAllQuestions();
    if (cq !== undefined) {
      setAll(cq);
      setLoading(false);
      return;
    }
    void load();
  }, [load]);

  const { setEditing, modal } = useQuestionEditor(() => void load(true));

  const scopes = useMemo(() => {
    const weeks = Array.from(new Set(all.filter((q) => q.week > 0).map((q) => q.week))).sort(
      (a, b) => a - b
    );
    return ["all", ...weeks.map((w) => `w${w}`), "bank"];
  }, [all]);

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return all.filter((q) => {
      if (scope === "bank" && q.week !== 0) return false;
      if (scope.startsWith("w") && q.week !== Number(scope.slice(1))) return false;
      if (!term) return true;
      return (
        q.question.toLowerCase().includes(term) ||
        q.id.toLowerCase().includes(term) ||
        (q.topic ?? "").toLowerCase().includes(term)
      );
    });
  }, [all, search, scope]);

  const remove = async (q: EditableQuestion) => {
    if (!window.confirm("এই প্রশ্নটি স্থায়ীভাবে মুছে ফেলবেন?")) return;
    try {
      await deleteQuestion(q);
      showToast("প্রশ্ন মুছে ফেলা হয়েছে।");
      await load(true);
    } catch {
      showToast("প্রশ্ন মুছে ফেলা যায়নি।");
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        <div
          className="flex items-center gap-2 rounded-md border px-3 py-2 flex-1 min-w-[220px]"
          style={card}
        >
          <Search className="w-4 h-4" />
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setShown(PAGE_SIZE);
            }}
            placeholder="প্রশ্ন, টপিক বা আইডি খুঁজুন"
            className="bg-transparent outline-none text-sm w-full"
          />
        </div>
        <select
          value={scope}
          onChange={(e) => {
            setScope(e.target.value);
            setShown(PAGE_SIZE);
          }}
          className="rounded-md border px-3 py-2 text-sm"
          style={card}
        >
          {scopes.map((s) => (
            <option key={s} value={s}>
              {s === "all" ? "সব" : s === "bank" ? "ব্যাংক প্রস্তুতি" : `সপ্তাহ ${s.slice(1)}`}
            </option>
          ))}
        </select>
      </div>

      {loading && <Loader2 className="w-5 h-5 animate-spin" />}
      {error && <p className="text-sm text-rose-600">{error}</p>}
      {!loading && (
        <p className="text-xs" style={{ color: "var(--text-muted)" }}>
          {filtered.length}টি প্রশ্ন
        </p>
      )}

      {filtered.slice(0, shown).map((q) => (
        <div key={`${q.week}-${q.id}`} className="rounded-lg border p-3 flex gap-3 items-start" style={card}>
          <div className="flex-1 min-w-0 space-y-1">
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>
              {q.week > 0 ? `সপ্তাহ ${q.week}` : "ব্যাংক"}
              {q.isModelTest ? " • মডেল টেস্ট" : ""} • {q.topic} • {q.id}
            </p>
            <p className="font-medium leading-relaxed">{q.question}</p>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              উত্তর: {q.correctAnswer}) {q.options[q.correctAnswer]}
            </p>
          </div>
          <div className="flex gap-1.5 shrink-0">
            <button type="button" className={btn} onClick={() => setEditing(q)}>
              <Pencil className="w-3.5 h-3.5" /> এডিট
            </button>
            <button type="button" className={btn + " text-rose-700"} onClick={() => remove(q)}>
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ))}

      {filtered.length > shown && (
        <button type="button" className={btn} onClick={() => setShown((n) => n + PAGE_SIZE)}>
          আরও দেখান
        </button>
      )}
      {modal}
    </div>
  );
}
