import { getMarkets } from "@/lib/hyperliquid";
import { api, enumParam, intParam, preflight } from "@/lib/public-api";
import { publicMarket } from "./shape";
export const dynamic = "force-dynamic";
export const OPTIONS = preflight;

const SORTS = ["volume", "openInterest", "change", "funding"] as const;

export const GET = (req: Request) => api(req, async (sp) => {
  const sort = enumParam(sp, "sort", SORTS, "volume")!;
  const limit = intParam(sp, "limit", 50, 1, 200);
  const q = (sp.get("q") ?? "").trim().toUpperCase().slice(0, 16);
  const { data, fetchedAt, stale } = await getMarkets();
  const key = { volume: "dayVolumeUsd", openInterest: "openInterestUsd", change: "change24hPct", funding: "funding" }[sort] as "dayVolumeUsd";
  const rows = Object.values(data.markets)
    .filter((m) => !q || m.coin.toUpperCase().includes(q))
    .sort((a, b) => Math.abs(b[key] ?? -Infinity) - Math.abs(a[key] ?? -Infinity))
    .slice(0, limit)
    .map(publicMarket);
  return { data: rows, maxAge: 10, meta: { count: rows.length, sort, fetchedAt, stale } };
});
