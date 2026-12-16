import { getCandles, getMarkets, RANGES, type RangeKey } from "@/lib/hyperliquid";
import { json } from "@/lib/route";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const coin = sp.get("coin") ?? "";
  const range = (sp.get("range") ?? "7D") as RangeKey;
  if (!Object.prototype.hasOwnProperty.call(RANGES, range)) return json({ ok: false, error: "bad_range" }, undefined, 400);
  try {
    // Only coins Hyperliquid itself lists may be requested, so arbitrary input never reaches the upstream.
    const { data: m } = await getMarkets();
    if (!m.markets[coin]) return json({ ok: false, error: "unknown_coin" }, undefined, 404);
    const { data, fetchedAt, stale } = await getCandles(coin, range);
    return json({ ok: true, coin, range, interval: RANGES[range].interval, candles: data, fetchedAt, stale, source: "Hyperliquid candleSnapshot" });
  } catch {
    return json({ ok: false, error: "candles_unavailable" }, undefined, 503);
  }
}
