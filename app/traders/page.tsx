import { db } from "@/lib/supabase";
import { readFollowerKey } from "@/lib/identity";
import { callsByTrader, cachedTraderStats, followCounts, loadActivity } from "@/lib/trader-intelligence";
import TradersTable, { type TraderRow } from "@/components/TradersTable";
import { Reveal, SourceStamp } from "@/components/ui";
import { followedSet } from "@/lib/feed";

export const dynamic = "force-dynamic";

export default async function TradersPage() {
  let rows: TraderRow[] = [];
  let error: string | null = null;
  let statsAt: string | null = null, statsStale = false, statsMissing = false;
  try {
    const sb = db();
    const [{ data: traders }, act, fc, followed] = await Promise.all([
      sb.from("traders").select("id, name, slug, avatar_url").limit(500),
      loadActivity(7), followCounts(), followedSet(readFollowerKey()),
    ]);
    const calls = callsByTrader(act);
    const ids = (traders ?? []).map((t) => Number(t.id));
    const stats = await cachedTraderStats(ids.slice(0, 200));
    statsMissing = !stats; statsAt = stats?.fetchedAt ?? null; statsStale = stats?.stale ?? false;
    rows = (traders ?? []).map((t) => {
      const p = stats?.data.get(Number(t.id))?.summary.timeBasedPerformances["30D"];
      return { id: Number(t.id), name: t.name, slug: t.slug, avatar: t.avatar_url, calls: calls.get(Number(t.id))?.groups ?? 0, opens: calls.get(Number(t.id))?.opens ?? 0, win30: p?.winRatePercentage ?? null, avg30: p?.averageReturnPercentage ?? null, scored30: p?.coverage.scoredPositionsCount ?? 0, followers: fc.get(Number(t.id)) ?? 0, following: followed.has(Number(t.id)) };
    });
  } catch { error = "Couldn't load traders right now."; }
  return (
    <Reveal>
      <h1>Traders</h1>
      <p className="sub">Public traders tracked by Centaur. Stats cover scored positions only; always read win rate next to the number of scored positions.</p>
      {error && <div className="state error">{error}</div>}
      {!error && rows.length === 0 && <div className="state">No traders have posted calls yet.</div>}
      {statsMissing && !error && <p className="muted small">Performance stats are temporarily unavailable. Showing activity only.</p>}
      {rows.length > 0 && <TradersTable rows={rows} />}
      <div style={{ marginTop: 12 }}><SourceStamp source="Centaur trader stats + BULLPRINT feed" at={statsAt} stale={statsStale} /></div>
    </Reveal>
  );
}
