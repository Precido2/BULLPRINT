// Server-side aggregation: turns stored feed data plus cached Centaur reads into dashboard,
// leaderboard and profile models. Every number here comes from real data; nothing is estimated.
import { db } from "./supabase";
import { cached, cachedOrNull, type Cached } from "./data-cache";
import * as C from "./centaur";
import type { FeedEvent, FeedGroup, TraderStat } from "./centaur";

export type ActivityRow = { id: string; traderId: number; writtenAt: string; events: FeedEvent[] };
export type TraderLite = { id: number; name: string; slug: string | null; avatar_url: string | null };
export type AssetLite = { id: number; name: string; symbol: string; slug: string | null; logo_url: string | null };

const PAGE = 1000;

/** Events-only view of stored feed groups (no source text), cached briefly. */
export async function loadActivity(days: number): Promise<ActivityRow[]> {
  const { data } = await cached(`act:${days}`, 45, async () => {
    const since = new Date(Date.now() - days * 86400e3).toISOString();
    const rows: ActivityRow[] = [];
    for (let from = 0; from < 5 * PAGE; from += PAGE) {
      const { data, error } = await db()
        .from("feed_groups")
        .select("id, trader_id, written_at, events:payload->events")
        .gte("written_at", since)
        .order("written_at", { ascending: false })
        .range(from, from + PAGE - 1);
      if (error) throw new Error(`activity read: ${error.message}`);
      for (const r of data ?? []) rows.push({ id: r.id as string, traderId: Number(r.trader_id), writtenAt: r.written_at as string, events: (r.events as FeedEvent[]) ?? [] });
      if ((data?.length ?? 0) < PAGE) break;
    }
    return rows;
  });
  return data;
}

export const isFreshOpen = (e: FeedEvent) => e.type === "open" && !e.retrospective;

// ---------------- directories (DB first, Centaur directory as fallback) ----------------

export async function traderDirectory(ids: number[]): Promise<Map<number, TraderLite>> {
  const want = [...new Set(ids)];
  const out = new Map<number, TraderLite>();
  if (!want.length) return out;
  for (let i = 0; i < want.length; i += 200) {
    const { data } = await db().from("traders").select("id, name, slug, avatar_url").in("id", want.slice(i, i + 200));
    for (const t of data ?? []) out.set(Number(t.id), { id: Number(t.id), name: t.name, slug: t.slug, avatar_url: t.avatar_url });
  }
  const missing = want.filter((id) => !out.has(id));
  if (missing.length) {
    const res = await cachedOrNull(`dir:${missing.slice(0, 60).join(",")}`, 3600, () => C.fetchTraderDirectory(missing), { persist: true, provider: "centaur" });
    for (const t of res?.data ?? []) {
      out.set(t.id, { id: t.id, name: t.name, slug: t.slug, avatar_url: t.avatarUrl });
    }
  }
  return out;
}

export async function assetDirectory(ids?: number[]): Promise<Map<number, AssetLite>> {
  const out = new Map<number, AssetLite>();
  const sb = db();
  if (!ids) {
    const { data } = await sb.from("assets").select("id, name, symbol, slug, logo_url").limit(2000);
    for (const a of data ?? []) out.set(Number(a.id), { id: Number(a.id), name: a.name, symbol: a.symbol, slug: a.slug, logo_url: a.logo_url });
    return out;
  }
  const want = [...new Set(ids)];
  if (!want.length) return out;
  const { data } = await sb.from("assets").select("id, name, symbol, slug, logo_url").in("id", want);
  for (const a of data ?? []) out.set(Number(a.id), { id: Number(a.id), name: a.name, symbol: a.symbol, slug: a.slug, logo_url: a.logo_url });
  const missing = want.filter((id) => !out.has(id));
  if (missing.length) {
    const res = await cachedOrNull(`assets:${missing.slice(0, 60).join(",")}`, 3600, () => C.fetchAssetsByIds(missing), { persist: true, provider: "centaur" });
    for (const a of res?.data ?? []) out.set(a.id, { id: a.id, name: a.name, symbol: a.symbol, slug: a.slug, logo_url: a.logoUrl });
  }
  return out;
}

// ---------------- activity aggregates ----------------

export type Crowd = { assetId: number; symbol: string; name: string; logoUrl: string | null; slug: string | null; long: number; short: number; calls: number; traders: number };

