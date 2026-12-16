// Joins Centaur assets with Hyperliquid markets. Centaur positions and Hyperliquid market data are
// separate datasets: nothing here implies Hyperliquid verifies a Centaur trader's position.
import { getMarkets, type Market } from "./hyperliquid";
import type { FeedEvent, FeedGroup } from "./centaur";
import { cachedOrNull } from "./data-cache";

/** Hyperliquid perp that quotes the same crypto asset, or null. Only exact symbol matches on crypto assets
 *  are used; scaled contracts such as kPEPE are skipped because their prices are not comparable. */
export function hlCoinFor(asset: { symbol: string; slug: string | null }, markets: Record<string, Market>): string | null {
  if (!asset.slug || !asset.slug.startsWith("crypto-")) return null;
  const s = asset.symbol.toUpperCase();
  return markets[s] ? s : null;
}

export type EventMarket = { coin: string; current: number; entry: number; changePct: number };

/** Market-price comparison for events that carry a price. NOT trader PnL: it is Hyperliquid's mark price
 *  versus the price Centaur recorded for the event. */
export function marketContext(groups: FeedGroup[], markets: Record<string, Market>): Record<number, EventMarket> {
  const out: Record<number, EventMarket> = {};
  for (const g of groups) {
    for (const e of g.events) {
      if (e.price === null || e.price <= 0) continue;
      const coin = hlCoinFor(e.asset, markets);
      const cur = coin ? markets[coin].markPx : null;
      if (!coin || cur === null) continue;
      out[e.id] = { coin, current: cur, entry: e.price, changePct: (cur / e.price - 1) * 100 };
    }
  }
  return out;
}

export async function loadMarkets() {
  return cachedOrNull("hl:markets:view", 15, async () => (await getMarkets()).data.markets);
}

export type MarketStatus = {
  state: "live" | "delayed" | "offline";
  fetchedAt: string | null;
  btc: Market | null;
  eth: Market | null;
  sol: Market | null;
  hype: Market | null;
  totalOpenInterestUsd: number | null;
  totalVolumeUsd: number | null;
  markets: number;
};

export async function getMarketStatus(): Promise<MarketStatus> {
  try {
    const { data, fetchedAt, stale } = await getMarkets();
    const m = data.markets;
    const vals = Object.values(m);
    const sum = (f: (x: Market) => number | null) => vals.reduce((a, x) => a + (f(x) ?? 0), 0);
    const age = Date.now() - new Date(fetchedAt).getTime();
    return {
      state: stale || age > 120_000 ? "delayed" : "live",
      fetchedAt,
      btc: m.BTC ?? null,
      eth: m.ETH ?? null,
      sol: m.SOL ?? null,
      hype: m.HYPE ?? null,
      totalOpenInterestUsd: sum((x) => x.openInterestUsd),
      totalVolumeUsd: sum((x) => x.dayVolumeUsd),
      markets: vals.length,
    };
  } catch {
    return { state: "offline", fetchedAt: null, btc: null, eth: null, sol: null, hype: null, totalOpenInterestUsd: null, totalVolumeUsd: null, markets: 0 };
  }
}

export type { FeedEvent, Market };
