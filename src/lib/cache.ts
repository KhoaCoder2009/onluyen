interface CacheEntry<T = unknown> {
  value: T;
  expiresAt: number;
}

const globalForCache = globalThis as unknown as {
  __examhubReadCache?: Map<string, CacheEntry>;
  __examhubInflightCache?: Map<string, Promise<unknown>>;
};

function getCacheStore(): Map<string, CacheEntry> {
  if (!globalForCache.__examhubReadCache) {
    globalForCache.__examhubReadCache = new Map();
  }
  return globalForCache.__examhubReadCache;
}

function getInflightStore(): Map<string, Promise<unknown>> {
  if (!globalForCache.__examhubInflightCache) {
    globalForCache.__examhubInflightCache = new Map();
  }
  return globalForCache.__examhubInflightCache;
}

export function getCached<T>(key: string): T | undefined {
  const store = getCacheStore();
  const entry = store.get(key);
  if (!entry) return undefined;
  if (Date.now() > entry.expiresAt) {
    store.delete(key);
    return undefined;
  }
  return entry.value as T;
}

export function setCached<T>(key: string, value: T, ttlMs: number): T {
  const store = getCacheStore();
  if (store.size > 500) {
    const now = Date.now();
    for (const [k, v] of store.entries()) {
      if (now > v.expiresAt) store.delete(k);
    }
  }
  store.set(key, { value, expiresAt: Date.now() + ttlMs });
  return value;
}

export async function getOrLoad<T>(
  key: string,
  ttlMs: number,
  loader: () => Promise<T>,
  bypassCache = false
): Promise<T> {
  if (!bypassCache) {
    const hit = getCached<T>(key);
    if (hit !== undefined) return hit;

    const inflight = getInflightStore();
    const existing = inflight.get(key);
    if (existing) return existing as Promise<T>;

    const promise = loader()
      .then((res) => setCached(key, res, ttlMs))
      .finally(() => {
        inflight.delete(key);
      });
    inflight.set(key, promise);
    return promise;
  }

  const inflight = getInflightStore();
  const fresh = loader().then((res) => setCached(key, res, ttlMs));
  inflight.set(key, fresh);
  try {
    return await fresh;
  } finally {
    if (inflight.get(key) === fresh) {
      inflight.delete(key);
    }
  }
}

export function invalidateCachePrefixes(prefixes: string[]): void {
  if (prefixes.length === 0) return;
  const store = getCacheStore();
  const inflight = getInflightStore();
  for (const key of Array.from(store.keys())) {
    if (prefixes.some((p) => key.startsWith(p))) {
      store.delete(key);
    }
  }
  for (const key of Array.from(inflight.keys())) {
    if (prefixes.some((p) => key.startsWith(p))) {
      inflight.delete(key);
    }
  }
}

const ALL_PREFIXES = [
  "settings:",
  "auth:",
  "subjects:",
  "subject_detail:",
  "exam_detail:",
  "user_sessions:",
  "history:",
];

export function invalidateCacheForSql(sql: string): void {
  const lower = sql.toLowerCase();
  const prefixes = new Set<string>();

  if (/\bsite_settings\b/.test(lower)) {
    prefixes.add("settings:");
  }
  if (/\bauth_sessions\b|\bprofiles\b/.test(lower)) {
    prefixes.add("auth:");
  }
  if (/\bsubjects\b|\bexams\b|\bexam_questions\b|\bquestions\b/.test(lower)) {
    prefixes.add("subjects:");
    prefixes.add("subject_detail:");
    prefixes.add("exam_detail:");
    prefixes.add("history:");
  }
  if (
    /\bexam_sessions\b|\bresults\b|\bexam_enrollments\b|\bexam_access_codes\b|\banswers\b/.test(
      lower
    )
  ) {
    prefixes.add("subject_detail:");
    prefixes.add("exam_detail:");
    prefixes.add("user_sessions:");
    prefixes.add("history:");
  }

  if (prefixes.size === 0) {
    invalidateCachePrefixes(ALL_PREFIXES);
  } else {
    invalidateCachePrefixes(Array.from(prefixes));
  }
}

export function isFreshRequest(request: Request): boolean {
  try {
    const url = new URL(request.url);
    if (url.searchParams.get("fresh") === "1") return true;
  } catch {
    // ignore malformed url
  }
  const cc = request.headers.get("cache-control")?.toLowerCase() ?? "";
  return cc.includes("no-cache");
}
