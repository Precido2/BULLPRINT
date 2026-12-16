import * as C from "@/lib/centaur";
import { cachedOrNull } from "@/lib/data-cache";
import { crowdFromActivity, followCounts, loadActivity, traderDirectory } from "@/lib/trader-intelligence";
import LeaderboardClient, { type Boards, type LbRow } from "@/components/LeaderboardClient";
import { Reveal, SourceStamp } from "@/components/ui";

export const dynamic = "force-dynamic";
const MIN = 5;
const opts = { persist: true, provider: "centaur" } as const;

type Rank = Awaited<ReturnType<typeof C.fetchTraderRankings>>;

export default async function LeaderboardPage() {
  const act = await loadActivity(7).catch(() => []);
  const topAssets = crowdFromActivity(act).slice(0, 5).map((c) => ({ id: c.assetId, symbol: c.symbol }));
  const since7 = new Date(Date.now() - 7 * 86400e3).toISOString();

  const jobs: [string, () => Promise<Rank>][] = [];
  for (const w of ["7D", "30D"] as const) {
    jobs.push([`median:${w}`, () => C.fetchTraderRankings({ metric: "median_return", window: w, minPositions: MIN, limit: 25 })]);
    jobs.push([`win:${w}`, () => C.fetchTraderRankings({ metric: "win_rate", window: w, minPositions: MIN, limit: 25 })]);
    jobs.push([`avg:${w}`, () => C.fetchTraderRankings({ metric: "avg_return", window: w, minPositions: MIN, limit: 25 })]);
  }
  jobs.push(["active", () => C.fetchTraderRankings({ metric: "position_count", startTime: since7, limit: 25 })]);
  for (const a of topAssets) jobs.push([`asset:${a.id}`, () => C.fetchTraderRankings({ metric: "avg_return", window: "30D", minPositions: 3, assetIds: [a.id], limit: 15 })]);

  const results = await Promise.all(jobs.map(async ([k, fn]) => [k, await cachedOrNull(`c:rank:${k}:${k === "active" ? new Date().toISOString().slice(0, 13) : ""}`, 600, fn, opts)] as const));
  const ids = new Set<number>();
  results.forEach(([, r]) => r?.data.results.forEach((x) => ids.add(x.traderId)));
  const [dir, fc] = await Promise.all([traderDirectory([...ids]), followCounts().catch(() => new Map<number, number>())]);

  const mk = (x: C.TraderRanking): LbRow => {
    const p = x.timeBasedPerformance, d = dir.get(x.traderId);
    return { traderId: x.traderId, name: d?.name ?? `Trader #${x.traderId}`, slug: d?.slug ?? null, avatar: d?.avatar_url ?? null, metric: x.metricValue, win: p?.winRatePercentage ?? null, avg: p?.averageReturnPercentage ?? null, median: p?.medianReturnPercentage ?? null, scored: p?.coverage.scoredPositionsCount ?? 0, sampled: p?.coverage.sampledPositionsCount ?? x.positionCount, positions: x.positionCount, events: x.eventCount, followers: fc.get(x.traderId) ?? 0 };
  };
  const boards: Boards = {};
  for (const [k, r] of results) boards[k] = r ? r.data.results.map(mk) : null;

  // Most followed comes straight from BULLPRINT's own follow data.
  const followed = [...fc.entries()].sort((a, b) => b[1] - a[1]).slice(0, 25);
  const fd = await traderDirectory(followed.map(([id]) => id));
  boards.followed = followed.map(([id, n]) => ({ traderId: id, name: fd.get(id)?.name ?? `Trader #${id}`, slug: fd.get(id)?.slug ?? null, avatar: fd.get(id)?.avatar_url ?? null, metric: n, win: null, avg: null, median: null, scored: 0, sampled: 0, positions: 0, events: 0, followers: n }));

  const newest = results.map(([, r]) => r?.fetchedAt).filter(Boolean).sort().pop() ?? null;
  return (
    <Reveal>
      <h1>Leaderboard</h1>
      <p className="sub">Discover traders by data, not hype. Every row shows how many positions were scored, so you can judge how much weight a statistic deserves.</p>
      <LeaderboardClient boards={boards} assets={topAssets} minPositions={MIN} />
      <div style={{ marginTop: 12 }}><SourceStamp source="Centaur trader rankings · BULLPRINT follows" at={newest} stale={results.some(([, r]) => r?.stale)} /></div>
    </Reveal>
  );
}
