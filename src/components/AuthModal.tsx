"use client";

import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  LogIn,
  Mail,
  User as UserIcon,
  UserPlus,
  X,
} from "lucide-react";
import { useAuth, type AuthModalTab } from "./AuthProvider";

function GoogleIcon() {
  return (
    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
      />
    </svg>
  );
}

export function AuthForm({
  initialTab = "login",
  onSuccess,
}: {
  initialTab?: AuthModalTab;
  onSuccess?: () => void;
}) {
  const {
    isConfigured,
    signInWithGoogle,
    signInWithEmail,
    signUpWithEmail,
    sendPasswordReset,
  } = useAuth();

  const [mode, setMode] = useState<"login" | "signup" | "reset">(initialTab);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");
  const [resetSent, setResetSent] = useState(false);

  useEffect(() => {
    setMode(initialTab);
    setError("");
    setResetSent(false);
  }, [initialTab]);

  const switchMode = (nextMode: "login" | "signup" | "reset") => {
    setMode(nextMode);
    setError("");
    setResetSent(false);
  };

  const handleGoogleSignIn = async () => {
    setError("");
    setGoogleLoading(true);
    try {
      await signInWithGoogle();
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Google লগইন ব্যর্থ হয়েছে।");
    } finally {
      setGoogleLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setResetSent(false);

    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setError("ইমেইল ঠিকানা লিখুন।");
      return;
    }

    if (mode === "reset") {
      setSubmitting(true);
      try {
        await sendPasswordReset(trimmedEmail);
        setResetSent(true);
      } catch (err) {
        setError(err instanceof Error ? err.message : "রিসেট লিংক পাঠানো যায়নি।");
      } finally {
        setSubmitting(false);
      }
      return;
    }

    if (password.length < 6) {
      setError("পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।");
      return;
    }

    if (mode === "signup") {
      if (!name.trim()) {
        setError("আপনার নাম লিখুন।");
        return;
      }
      if (password !== confirmPassword) {
        setError("দুইটি পাসওয়ার্ড এক নয়। আবার যাচাই করুন।");
        return;
      }
    }

    setSubmitting(true);
    try {
      if (mode === "login") {
        await signInWithEmail(trimmedEmail, password);
      } else {
        await signUpWithEmail(name, trimmedEmail, password);
      }
      onSuccess?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "লগইন সম্পন্ন করা যায়নি।");
    } finally {
      setSubmitting(false);
    }
  };

  const busy = submitting || googleLoading;

  return (
    <div className="space-y-4">
      {!isConfigured && (
        <div
          className="rounded-md border p-3.5 text-xs space-y-1.5"
          style={{
            backgroundColor: "var(--trap-bg)",
            borderColor: "var(--trap-border)",
            color: "var(--trap-text)",
          }}
        >
          <div className="font-bold flex items-center gap-1.5">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>Firebase কনফিগারেশন পাওয়া যায়নি</span>
          </div>
          <p>
            ক্লাউড লগইন চালু করতে প্রোজেক্টের রুটে <code className="font-mono">.env.local</code>{" "}
            ফাইল তৈরি করে <code className="font-mono">NEXT_PUBLIC_FIREBASE_API_KEY</code> ও
            অন্যান্য কীগুলো বসান। বিস্তারিত নির্দেশনার জন্য{" "}
            <code className="font-mono">FIREBASE_SETUP.md</code> দেখুন।
          </p>
        </div>
      )}

      {/* Tabs (Login / Sign Up) */}
      {mode !== "reset" && (
        <div
          className="grid grid-cols-2 gap-1 p-1 rounded-md border"
          style={{
            backgroundColor: "var(--bg-surface-alt)",
            borderColor: "var(--border-subtle)",
          }}
        >
          <button
            type="button"
            onClick={() => switchMode("login")}
            className="py-2.5 px-2 sm:px-3 rounded text-[13px] sm:text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            style={
              mode === "login"
                ? {
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--accent-text)",
                    boxShadow: "0 1px 2px rgba(0,0,0,0.06)",
                  }
                : { color: "var(--text-secondary)" }
            }
          >
            <LogIn className="w-4 h-4" />
            <span>লগইন</span>
          </button>
          <button
            type="button"
            onClick={() => switchMode("signup")}
            className="py-2.5 px-2 sm:px-3 rounded text-[13px] sm:text-sm font-semibold flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
            style={
              mode === "signup"
                ? {
                    backgroundColor: "var(--bg-surface)",
                    color: "var(--accent-text)",
                    boxShadow: "0 1px 2px rgba(0,0,0,0.06)",
                  }
                : { color: "var(--text-secondary)" }
            }
          >
            <UserPlus className="w-4 h-4" />
            <span>নতুন অ্যাকাউন্ট</span>
          </button>
        </div>
      )}

      {/* Google Login Button */}
      {mode !== "reset" && (
        <>
          <button
            type="button"
            disabled={busy || !isConfigured}
            onClick={handleGoogleSignIn}
            className="w-full py-2.5 px-4 rounded-md border text-sm font-semibold flex items-center justify-center gap-2.5 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
            style={{
              backgroundColor: "var(--bg-surface-alt)",
              borderColor: "var(--border-strong)",
              color: "var(--text-primary)",
            }}
          >
            {googleLoading ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <GoogleIcon />
            )}
            <span>Google দিয়ে চালিয়ে যান</span>
          </button>

          <div className="relative flex items-center py-1">
            <div className="flex-grow border-t" style={{ borderColor: "var(--border-subtle)" }} />
            <span
              className="shrink mx-3 text-xs font-medium"
              style={{ color: "var(--text-muted)" }}
            >
              অথবা ইমেইল ও পাসওয়ার্ড দিয়ে
            </span>
            <div className="flex-grow border-t" style={{ borderColor: "var(--border-subtle)" }} />
          </div>
        </>
      )}

      {/* Reset header */}
      {mode === "reset" && (
        <div className="space-y-1">
          <h3 className="font-bold text-base flex items-center gap-2">
            <KeyRound className="w-4 h-4" style={{ color: "var(--accent-text)" }} />
            <span>পাসওয়ার্ড রিসেট করুন</span>
          </h3>
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            আপনার অ্যাকাউন্টের ইমেইল লিখুন। আমরা পাসওয়ার্ড রিসেট করার লিংক পাঠিয়ে দেব।
          </p>
        </div>
      )}

      {/* Error Box */}
      {error && (
        <div
          className="rounded-md border px-3.5 py-2.5 text-xs font-medium"
          style={{
            backgroundColor: "var(--highlight-bg)",
            borderColor: "var(--highlight-border)",
            color: "var(--highlight-text)",
          }}
        >
          {error}
        </div>
      )}

      {/* Password Reset Success */}
      {resetSent && (
        <div
          className="rounded-md border px-3.5 py-2.5 text-xs font-medium flex items-start gap-2"
          style={{
            backgroundColor: "var(--answer-bg)",
            borderColor: "var(--answer-border)",
            color: "var(--answer-text)",
          }}
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>
            পাসওয়ার্ড রিসেট লিংক আপনার ইমেইলে পাঠানো হয়েছে। ইনবক্স (বা স্প্যাম ফোল্ডার) চেক করুন।
          </span>
        </div>
      )}

      {/* Email / Password Form */}
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {mode === "signup" && (
          <div className="space-y-1">
            <label className="block text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
              আপনার নাম
            </label>
            <div className="relative">
              <UserIcon
                className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
                style={{ color: "var(--text-muted)" }}
              />
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="যেমন: ইমরান হোসেন"
                required
                className="w-full pl-9 pr-3 py-2 rounded-md border text-sm focus:outline-none"
                style={{
                  backgroundColor: "var(--bg-surface-alt)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              />
            </div>
          </div>
        )}

        <div className="space-y-1">
          <label className="block text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
            ইমেইল ঠিকানা
          </label>
          <div className="relative">
            <Mail
              className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2"
              style={{ color: "var(--text-muted)" }}
            />
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@example.com"
              required
              autoComplete="email"
              className="w-full pl-9 pr-3 py-2 rounded-md border text-sm focus:outline-none"
              style={{
                backgroundColor: "var(--bg-surface-alt)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
          </div>
        </div>

        {mode !== "reset" && (
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label
                className="block text-xs font-semibold"
                style={{ color: "var(--text-secondary)" }}
              >
                পাসওয়ার্ড
              </label>
              {mode === "login" && (
                <button
                  type="button"
                  onClick={() => switchMode("reset")}
                  className="text-xs font-medium hover:underline cursor-pointer"
                  style={{ color: "var(--accent-text)" }}
                >
                  পাসওয়ার্ড ভুলে গেছেন?
                </button>
              )}
            </div>
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="কমপক্ষে ৬ অক্ষর"
                required
                minLength={6}
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                className="w-full pl-3 pr-10 py-2 rounded-md border text-sm focus:outline-none"
                style={{
                  backgroundColor: "var(--bg-surface-alt)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded cursor-pointer"
                style={{ color: "var(--text-muted)" }}
                aria-label={showPassword ? "পাসওয়ার্ড লুকান" : "পাসওয়ার্ড দেখুন"}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
          </div>
        )}

        {mode === "signup" && (
          <div className="space-y-1">
            <label className="block text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
              পাসওয়ার্ড নিশ্চিত করুন
            </label>
            <input
              type={showPassword ? "text" : "password"}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="আবার পাসওয়ার্ড লিখুন"
              required
              minLength={6}
              autoComplete="new-password"
              className="w-full px-3 py-2 rounded-md border text-sm focus:outline-none"
              style={{
                backgroundColor: "var(--bg-surface-alt)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-primary)",
              }}
            />
          </div>
        )}

        <button
          type="submit"
          disabled={busy || !isConfigured}
          className="w-full py-2.5 px-4 rounded-md text-sm font-semibold text-white flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed"
          style={{ backgroundColor: "var(--accent)" }}
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          <span>
            {mode === "login"
              ? "লগইন করুন"
              : mode === "signup"
              ? "অ্যাকাউন্ট তৈরি করুন"
              : "রিসেট লিংক পাঠান"}
          </span>
        </button>

        {mode === "reset" && (
          <button
            type="button"
            onClick={() => switchMode("login")}
            className="w-full py-2 text-xs font-semibold hover:underline cursor-pointer"
            style={{ color: "var(--accent-text)" }}
          >
            ← লগইন পেজে ফিরে যান
          </button>
        )}
      </form>
    </div>
  );
}

export function AuthModal() {
  const { authModalOpen, authModalTab, closeAuthModal, user } = useAuth();

  useEffect(() => {
    if (!authModalOpen) return;
    if (user) {
      closeAuthModal();
    }
  }, [authModalOpen, user, closeAuthModal]);

  useEffect(() => {
    if (!authModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        closeAuthModal();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [authModalOpen, closeAuthModal]);

  if (!authModalOpen) return null;

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-[1px]"
      onClick={closeAuthModal}
      role="dialog"
      aria-modal="true"
      aria-label="অ্যাকাউন্ট লগইন"
    >
      <div
        className="w-full max-w-md rounded-xl border shadow-xl p-5 sm:p-6 space-y-4 relative max-h-[92vh] overflow-y-auto"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-strong)",
          color: "var(--text-primary)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-bold" style={{ color: "var(--accent-text)" }}>
              পড়ালেখা অ্যাকাউন্ট
            </h2>
            <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
              লগইন করলে সাপ্তাহিক টপিক, ব্যাংক মডিউল ও মডেল টেস্টের প্রগ্রেস ক্লাউডে সেভ থাকবে।
            </p>
          </div>
          <button
            type="button"
            onClick={closeAuthModal}
            className="p-1.5 rounded-md border cursor-pointer"
            style={{
              backgroundColor: "var(--bg-surface-alt)",
              borderColor: "var(--border-subtle)",
              color: "var(--text-secondary)",
            }}
            aria-label="বন্ধ করুন"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <AuthForm initialTab={authModalTab} onSuccess={closeAuthModal} />
      </div>
    </div>
  );
}
