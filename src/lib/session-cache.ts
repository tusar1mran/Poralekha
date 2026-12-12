/**
 * In-memory session cache for client-side API & Firestore reads.
 *
 * Lives in module JS memory, so:
 * - Navigating between pages never re-fetches already-loaded data.
 * - Manually reloading the page or closing/reopening the app resets it.
 * - Logging out or switching accounts calls `clearSessionCache()`.
 */

const dataCache = new Map<string, unknown>();
const inflightCache = new Map<string, Promise<unknown>>();
let cacheEpoch = 0;

export function getCached<T>(key: string): T | undefined {
  return dataCache.has(key) ? (dataCache.get(key) as T) : undefined;
}

export function hasCached(key: string): boolean {
  return dataCache.has(key);
}

export function setCached<T>(key: string, value: T): T {
  dataCache.set(key, value);
  return value;
}

export function invalidateCache(key: string): void {
  dataCache.delete(key);
  inflightCache.delete(key);
}

export function invalidateCachePrefix(prefix: string): void {
  for (const key of dataCache.keys()) {
    if (key.startsWith(prefix)) dataCache.delete(key);
  }
  for (const key of inflightCache.keys()) {
    if (key.startsWith(prefix)) inflightCache.delete(key);
  }
}

export function clearSessionCache(): void {
  cacheEpoch += 1;
  dataCache.clear();
  inflightCache.clear();
}

export function fetchWithSessionCache<T>(
  key: string,
  fetcher: () => Promise<T>,
  options?: { force?: boolean }
): Promise<T> {
  const force = options?.force === true;
  if (!force && dataCache.has(key)) {
    return Promise.resolve(dataCache.get(key) as T);
  }
  if (!force && inflightCache.has(key)) {
    return inflightCache.get(key) as Promise<T>;
  }

  const epoch = cacheEpoch;
  const promise = fetcher()
    .then((value) => {
      if (epoch === cacheEpoch) {
        dataCache.set(key, value);
      }
      return value;
    })
    .finally(() => {
      if (inflightCache.get(key) === promise) {
        inflightCache.delete(key);
      }
    });

  inflightCache.set(key, promise);
  return promise;
}
