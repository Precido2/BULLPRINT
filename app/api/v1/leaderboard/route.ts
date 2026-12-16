import * as C from "@/lib/centaur";
import { cachedOrNull } from "@/lib/data-cache";
import { traderDirectory } from "@/lib/trader-intelligence";
import { api, ApiError, enumParam, intParam, preflight } from "@/lib/public-api";
export const dynamic = "force-dynamic";
export const OPTIONS = preflight;

const METRICS = ["win_rate", "median_return", "avg_return"] as const;
const WINDOWS = ["7D", "30D"] as const;

export const GET = (req: Request) => api(req, async (sp) => {
  const metric = enumParam(sp, "metric", METRICS, "win_rate")!;
  const window = enumParam(sp, "window", WINDOWS, "30D")!;
  const minPositions = intParam(sp, "minPositions", 5, 1, 50);
  const limit = intParam(sp, "limit", 25, 1, 25);
  const res = await cachedOrNull(`c:rank:pub:${metric}:${window}:${minPositions}`, 600, () => C.fetchTraderRankings({ metric, window, minPositions, limit: 25 }), { persist: true, provider: "centaur" });
  if (!res) throw new ApiError(503, "unavailable", "Rankings are temporarily unavailable.");
  const rows = res.data.results.slice(0, limit);
  const dir = await traderDirectory(rows.map((r) => r.traderId));
  return {
    maxAge: 120,
    data: rows.map((r) => {
      const p = r.timeBasedPerformance, t = dir.get(r.traderId);
      return {
        rank: r.rank, metricValue: r.metricValue,
        trader: { id: r.traderId, name: t?.name ?? `Trader #${r.traderId}`, handle: t?.slug ?? null },
        winRatePct: p?.winRatePercentage ?? null, avgReturnPct: p?.averageReturnPercentage ?? null, medianReturnPct: p?.medianReturnPercentage ?? null,
        scoredPositions: p?.coverage.scoredPositionsCount ?? null, sampledPositions: p?.coverage.sampledPositionsCount ?? null,
      };
    }),
    meta: { metric, window, minPositions, fetchedAt: res.fetchedAt, stale: res.stale },
  };
});
