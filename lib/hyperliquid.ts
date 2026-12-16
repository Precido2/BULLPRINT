// Hyperliquid public Info API client. Server-only, no credentials required.
//   POST https://api.hyperliquid.xyz/info
// Only market-level methods are used here: allMids, metaAndAssetCtxs, candleSnapshot, l2Book.
// Wallet-specific methods (clearinghouseState, userFills, openOrders) are intentionally NOT used:
// Centaur trader identities are not mapped to verified Hyperliquid wallets, and Hyperliquid data never
// verifies a Centaur trader's reported position.
import { cached, coolingDown, startCooldown } from "./data-cache";

const URL_INFO = "https://api.hyperliquid.xyz/info";
const PROVIDER = "hyperliquid";

export class HyperliquidError extends Error {
  status: number;
  retryAfter?: number;
  constructor(status: number, message: string, retryAfter?: number) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

async function info<T>(body: Record<string, unknown>): Promise<T> {
  const wait = coolingDown(PROVIDER);
  if (wait > 0) throw new HyperliquidError(429, `Hyperliquid rate limited, retry in ${wait}s`, wait);
  const res = await fetch(URL_INFO, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
  });
  if (res.status === 429) {
    const retryAfter = Number(res.headers.get("retry-after")) || 30;
    startCooldown(PROVIDER, retryAfter);
    throw new HyperliquidError(429, "Hyperliquid rate limited", retryAfter);
  }
  if (!res.ok) throw new HyperliquidError(res.status, `Hyperliquid ${String(body.type)} failed with HTTP ${res.status}`);
  return (await res.json()) as T;
}

const num = (v: unknown): number | null => {
  const n = typeof v === "number" ? v : typeof v === "string" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
};

// ---------- metaAndAssetCtxs ----------
type RawUniverse = { name: string; szDecimals?: number; maxLeverage?: number; isDelisted?: boolean };
type RawCtx = {
  funding?: string; openInterest?: string; prevDayPx?: string; dayNtlVlm?: string;
  premium?: string | null; oraclePx?: string; markPx?: string; midPx?: string | null;
};

export type Market = {
  coin: string;
  maxLeverage: number | null;
  markPx: number | null;
  midPx: number | null;
  oraclePx: number | null;
  /** Current funding rate per hour, as a fraction (0.0000125 = 0.00125%). */
  funding: number | null;
  /** Open interest in coin units. */
  openInterest: number | null;
  /** Open interest notional in USD (open interest x mark price). */
  openInterestUsd: number | null;
  /** 24h notional volume in USD. */
  dayVolumeUsd: number | null;
  prevDayPx: number | null;
  /** (price / prevDayPx - 1) * 100, using mark price. */
  change24hPct: number | null;
  premium: number | null;
};

export type MarketsSnapshot = { markets: Record<string, Market> };

export async function getMarkets() {
  return cached<MarketsSnapshot>("hl:markets", 15, async () => {
    const raw = await info<[{ universe: RawUniverse[] }, RawCtx[]]>({ type: "metaAndAssetCtxs" });
    const [meta, ctxs] = raw;
    const markets: Record<string, Market> = {};
    meta.universe.forEach((u, i) => {
      const c = ctxs[i];
      if (!c || u.isDelisted) return;
      const markPx = num(c.markPx);
      const openInterest = num(c.openInterest);
      const prev = num(c.prevDayPx);
      markets[u.name] = {
        coin: u.name,
        maxLeverage: u.maxLeverage ?? null,
        markPx,
        midPx: num(c.midPx),
        oraclePx: num(c.oraclePx),
        funding: num(c.funding),
        openInterest,
        openInterestUsd: openInterest !== null && markPx !== null ? openInterest * markPx : null,
        dayVolumeUsd: num(c.dayNtlVlm),
        prevDayPx: prev,
        change24hPct: markPx !== null && prev ? (markPx / prev - 1) * 100 : null,
        premium: num(c.premium),
      };
    });
    return { markets };
  });
}

// ---------- allMids ----------
export async function getAllMids() {
  return cached<Record<string, number>>("hl:mids", 5, async () => {
    const raw = await info<Record<string, string>>({ type: "allMids" });
    const out: Record<string, number> = {};
    for (const [k, v] of Object.entries(raw)) {
      const n = num(v);
      if (n !== null && !k.startsWith("@")) out[k] = n; // "@123" keys are spot pairs; perps only
    }
    return out;
  });
}

// ---------- candleSnapshot ----------
export type Candle = { t: number; o: number; h: number; l: number; c: number; v: number };
export const RANGES = {
  "1D": { interval: "15m", ms: 24 * 3600e3, ttl: 30 },
  "7D": { interval: "1h", ms: 7 * 24 * 3600e3, ttl: 60 },
  "30D": { interval: "4h", ms: 30 * 24 * 3600e3, ttl: 120 },
  "90D": { interval: "1d", ms: 90 * 24 * 3600e3, ttl: 300 },
} as const;
export type RangeKey = keyof typeof RANGES;

export async function getCandles(coin: string, range: RangeKey) {
  const r = RANGES[range];
  return cached<Candle[]>(`hl:candles:${coin}:${range}`, r.ttl, async () => {
    const end = Date.now();
    const raw = await info<{ t: number; o: string; h: string; l: string; c: string; v: string }[]>({
      type: "candleSnapshot",
      req: { coin, interval: r.interval, startTime: end - r.ms, endTime: end },
    });
    return raw
      .map((k) => ({ t: k.t, o: num(k.o), h: num(k.h), l: num(k.l), c: num(k.c), v: num(k.v) ?? 0 }))
      .filter((k): k is Candle => k.o !== null && k.h !== null && k.l !== null && k.c !== null);
  });
}

// ---------- l2Book ----------
export type BookLevel = { px: number; sz: number; cum: number };
export type OrderBook = { coin: string; time: number; bids: BookLevel[]; asks: BookLevel[]; spreadPct: number | null; mid: number | null };

export async function getBook(coin: string) {
  return cached<OrderBook>(`hl:book:${coin}`, 5, async () => {
    const raw = await info<{ coin: string; time: number; levels: [{ px: string; sz: string; n: number }[], { px: string; sz: string; n: number }[]] }>({ type: "l2Book", coin });
    const side = (lv: { px: string; sz: string }[]): BookLevel[] => {
      let cum = 0;
      const out: BookLevel[] = [];
      for (const l of lv.slice(0, 20)) {
        const px = num(l.px), sz = num(l.sz);
        if (px === null || sz === null) continue;
        cum += sz;
        out.push({ px, sz, cum });
      }
      return out;
    };
    const bids = side(raw.levels?.[0] ?? []);
    const asks = side(raw.levels?.[1] ?? []);
    const bestBid = bids[0]?.px, bestAsk = asks[0]?.px;
    const mid = bestBid && bestAsk ? (bestBid + bestAsk) / 2 : null;
    return { coin: raw.coin, time: raw.time, bids, asks, mid, spreadPct: mid && bestBid && bestAsk ? ((bestAsk - bestBid) / mid) * 100 : null };
  });
}
