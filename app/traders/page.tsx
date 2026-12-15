import Link from "next/link";
import { db } from "@/lib/supabase";
import { readFollowerKey } from "@/lib/identity";
import FollowButton from "@/components/FollowButton";
import { fmtPct } from "@/lib/text";
import { fetchTraderStats, type TraderStat } from "@/lib/centaur";

export const dynamic = "force-dynamic";

export default async function TradersPage() {
  const key = readFollowerKey();
  let rows: { id: number; name: string; slug: string | null; calls: number; following: boolean }[] = [];
  let stats = new Map<number, TraderStat>();
  let error: string | null = null;
  try {
    const sb = db();
    const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
    const [{ data: traders }, { data: recent }, { data: follows }] = await Promise.all([
      sb.from("traders").select("id, name, slug").order("updated_at", { ascending: false }).limit(200),
      sb.from("feed_groups").select("trader_id").gte("written_at", since).limit(2000),
      key ? sb.from("follows").select("trader_id").eq("follower_key", key) : Promise.resolve({ data: [] as { trader_id: number }[] }),
    ]);
    const callCount = new Map<number, number>();
    for (const r of recent ?? []) callCount.set(Number(r.trader_id), (callCount.get(Number(r.trader_id)) ?? 0) + 1);
    const followSet = new Set((follows ?? []).map((f) => Number(f.trader_id)));
    rows = (traders ?? []).map((t) => ({
      id: Number(t.id),
      name: t.name,
      slug: t.slug,
      calls: callCount.get(Number(t.id)) ?? 0,
      following: followSet.has(Number(t.id)),
    }));
    rows.sort((a, b) => b.calls - a.calls);
  } catch {
    error = "Couldn't load traders right now.";
  }

  try {
    const top = rows.slice(0, 80).map((r) => r.id);
    for (const s of await fetchTraderStats(top)) stats.set(s.traderId, s);
  } catch {
    // Centaur stats are optional on this page: show what we have and say so below.
  }
  const statsMissing = rows.length > 0 && stats.size === 0;

  return (
    <>
      <h1>Traders</h1>
      <p className="sub">Ranked by calls in the last 7 days. Follow someone to get their next open in Telegram.</p>
      {error && <div className="state error">{error}</div>}
      {!error && rows.length === 0 && <div className="state">No traders have posted calls yet.</div>}
      {statsMissing && <p className="muted small">Live win rates are temporarily unavailable.</p>}
      {rows.length > 0 && (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th>Trader</th>
                <th className="num">Calls 7D</th>
                <th className="num hide-sm">Win 30D</th>
                <th className="num hide-sm">Avg 30D</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {rows.slice(0, 100).map((r) => {
                const p = stats.get(r.id)?.summary.timeBasedPerformances["30D"];
                return (
                  <tr key={r.id}>
                    <td>
                      <Link href={`/traders/${r.id}`} style={{ textDecoration: "none" }}>
                        <span className="name">{r.name}</span>
                      </Link>
                      {r.slug && <div className="muted small">@{r.slug}</div>}
                    </td>
                    <td className="num">{r.calls}</td>
                    <td className="num hide-sm">{p?.winRatePercentage != null ? `${p.winRatePercentage.toFixed(0)}%` : "n/a"}</td>
                    <td className={`num hide-sm ${p?.averageReturnPercentage != null && p.averageReturnPercentage >= 0 ? "pos" : "neg"}`}>
                      {fmtPct(p?.averageReturnPercentage)}
                    </td>
                    <td>
                      <FollowButton traderId={r.id} initiallyFollowing={r.following} />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
