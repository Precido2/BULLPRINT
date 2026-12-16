// Thin Centaur REST client. Server-only: CENTAUR_API_KEY never leaves the server.
// Response envelope is { success, data, requestId }; we unwrap `data`.
// Field names below follow docs.centaur.io OpenAPI v2 (feed, positions, traders/stats).
const BASE = "https://api.centaur.io/v2";

import { startCooldown, coolingDown } from "./data-cache";

export class CentaurError extends Error {
  status: number;
  retryAfter?: number;
  code?: string;
  constructor(status: number, message: string, retryAfter?: number, code?: string) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
    this.code = code;
  }
}

export type Asset = { id: number; name: string; symbol: string; slug: string | null; logoUrl: string | null };

export type FeedEvent = {
  id: number;
  type: "open" | "close" | "increase" | "decrease";
  direction: "long" | "short";
  price: number | null;
  priceStatus: "final" | "provisional" | null;
  quoteSymbol: string | null;
  timeOfEvent: string;
  assumed: boolean;
  retrospective: boolean;
  positionId: number;
  traderId: number;
  assetId: number;
  asset: Asset;
};

export type FeedGroup = {
  id: string;
  writtenAt: string;
  source: {
    platform: "TELEGRAM" | "X";
    url: string | null;
    text: string | null;
    attachments: { type: string; url: string }[];
    identity: { displayName: string | null; handle: string | null } | null;
  };
  trader: { id: number; name: string; slug: string | null; avatarUrl: string | null };
  events: FeedEvent[];
  views: unknown[];
};

export type FeedPage = {
  results: FeedGroup[];
  meta: { hasMore: boolean; nextCursor: string | null };
};

export type PerfWindow = {
  window: "1D" | "7D" | "30D";
  winRatePercentage: number | null;
  averageReturnPercentage: number | null;
  medianReturnPercentage: number | null;
  positionsCount: number;
  coverage: { sampledPositionsCount: number; scoredPositionsCount: number; ratio: number };
};

export type TraderStat = {
  traderId: number;
  summary: {
    timeBasedPerformances: { "1D": PerfWindow; "7D": PerfWindow; "30D": PerfWindow };
  };
};

export type OpenPosition = {
  id: number;
  direction: "long" | "short";
  openAt?: string;
  openPrice: number | null;
  openPriceStatus?: "final" | "provisional" | null;
  quoteSymbol?: string | null;
  currentPrice: number | null;
  currentReturnPercentage: number | null;
  traderId: number;
  assetId: number;
};

async function call<T>(path: string, params: Record<string, string | number | undefined>): Promise<T> {
  const apiKey = process.env.CENTAUR_API_KEY;
  if (!apiKey) throw new CentaurError(0, "CENTAUR_API_KEY is not configured");
  const url = new URL(BASE + path);
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== "") url.searchParams.set(k, String(v));
  }
  const wait = coolingDown("centaur");
  if (wait > 0) throw new CentaurError(429, `Centaur rate limited; retry in ${wait}s`, wait, "RATE_LIMITED");
  const res = await fetch(url, { headers: { "x-api-key": apiKey }, cache: "no-store", signal: AbortSignal.timeout(20000) });
  if (!res.ok) {
    const retryAfter = Number(res.headers.get("retry-after")) || undefined;
    if (res.status === 429) startCooldown("centaur", retryAfter ?? 60);
    let code: string | undefined;
    try {
      code = ((await res.json()) as { error?: { code?: string } }).error?.code;
    } catch {
      /* body is optional */
    }
    throw new CentaurError(res.status, `Centaur ${path} failed with HTTP ${res.status}${code ? ` (${code})` : ""}`, retryAfter, code);
  }
  const body = (await res.json()) as { success: boolean; data: T };
  return body.data;
}

/** Trade events feed. Pass `since` (watermark) to poll for changes; `cursor` to page back. Never send both. */
export function fetchFeed(opts: { since?: string; cursor?: string; limit?: number }): Promise<FeedPage> {
  return call<FeedPage>("/feed", { kinds: "trade", since: opts.since, cursor: opts.cursor, limit: opts.limit ?? 50 });
}

