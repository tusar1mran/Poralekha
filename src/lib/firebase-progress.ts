import type { User } from "firebase/auth";
import {
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
  type Firestore,
  type Unsubscribe,
  waitForPendingWrites,
} from "firebase/firestore";
import { getFirebaseDb } from "./firebase";
import { normalizeProgress, stripUndefined } from "./progress-utils";
import type { ProgressData } from "./types";

export function getUserProgressDocRef(db: Firestore, uid: string) {
  return doc(db, "users", uid, "study", "progress");
}

export async function upsertUserProfile(user: User): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;

  const userRef = doc(db, "users", user.uid);
  await setDoc(
    userRef,
    {
      uid: user.uid,
      email: user.email ?? null,
      displayName: user.displayName ?? null,
      photoURL: user.photoURL ?? null,
      providerId: user.providerData?.[0]?.providerId ?? "password",
      lastLoginAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
}

export async function fetchCloudProgress(uid: string): Promise<ProgressData | null> {
  const db = getFirebaseDb();
  if (!db) return null;

  const ref = getUserProgressDocRef(db, uid);
  const snap = await getDoc(ref);
  if (!snap.exists()) return null;

  return normalizeProgress(snap.data() as Partial<ProgressData>);
}

/**
 * Resolves once every write queued locally (including ones made offline) has been
 * acknowledged by the server.
 */
export async function waitForCloudWrites(): Promise<void> {
  const db = getFirebaseDb();
  if (!db) return;
  await waitForPendingWrites(db);
}

/**
 * Saves progress to Firestore. While offline the write is stored in the local Firestore
 * cache and sent automatically when the connection returns, so the returned promise
 * resolves immediately instead of waiting for a server acknowledgement.
 */
export async function saveCloudProgress(uid: string, progress: ProgressData): Promise<void> {
  const db = getFirebaseDb();
  if (!db) {
    throw new Error("Firebase Firestore প্রস্তুত নয়।");
  }

  const ref = getUserProgressDocRef(db, uid);
  const sanitized = stripUndefined(normalizeProgress(progress));

  // setDoc only resolves once the server acknowledges the write. If the Firestore
  // database does not exist or the network is down it never settles, so cap the wait.
  const offline = typeof navigator !== "undefined" && navigator.onLine === false;
  if (offline) {
    void setDoc(ref, { ...sanitized, updatedAt: serverTimestamp() }).catch(() => undefined);
    return;
  }

  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error("Firestore write timed out. Check that the database exists and you are online.")),
      15000
    );
  });
  try {
    await Promise.race([
      setDoc(ref, {
        ...sanitized,
        updatedAt: serverTimestamp(),
      }),
      timeout,
    ]);
  } finally {
    clearTimeout(timer);
  }
}

export function subscribeCloudProgress(
  uid: string,
  onData: (data: ProgressData | null, meta: { hasPendingWrites: boolean }) => void,
  onError: (err: Error) => void
): Unsubscribe {
  const db = getFirebaseDb();
  if (!db) {
    return () => undefined;
  }

  const ref = getUserProgressDocRef(db, uid);
  return onSnapshot(
    ref,
    (snap) => {
      const data = snap.exists()
        ? normalizeProgress(snap.data() as Partial<ProgressData>)
        : null;
      onData(data, { hasPendingWrites: snap.metadata.hasPendingWrites });
    },
    (error) => {
      onError(error);
    }
  );
}
