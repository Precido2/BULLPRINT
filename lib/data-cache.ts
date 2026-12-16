// Request deduplication + two-level cache for upstream API reads.
//   1. In-process Map: fastest, per serverless instance.
//   2. Supabase `api_cache` (optional, `persist: true`): shared across instances, so page renders never
//      multiply requests against Centaur's per-key allowance (default 1000/hour).
// On upstream failure the last known value is served (flagged `stale`) instead of an error.
import { db } from "./supabase";

type Entry = { value: unknown; fetchedAt: number; expiresAt: number };
const mem = new Map<string, Entry>();
const inflight = new Map<string, Promise<Cached<unknown>>>();
const cooldownUntil = new Map<string, number>();

export type Cached<T> = { data: T; fetchedAt: string; stale: boolean };

export type CacheOpts = {
  /** Also persist to / read from Supabase so other instances share the result. */
  persist?: boolean;
  /** How long an expired value may still be served when the upstream fails. Default 6h. */
  staleSec?: number;
  /** Provider name for rate-limit cooldowns, e.g. "centaur". */
  provider?: string;
};

/** Called by clients on HTTP 429 so every later call backs off instead of hammering the provider. */
export function startCooldown(provider: string, seconds: number) {
  cooldownUntil.set(provider, Date.now() + Math.max(1, Math.min(seconds, 900)) * 1000);
}
export function coolingDown(provider: string): number {
  const until = cooldownUntil.get(provider) ?? 0;
  return Math.max(0, Math.ceil((until - Date.now()) / 1000));
}

async function readPersisted(key: string): Promise<Entry | null> {
  try {
    const { data } = await db().from("api_cache").select("value, fetched_at, expires_at").eq("key", key).maybeSingle();
    if (!data) return null;
    return { value: data.value, fetchedAt: new Date(data.fetched_at).getTime(), expiresAt: new Date(data.expires_at).getTime() };
  } catch {
    return null;
  }
}

async function writePersisted(key: string, entry: Entry) {
  try {
    await db().from("api_cache").upsert({
      key,
      value: entry.value as never,
      fetched_at: new Date(entry.fetchedAt).toISOString(),
      expires_at: new Date(entry.expiresAt).toISOString(),
    });
  } catch {
    // The cache is an optimisation. Never fail a request because it could not be written.
  }
}

export function cached<T>(key: string, ttlSec: number, fetcher: () => Promise<T>, opts: CacheOpts = {}): Promise<Cached<T>> {
  const now = Date.now();
  const hit = mem.get(key);
  if (hit && hit.expiresAt > now) {
    return Promise.resolve({ data: hit.value as T, fetchedAt: new Date(hit.fetchedAt).toISOString(), stale: false });
  }
  const running = inflight.get(key);
  if (running) return running as Promise<Cached<T>>;

  const job = (async (): Promise<Cached<T>> => {
    const staleMs = (opts.staleSec ?? 6 * 3600) * 1000;
    let persisted: Entry | null = null;
    if (opts.persist) {
      persisted = await readPersisted(key);
      if (persisted && persisted.expiresAt > Date.now()) {
        mem.set(key, persisted);
        return { data: persisted.value as T, fetchedAt: new Date(persisted.fetchedAt).toISOString(), stale: false };
      }
    }
    const fallback = (err: unknown): Cached<T> => {
      const old = hit ?? persisted;
      if (old && Date.now() - old.expiresAt < staleMs) {
        return { data: old.value as T, fetchedAt: new Date(old.fetchedAt).toISOString(), stale: true };
      }
      throw err;
    };
    if (opts.provider && coolingDown(opts.provider) > 0) {
      return fallback(new Error(`${opts.provider} is rate limited; retry in ${coolingDown(opts.provider)}s`));
    }
    try {
      const value = await fetcher();
      const entry: Entry = { value, fetchedAt: Date.now(), expiresAt: Date.now() + ttlSec * 1000 };
      mem.set(key, entry);
      if (opts.persist) await writePersisted(key, entry);
      return { data: value, fetchedAt: new Date(entry.fetchedAt).toISOString(), stale: false };
    } catch (err) {
      return fallback(err);
    }
  })().finally(() => inflight.delete(key));

  inflight.set(key, job as Promise<Cached<unknown>>);
  return job;
}

/** Cache that returns null instead of throwing when nothing is available. */
export async function cachedOrNull<T>(key: string, ttlSec: number, fetcher: () => Promise<T>, opts: CacheOpts = {}): Promise<Cached<T> | null> {
  try {
    return await cached(key, ttlSec, fetcher, opts);
  } catch (err) {
    console.error(`[cache] ${key} unavailable:`, err instanceof Error ? err.message : err);
    return null;
  }
}