/** Aggregate stats (win rate, returns) for up to 200 trader IDs in one request. */
export async function fetchTraderStats(traderIds: number[]): Promise<TraderStat[]> {
  if (!traderIds.length) return [];
  const data = await call<{ results: TraderStat[] }>("/traders/stats", { traderIds: traderIds.join(",") });
  return data.results;
}

/** Currently open positions for the given traders, with best-effort live return. */
export async function fetchOpenPositions(traderIds: number[]): Promise<OpenPosition[]> {
  if (!traderIds.length) return [];
  const data = await call<{ results: OpenPosition[] }>("/positions/open", { traderIds: traderIds.join(",") });
  return data.results;
}


// ---------------------------------------------------------------------------------------------
// BULLPRINT 2.0 additions. Every path, parameter and field below was checked against
// docs.centaur.io (openapi-v2.json). All calls are scope-gated: a key without the scope gets 403,
// which callers treat as "unavailable" and degrade gracefully.
// ---------------------------------------------------------------------------------------------

const chunk = <T,>(arr: T[], n: number): T[][] => {
  const out: T[][] = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
};

/** GET /v2/traders/stats for any number of traders (the API caps a request at 200 IDs). */
export async function fetchTraderStatsBulk(traderIds: number[]): Promise<TraderStat[]> {
  const out: TraderStat[] = [];
  for (const ids of chunk([...new Set(traderIds)], 200)) out.push(...(await fetchTraderStats(ids)));
  return out;
}

export type DirectionBias = { label: "long" | "short" | "neutral"; longCount: number; shortCount: number; longPercentage: number | null; shortPercentage: number | null };

export type RankMetric = "event_count" | "position_count" | "win_rate" | "avg_return" | "median_return" | "sharpe_ratio";
export type TraderRanking = {
  traderId: number;
  rank: number;
  metricValue: number | null;
  eventCount: number;
  positionCount: number;
  directionBias: DirectionBias;
  timeBasedPerformance: null | {
    window: "1D" | "7D" | "30D";
    averageReturnPercentage: number | null;
    medianReturnPercentage: number | null;
    winRatePercentage: number | null;
    sharpeRatio: number | null;
    positionsCount: number;
    coverage: { sampledPositionsCount: number; scoredPositionsCount: number; ratio: number };
  };
};

/** GET /v2/traders/rankings: server-side ranking by activity or performance. Max 50 rows, no paging. */
export async function fetchTraderRankings(o: {
  metric: RankMetric;
  window?: "1D" | "7D" | "30D";
  minPositions?: number;
  assetIds?: number[];
  direction?: "long" | "short";
  startTime?: string;
  endTime?: string;
  limit?: number;
}): Promise<{ results: TraderRanking[]; totalCandidates: number; appliedTimeRange: { startTime: string | null; endTime: string | null } }> {
  const data = await call<{
    results: TraderRanking[];
    meta: { totalCandidates: number };
    filtersApplied: { appliedTimeRange: { startTime: string | null; endTime: string | null } };
  }>("/traders/rankings", {
    metric: o.metric,
    timeBasedPerformanceWindow: o.window,
    minPositions: o.minPositions,
    assetIds: o.assetIds?.join(","),
    direction: o.direction,
    startTime: o.startTime,
    endTime: o.endTime,
    limit: o.limit ?? 25,
  });
  return { results: data.results, totalCandidates: data.meta.totalCandidates, appliedTimeRange: data.filtersApplied.appliedTimeRange };
}

export type TraderIdentity = { id: number; name: string; slug: string | null; avatarUrl: string | null };

/** GET /v2/traders (directory.read): identities for trader IDs that have never appeared in our feed. */
export async function fetchTraderDirectory(traderIds: number[]): Promise<TraderIdentity[]> {
  const out: TraderIdentity[] = [];
  for (const ids of chunk([...new Set(traderIds)], 200)) {
    const data = await call<{ results: TraderIdentity[] }>("/traders", { traderIds: ids.join(","), limit: 200 });
    out.push(...data.results);
  }
  return out;
}

export type AssetRow = Asset & { assetClass?: string; resolvedAssetClass?: string };

