// Shared plumbing for the public, read-only BULLPRINT API (/api/v1).
// Every endpoint serves cached data, so API traffic never multiplies upstream requests.
import { NextResponse } from "next/server";
import { toPlainText } from "./text";
import type { FeedItem } from "./feed";
import type { PerfWindow } from "./centaur";

export const API_VERSION = "v1";
export const RATE_LIMIT = 60; // requests per minute per client
const WINDOW_MS = 60_000;

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) { super(message); }
}

const CORS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "content-type",
  "access-control-expose-headers": "x-ratelimit-limit, x-ratelimit-remaining, x-ratelimit-reset, retry-after",
  "access-control-max-age": "86400",
};

// Best-effort fixed window per client address. Each server instance keeps its own counters.
const hits = new Map<string, { n: number; reset: number }>();
function clientId(req: Request) {
  const h = req.headers;
  return (h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? "anon").trim();
}
function take(id: string) {
  const now = Date.now();
  if (hits.size > 5000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
  let h = hits.get(id);
  if (!h || h.reset < now) { h = { n: 0, reset: now + WINDOW_MS }; hits.set(id, h); }
  h.n++;
  return { ok: h.n <= RATE_LIMIT, remaining: Math.max(0, RATE_LIMIT - h.n), reset: Math.ceil(h.reset / 1000), retry: Math.max(1, Math.ceil((h.reset - now) / 1000)) };
}

export const SOURCES = ["Centaur (trader calls and statistics)", "Hyperliquid (market data)"];
const NOTICE = "Informational only. Not financial advice. Market move since entry is a price comparison, not trader profit or loss.";

export const preflight = () => new NextResponse(null, { status: 204, headers: CORS });

type Result = { data: unknown; maxAge?: number; meta?: Record<string, unknown> };

export async function api(req: Request, handler: (sp: URLSearchParams) => Promise<Result>) {
  const rl = take(clientId(req));
  const rlHeaders = { "x-ratelimit-limit": String(RATE_LIMIT), "x-ratelimit-remaining": String(rl.remaining), "x-ratelimit-reset": String(rl.reset) };
  if (!rl.ok) {
    return NextResponse.json(
      { ok: false, error: { code: "rate_limited", message: `Limit is ${RATE_LIMIT} requests per minute. Retry in ${rl.retry}s.` } },
      { status: 429, headers: { ...CORS, ...rlHeaders, "retry-after": String(rl.retry), "cache-control": "no-store" } },
    );
  }
  try {
    const { data, maxAge = 15, meta } = await handler(new URL(req.url).searchParams);
    return NextResponse.json(
      { ok: true, data, meta: { version: API_VERSION, generatedAt: new Date().toISOString(), sources: SOURCES, notice: NOTICE, ...meta } },
      { headers: { ...CORS, ...rlHeaders, "cache-control": `public, s-maxage=${maxAge}, stale-while-revalidate=${maxAge * 4}` } },
    );
  } catch (err) {
    const e = err instanceof ApiError ? err : new ApiError(503, "unavailable", "Data is temporarily unavailable. Try again shortly.");
    if (!(err instanceof ApiError)) console.error("public api failed", err instanceof Error ? err.message : err);
    return NextResponse.json({ ok: false, error: { code: e.code, message: e.message } }, { status: e.status, headers: { ...CORS, ...rlHeaders, "cache-control": "no-store" } });
  }
}

export function intParam(sp: URLSearchParams, name: string, def: number, min: number, max: number) {
  const raw = sp.get(name);
  if (raw === null || raw === "") return def;
  const n = Number(raw);
  if (!Number.isInteger(n) || n < min || n > max) throw new ApiError(400, "bad_parameter", `${name} must be a whole number from ${min} to ${max}.`);
  return n;
}
export function enumParam<T extends string>(sp: URLSearchParams, name: string, allowed: readonly T[], def?: T): T | undefined {
  const raw = sp.get(name);
  if (raw === null || raw === "") return def;
  if (!(allowed as readonly string[]).includes(raw)) throw new ApiError(400, "bad_parameter", `${name} must be one of: ${allowed.join(", ")}.`);
  return raw as T;
}
export function idParam(raw: string, name = "id") {
  const n = Number(raw);
  if (!Number.isInteger(n) || n <= 0) throw new ApiError(400, "bad_parameter", `${name} must be a positive whole number.`);
  return n;
}

// ---- public shapes (stable field names, no internal ids or follower data) ----
export const publicCall = (g: FeedItem) => ({
  id: g.id,
  postedAt: g.writtenAt,
  platform: g.source.platform,
  postUrl: g.source.url,
  text: toPlainText(g.source.text, 1000),
  trader: { id: g.trader.id, name: g.trader.name, handle: g.trader.slug },
  events: g.events.map((e) => {
    const m = g.market[e.id];
    return {
      id: e.id, type: e.type, direction: e.direction,
      asset: { id: e.asset.id, symbol: e.asset.symbol, name: e.asset.name },
      price: e.price, priceStatus: e.priceStatus, eventTime: e.timeOfEvent, assumed: e.assumed, retrospective: e.retrospective,
      market: m ? { coin: m.coin, markPrice: m.current, entryPrice: m.entry, moveSinceEntryPct: m.changePct } : null,
    };
  }),
});

export const publicWindow = (p: PerfWindow) => ({
  positions: p.positionsCount,
  winRatePct: p.winRatePercentage,
  avgReturnPct: p.averageReturnPercentage,
  medianReturnPct: p.medianReturnPercentage,
  scoredPositions: p.coverage.scoredPositionsCount,
  sampledPositions: p.coverage.sampledPositionsCount,
  coverage: p.coverage.ratio,
});
