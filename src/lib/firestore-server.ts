import { getApp, getApps, initializeApp } from "firebase/app";
import {
  collection,
  doc,
  getDoc,
  getDocs,
  getFirestore,
} from "firebase/firestore/lite";
import { decodeFromFirestore } from "./firestore-codec";

/**
 * Server-side, read-only access to the content collections. It uses the public web config and
 * the Firestore rules (content is publicly readable, writable only by admins), so no
 * service-account secret is needed on the server.
 */
function getServerDb() {
  const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;
  const apiKey = process.env.NEXT_PUBLIC_FIREBASE_API_KEY;
  if (!projectId || !apiKey) {
    throw new Error(
      "Firebase কনফিগার করা হয়নি। .env.local-এ NEXT_PUBLIC_FIREBASE_* মানগুলো দিন।"
    );
  }
  const existing = getApps().find((a) => a.name === "server");
  const app =
    existing ??
    initializeApp(
      {
        apiKey,
        authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN,
        projectId,
        appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID,
      },
      "server"
    );
  void getApp; // keep tree-shaking predictable
  return getFirestore(app);
}

// Short in-memory cache: the pages are dynamic and each request would otherwise re-read
// every document. Admin edits show up on the server within CACHE_TTL_MS.
const CACHE_TTL_MS = 30_000;
const cache = new Map<string, { at: number; value: Promise<unknown> }>();

function cached<T>(key: string, load: () => Promise<T>): Promise<T> {
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.value as Promise<T>;
  const value = load().catch((err) => {
    cache.delete(key);
    throw err;
  });
  cache.set(key, { at: Date.now(), value });
  return value;
}

export function readDocument<T>(collectionName: string, id: string): Promise<T | null> {
  return cached(`doc:${collectionName}/${id}`, async () => {
    const snap = await getDoc(doc(getServerDb(), collectionName, id));
    return snap.exists() ? decodeFromFirestore<T>(snap.data()) : null;
  });
}

export function readCollection<T>(collectionName: string): Promise<T[]> {
  return cached(`col:${collectionName}`, async () => {
    const snap = await getDocs(collection(getServerDb(), collectionName));
    return snap.docs.map((d) => decodeFromFirestore<T>(d.data()));
  });
}