export function crowdFromActivity(rows: ActivityRow[]): Crowd[] {
  const m = new Map<number, Crowd & { set: Set<number> }>();
  for (const r of rows) {
    for (const e of r.events) {
      if (!isFreshOpen(e)) continue;
      const c = m.get(e.assetId) ?? { assetId: e.assetId, symbol: e.asset.symbol, name: e.asset.name, logoUrl: e.asset.logoUrl, slug: e.asset.slug, long: 0, short: 0, calls: 0, traders: 0, set: new Set<number>() };
      if (e.direction === "long") c.long++;
      else c.short++;
      c.calls++;
      c.set.add(e.traderId);
      m.set(e.assetId, c);
    }
  }
  return [...m.values()].map(({ set, ...c }) => ({ ...c, traders: set.size })).sort((a, b) => b.traders - a.traders || b.calls - a.calls);
}

export function callsByTrader(rows: ActivityRow[]): Map<number, { groups: number; opens: number; last: string }> {
  const m = new Map<number, { groups: number; opens: number; last: string }>();
  for (const r of rows) {
    const c = m.get(r.traderId) ?? { groups: 0, opens: 0, last: r.writtenAt };
    c.groups++;
    c.opens += r.events.filter(isFreshOpen).length;
    if (r.writtenAt > c.last) c.last = r.writtenAt;
    m.set(r.traderId, c);
  }
  return m;
}

export async function followCounts(): Promise<Map<number, number>> {
  const { data } = await cached("follow-counts", 60, async () => {
    const m: Record<number, number> = {};
    const { data, error } = await db().from("follows").select("trader_id").limit(20000);
    if (error) throw new Error(error.message);
    for (const r of data ?? []) m[Number(r.trader_id)] = (m[Number(r.trader_id)] ?? 0) + 1;
    return m;
  });
  return new Map(Object.entries(data).map(([k, v]) => [Number(k), v]));
}

// ---------------- cached Centaur reads ----------------

const opts = { persist: true, provider: "centaur" } as const;
const idKey = (ids: number[]) => [...new Set(ids)].sort((a, b) => a - b).join(",");

/** 30D/7D/1D stats for a set of traders. One request per 200 traders, shared via the persistent cache. */
export async function cachedTraderStats(ids: number[]): Promise<Cached<Map<number, TraderStat>> | null> {
  const uniq = [...new Set(ids)].sort((a, b) => a - b).slice(0, 400);
  if (!uniq.length) return null;
  const res = await cachedOrNull(`c:stats:${idKey(uniq).slice(0, 400)}`, 600, async () => {
    const rows = await C.fetchTraderStatsBulk(uniq);
    return Object.fromEntries(rows.map((r) => [r.traderId, r])) as Record<number, TraderStat>;
  }, opts);
  if (!res) return null;
  return { ...res, data: new Map(Object.entries(res.data).map(([k, v]) => [Number(k), v])) };
}

export type OpenBook = { assetId: number; long: number; short: number; total: number; holders: number; priced: number; avgReturn: number | null; truncated: boolean };

export function summarizeOpenBook(assetId: number, ps: C.OpenPosition[], truncated = false): OpenBook {
  const holders = new Set<number>();
  let long = 0, short = 0, priced = 0, sum = 0;
  for (const p of ps) {
    holders.add(p.traderId);
    if (p.direction === "long") long++;
    else short++;
    if (p.currentReturnPercentage !== null) { priced++; sum += p.currentReturnPercentage; }
  }
  return { assetId, long, short, total: ps.length, holders: holders.size, priced, avgReturn: priced ? sum / priced : null, truncated };
}

/** Current open Centaur positions on one asset (GET /v2/positions/open?assetIds=). */
export async function cachedOpenBook(assetId: number): Promise<Cached<{ book: OpenBook; positions: C.OpenPosition[] }> | null> {
  return cachedOrNull(`c:openbook:${assetId}`, 300, async () => {
    const positions = await C.fetchOpenPositionsForAssets([assetId], 3);
    return { book: summarizeOpenBook(assetId, positions, positions.length >= 600), positions };
  }, opts);
}

export async function cachedTrending(windowDays: 1 | 7 | 30 = 7) {
  return cachedOrNull(`c:trending:${windowDays}`, 600, () => C.fetchTrending(windowDays), opts);
}

// ---------------- dashboard model ----------------

