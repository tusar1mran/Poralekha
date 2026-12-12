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
import { useRouter } from "next/navigation";
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import {
  createGoogleProvider,
  getFirebaseAuth,
  isFirebaseConfigured,
} from "@/lib/firebase";
import { upsertUserProfile } from "@/lib/firebase-progress";
import { checkIsAdmin } from "@/lib/content-admin";
import { clearSessionCache } from "@/lib/session-cache";

export type AuthModalTab = "login" | "signup";

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  isConfigured: boolean;
  /** True when the signed-in user has an entry in the Firestore `admins` collection. */
  isAdmin: boolean;
  authModalOpen: boolean;
  authModalTab: AuthModalTab;
  openAuthModal: (tab?: AuthModalTab) => void;
  closeAuthModal: () => void;
  signInWithGoogle: () => Promise<void>;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (name: string, email: string, password: string) => Promise<void>;
  sendPasswordReset: (email: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  user: null,
  loading: true,
  isConfigured: false,
  isAdmin: false,
  authModalOpen: false,
  authModalTab: "login",
  openAuthModal: () => {},
  closeAuthModal: () => {},
  signInWithGoogle: async () => {},
  signInWithEmail: async () => {},
  signUpWithEmail: async () => {},
  sendPasswordReset: async () => {},
  logout: async () => {},
});

export function useAuth() {
  return useContext(AuthContext);
}

function mapFirebaseAuthError(error: unknown): string {
  const code =
    typeof error === "object" && error !== null && "code" in error
      ? String((error as { code?: unknown }).code)
      : "";

  switch (code) {
    case "auth/invalid-credential":
    case "auth/user-not-found":
    case "auth/wrong-password":
      return "ইমেইল বা পাসওয়ার্ড সঠিক নয়। অনুগ্রহ করে আবার চেষ্টা করুন।";
    case "auth/email-already-in-use":
      return "এই ইমেইল দিয়ে ইতিমধ্যেই একটি অ্যাকাউন্ট খোলা আছে।";
    case "auth/weak-password":
      return "পাসওয়ার্ড অন্তত ৬ অক্ষরের হতে হবে।";
    case "auth/invalid-email":
      return "সঠিক ইমেইল ঠিকানা লিখুন।";
    case "auth/popup-closed-by-user":
      return "Google লগইন পপআপ বন্ধ করা হয়েছে।";
    case "auth/popup-blocked":
      return "ব্রাউজারে পপআপ ব্লক করা আছে। অনুগ্রহ করে পপআপ অনুমতি দিয়ে আবার চেষ্টা করুন।";
    case "auth/network-request-failed":
      return "ইন্টারনেট সংযোগে সমস্যা হয়েছে। নেটওয়ার্ক চেক করে আবার চেষ্টা করুন।";
    case "auth/too-many-requests":
      return "অনেকবার ভুল চেষ্টা হয়েছে। কিছুক্ষণ পর আবার চেষ্টা করুন।";
    case "auth/operation-not-allowed":
      return "Firebase Console-এ এই লগইন পদ্ধতি এখনো চালু (Enable) করা হয়নি।";
    case "auth/unauthorized-domain":
      return "এই ডোমেইনটি Firebase Authentication Authorized Domains-এ যুক্ত নেই।";
    default:
      if (error instanceof Error && error.message) {
        return error.message;
      }
      return "অথেনটিকেশন সম্পন্ন করা যায়নি। আবার চেষ্টা করুন।";
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState<boolean>(isFirebaseConfigured);
  const [isAdmin, setIsAdmin] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<AuthModalTab>("login");
  const [profileRevision, setProfileRevision] = useState(0);
  const prevUidRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    if (!isFirebaseConfigured) {
      setLoading(false);
      return;
    }

    const auth = getFirebaseAuth();
    if (!auth) {
      setLoading(false);
      return;
    }

    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      const nextUid = nextUser?.uid ?? null;
      if (prevUidRef.current !== undefined && prevUidRef.current !== nextUid) {
        clearSessionCache();
        router.refresh();
      }
      prevUidRef.current = nextUid;
      setUser(nextUser);
      setLoading(false);
      if (nextUser) {
        void upsertUserProfile(nextUser).catch(() => undefined);
        void checkIsAdmin(nextUser.uid).then(setIsAdmin);
      } else {
        setIsAdmin(false);
      }
    });

    return () => unsubscribe();
  }, [router]);

  const openAuthModal = useCallback((tab: AuthModalTab = "login") => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModalOpen(false);
  }, []);

  const requireAuth = useCallback(() => {
    const auth = getFirebaseAuth();
    if (!isFirebaseConfigured || !auth) {
      throw new Error(
        "Firebase কনফিগার করা হয়নি। .env.local ফাইলে Firebase কীগুলো যুক্ত করুন।"
      );
    }
    return auth;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const auth = requireAuth();
    try {
      const provider = createGoogleProvider();
      const cred = await signInWithPopup(auth, provider);
      void upsertUserProfile(cred.user).catch(() => undefined);
    } catch (error) {
      throw new Error(mapFirebaseAuthError(error));
    }
  }, [requireAuth]);

  const signInWithEmail = useCallback(
    async (email: string, password: string) => {
      const auth = requireAuth();
      try {
        const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
        void upsertUserProfile(cred.user).catch(() => undefined);
      } catch (error) {
        throw new Error(mapFirebaseAuthError(error));
      }
    },
    [requireAuth]
  );

  const signUpWithEmail = useCallback(
    async (name: string, email: string, password: string) => {
      const auth = requireAuth();
      const trimmedName = name.trim();
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (trimmedName) {
          await updateProfile(cred.user, { displayName: trimmedName });
          setProfileRevision((prev) => prev + 1);
        }
        void upsertUserProfile(cred.user).catch(() => undefined);
      } catch (error) {
        throw new Error(mapFirebaseAuthError(error));
      }
    },
    [requireAuth]
  );

  const sendPasswordReset = useCallback(
    async (email: string) => {
      const auth = requireAuth();
      try {
        await sendPasswordResetEmail(auth, email.trim());
      } catch (error) {
        throw new Error(mapFirebaseAuthError(error));
      }
    },
    [requireAuth]
  );

  const logout = useCallback(async () => {
    const auth = getFirebaseAuth();
    if (!auth) return;
    try {
      await signOut(auth);
      clearSessionCache();
      router.refresh();
    } catch (error) {
      throw new Error(mapFirebaseAuthError(error));
    }
  }, [router]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      isConfigured: isFirebaseConfigured,
      isAdmin,
      authModalOpen,
      authModalTab,
      openAuthModal,
      closeAuthModal,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      sendPasswordReset,
      logout,
    }),
    // profileRevision ensures header re-reads updated user.displayName right after sign-up
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [
      user,
      loading,
      isAdmin,
      authModalOpen,
      authModalTab,
      profileRevision,
      openAuthModal,
      closeAuthModal,
      signInWithGoogle,
      signInWithEmail,
      signUpWithEmail,
      sendPasswordReset,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