/** GET /v2/assets (directory.read): asset metadata for IDs we have not seen in the feed. */
export async function fetchAssetsByIds(assetIds: number[]): Promise<AssetRow[]> {
  const out: AssetRow[] = [];
  for (const ids of chunk([...new Set(assetIds)], 200)) {
    const data = await call<{ results: AssetRow[] }>("/assets", { assetIds: ids.join(","), limit: 200 });
    out.push(...data.results);
  }
  return out;
}

export type AssetStat = { assetId: number; summary: { marketPositioning: DirectionBias; topTraderIds: { long: number[]; short: number[] } } };

/** GET /v2/assets/stats. Counts cover positions opened inside [startTime, endTime], open OR closed. */
export async function fetchAssetStats(assetIds: number[], o: { startTime?: string; endTime?: string; direction?: "long" | "short" } = {}): Promise<AssetStat[]> {
  const out: AssetStat[] = [];
  for (const ids of chunk([...new Set(assetIds)], 200)) {
    const data = await call<{ results: AssetStat[] }>("/assets/stats", { assetIds: ids.join(","), startTime: o.startTime, endTime: o.endTime, direction: o.direction });
    out.push(...data.results);
  }
  return out;
}

/** GET /v2/positions/open filtered by asset (assetIds, up to 3 pages of 200). Current open book for one asset. */
export async function fetchOpenPositionsForAssets(assetIds: number[], maxPages = 3): Promise<OpenPosition[]> {
  if (!assetIds.length) return [];
  const out: OpenPosition[] = [];
  let cursor: string | undefined;
  for (let i = 0; i < maxPages; i++) {
    const data = await call<{ results: OpenPosition[]; meta: { hasMore: boolean; nextCursor: string | null } }>("/positions/open", {
      assetIds: assetIds.join(","),
      limit: 200,
      cursor,
    });
    out.push(...data.results);
    if (!data.meta.hasMore || !data.meta.nextCursor) break;
    cursor = data.meta.nextCursor;
  }
  return out;
}

export type PerfStatus = "ready" | "too_young" | "missing_forward_price" | "missing_entry_price" | "zero_entry_price" | "calculation_error";
export type PositionPerf = { window: "1D" | "7D" | "30D"; status: PerfStatus; returnPercentage: number | null } | null;
export type HistoricalPosition = {
  id: number;
  direction: "long" | "short";
  openAt: string;
  openPrice: number | null;
  openPriceStatus: "final" | "provisional" | null;
  quoteSymbol: string | null;
  timeBasedPerformances: { "1D": PositionPerf; "7D": PositionPerf; "30D": PositionPerf };
  traderId: number;
  assetId: number;
};

/** GET /v2/positions: one trader's position history (open and closed) with fixed-window returns. */
export async function fetchPositionHistory(traderId: number, o: { startTime?: string; maxPages?: number } = {}): Promise<{ positions: HistoricalPosition[]; truncated: boolean }> {
  const out: HistoricalPosition[] = [];
  let cursor: string | undefined;
  let hasMore = false;
  const pages = o.maxPages ?? 3;
  for (let i = 0; i < pages; i++) {
    const data = await call<{ results: HistoricalPosition[]; meta: { hasMore: boolean; nextCursor: string | null } }>("/positions", {
      traderIds: traderId,
      startTime: o.startTime,
      limit: 200,
      cursor,
    });
    out.push(...data.results);
    hasMore = data.meta.hasMore && !!data.meta.nextCursor;
    if (!hasMore) break;
    cursor = data.meta.nextCursor ?? undefined;
  }
  return { positions: out, truncated: hasMore };
}

export type TrendingRow = {
  assetId: number;
  direction: "long" | "short";
  traderCount: number;
  positionCount: number;
  openReturnPercent: number | null;
  priceStatus: "available" | "missing" | "failed";
  countBefore: number;
  netNow: number;
  netBefore: number;
  delta: number;
};

/** GET /v2/signals/trending (Position Intelligence): net open positioning now vs `windowDays` ago. */
export async function fetchTrending(windowDays: 1 | 7 | 30 = 7): Promise<{ results: TrendingRow[]; calculationAt: string }> {
  const data = await call<{ results: TrendingRow[]; calculationAt: string }>("/signals/trending", { windowDays, limit: 50 });
  return { results: data.results, calculationAt: data.calculationAt };
}