export type DashboardModel = {
  generatedAt: string;
  counts: { traders: number; active24h: number; opens24h: number; assets: number; calls24h: number };
  crowd7d: Crowd[];
  mostCrowded: Crowd | null;
  mostActive: { trader: TraderLite; groups: number; opens: number }[];
  openBook: { long: number; short: number; assets: number; holders: number; fetchedAt: string | null; stale: boolean } | null;
  openBooks: Map<number, OpenBook>;
  avgPerf: { value: number | null; sample: number; fetchedAt: string | null; stale: boolean } | null;
  trending: { rows: (C.TrendingRow & { symbol: string })[]; fetchedAt: string; stale: boolean } | null;
  pulse24h: { long: number; short: number };
};

export async function buildDashboard(): Promise<DashboardModel> {
  const sb = db();
  const [a7, tCount, aCount] = await Promise.all([
    loadActivity(7),
    sb.from("traders").select("*", { count: "exact", head: true }),
    sb.from("assets").select("*", { count: "exact", head: true }),
  ]);
  const cutoff24 = Date.now() - 86400e3;
  const a24 = a7.filter((r) => new Date(r.writtenAt).getTime() >= cutoff24);
  const opens24 = a24.flatMap((r) => r.events.filter(isFreshOpen));
  const crowd7d = crowdFromActivity(a7);
  const byTrader = callsByTrader(a7);

  const topIds = [...byTrader.entries()].sort((a, b) => b[1].groups - a[1].groups).slice(0, 3).map(([id]) => id);
  const dir = await traderDirectory(topIds);

  // Open book across the most-called assets (real current open positions from Centaur).
  const topAssets = crowd7d.slice(0, 6);
  const books = await Promise.all(topAssets.map((c) => cachedOpenBook(c.assetId)));
  const openBooks = new Map<number, OpenBook>();
  let long = 0, short = 0, holders = 0, newest: string | null = null, anyStale = false;
  books.forEach((b) => {
    if (!b) return;
    openBooks.set(b.data.book.assetId, b.data.book);
    long += b.data.book.long; short += b.data.book.short; holders += b.data.book.holders;
    if (!newest || b.fetchedAt > newest) newest = b.fetchedAt;
    anyStale ||= b.stale;
  });

  const statsRes = await cachedTraderStats([...byTrader.keys()].slice(0, 200));
  let avgPerf: DashboardModel["avgPerf"] = null;
  if (statsRes) {
    const vals: number[] = [];
    for (const s of statsRes.data.values()) {
      const p = s.summary.timeBasedPerformances["30D"];
      if (p.averageReturnPercentage !== null && p.coverage.scoredPositionsCount >= 3) vals.push(p.averageReturnPercentage);
    }
    avgPerf = { value: vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : null, sample: vals.length, fetchedAt: statsRes.fetchedAt, stale: statsRes.stale };
  }

  const trendRes = await cachedTrending(7);
  const symbolOf = new Map<number, string>();
  for (const c of crowd7d) symbolOf.set(c.assetId, c.symbol);
  const missingSyms = (trendRes?.data.results ?? []).map((r) => r.assetId).filter((id) => !symbolOf.has(id));
  if (missingSyms.length) for (const [id, a] of await assetDirectory(missingSyms)) symbolOf.set(id, a.symbol);

  return {
    generatedAt: new Date().toISOString(),
    counts: { traders: tCount.count ?? 0, active24h: new Set(a24.map((r) => r.traderId)).size, opens24h: opens24.length, assets: aCount.count ?? 0, calls24h: a24.length },
    crowd7d,
    mostCrowded: crowd7d[0] ?? null,
    mostActive: topIds.flatMap((id) => {
      const t = dir.get(id); const c = byTrader.get(id);
      return t && c ? [{ trader: t, groups: c.groups, opens: c.opens }] : [];
    }),
    openBook: books.some(Boolean) ? { long, short, assets: openBooks.size, holders, fetchedAt: newest, stale: anyStale } : null,
    openBooks,
    avgPerf,
    trending: trendRes ? { rows: trendRes.data.results.slice(0, 8).map((r) => ({ ...r, symbol: symbolOf.get(r.assetId) ?? `#${r.assetId}` })), fetchedAt: trendRes.fetchedAt, stale: trendRes.stale } : null,
    pulse24h: { long: opens24.filter((e) => e.direction === "long").length, short: opens24.filter((e) => e.direction === "short").length },
  };
}

export type { FeedGroup };
