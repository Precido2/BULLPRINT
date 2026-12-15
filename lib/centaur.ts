// Thin Centaur REST client. Server-only: CENTAUR_API_KEY never leaves the server.
// Response envelope is { success, data, requestId }; we unwrap `data`.
// Field names below follow docs.centaur.io OpenAPI v2 (feed, positions, traders/stats).
const BASE = "https://api.centaur.io/v2";

export class CentaurError extends Error {
  status: number;
  retryAfter?: number;
  constructor(status: number, message: string, retryAfter?: number) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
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
  openPrice: number | null;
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
  const res = await fetch(url, { headers: { "x-api-key": apiKey }, cache: "no-store" });
  if (!res.ok) {
    const retryAfter = Number(res.headers.get("retry-after")) || undefined;
    throw new CentaurError(res.status, `Centaur ${path} failed with HTTP ${res.status}`, retryAfter);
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
