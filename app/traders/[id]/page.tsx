import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/supabase";
import { readFollowerKey } from "@/lib/identity";
import { fetchOpenPositions, fetchTraderStats, type FeedGroup, type OpenPosition, type TraderStat } from "@/lib/centaur";
import { toPlainText, fmtPct, fmtPrice } from "@/lib/text";
import { timeAgo } from "@/lib/pulse";
import FollowButton from "@/components/FollowButton";
import Avatar from "@/components/Avatar";

export const dynamic = "force-dynamic";

export default async function TraderPage({ params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const sb = db();
  const { data: trader } = await sb.from("traders").select("id, name, slug, avatar_url").eq("id", id).maybeSingle();
  if (!trader) notFound();

  const key = readFollowerKey();
  const { data: f } = key ? await sb.from("follows").select("trader_id").eq("follower_key", key).eq("trader_id", id) : { data: null };
  const following = !!f?.length;

  const { data: calls } = await sb.from("feed_groups").select("payload").eq("trader_id", id).order("written_at", { ascending: false }).limit(20);
  const recentCalls = (calls ?? []).map((r) => r.payload as FeedGroup);

  let stat: TraderStat | null = null;
  let statError = false;
  try {
    [stat] = await fetchTraderStats([id]);
    stat = stat ?? null;
  } catch {
    statError = true;
  }

  let open: OpenPosition[] = [];
  let openError = false;
  try {
    open = await fetchOpenPositions([id]);
  } catch {
    openError = true;
  }

  const perfWindows = (["1D", "7D", "30D"] as const);
  const perf = stat?.summary.timeBasedPerformances;

  return (
    <>
      <div className="card-head" style={{ marginBottom: 6 }}>
        <div className="trader">
          <Avatar name={trader.name} url={trader.avatar_url} />
          <div>
            <h1 style={{ margin: 0 }}>{trader.name}</h1>
            {trader.slug && <div className="muted small">@{trader.slug}</div>}
          </div>
        </div>
        <FollowButton traderId={id} initiallyFollowing={following} />
      </div>
      <p className="sub" />

      <section className="card" style={{ marginBottom: 14 }}>
        <h2>Track record</h2>
        {statError && <p className="error">Live stats are temporarily unavailable.</p>}
        {!statError && !stat && <p className="muted">No scored positions yet.</p>}
        {perf && (
          <div className="table-wrap" style={{ border: "none" }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Window</th>
                  <th className="num">Win rate</th>
                  <th className="num">Avg return</th>
                  <th className="num">Median</th>
                  <th className="num">Positions</th>
                </tr>
              </thead>
              <tbody>
                {perfWindows.map((w) => {
                  const p = perf[w];
                  return (
                    <tr key={w}>
                      <td>{w}</td>
                      <td className="num">{p.winRatePercentage != null ? `${p.winRatePercentage.toFixed(0)}%` : "n/a"}</td>
                      <td className={`num ${(p.averageReturnPercentage ?? 0) >= 0 ? "pos" : "neg"}`}>{fmtPct(p.averageReturnPercentage)}</td>
                      <td className="num">{fmtPct(p.medianReturnPercentage)}</td>
                      <td className="num">{p.coverage.scoredPositionsCount}/{p.positionsCount}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section className="card" style={{ marginBottom: 14 }}>
        <h2>Open positions</h2>
        {openError && <p className="error">Open positions are temporarily unavailable.</p>}
        {!openError && open.length === 0 && <p className="muted">No open positions right now.</p>}
        {open.length > 0 && (
          <div className="table-wrap" style={{ border: "none" }}>
            <table className="table">
              <thead>
                <tr>
                  <th>Asset</th>
                  <th>Side</th>
                  <th className="num">Entry</th>
                  <th className="num">Live return</th>
                </tr>
              </thead>
              <tbody>
                {open.map((p) => (
                  <tr key={p.id}>
                    <td className="asset">#{p.assetId}</td>
                    <td><span className={`badge ${p.direction}`}>{p.direction.toUpperCase()}</span></td>
                    <td className="num">{fmtPrice(p.openPrice)}</td>
                    <td className={`num ${p.currentReturnPercentage === null ? "" : p.currentReturnPercentage >= 0 ? "pos" : "neg"}`}>
                      {p.currentReturnPercentage === null ? "n/a" : fmtPct(p.currentReturnPercentage)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <section>
        <h2>Recent calls</h2>
        {recentCalls.length === 0 && <div className="state">No calls captured for this trader yet.</div>}
        <div className="grid">
          {recentCalls.map((g) => (
            <article className="card" key={g.id}>
              <div className="calls" style={{ marginTop: 0 }}>
                {g.events.map((e) => (
                  <span key={e.id} className="calls" style={{ margin: 0 }}>
                    <span className={`badge ${e.direction}`}>{e.direction === "long" ? "▲ LONG" : "▼ SHORT"}</span>
                    <span className="asset">${e.asset.symbol}</span>
                    <span className="muted small">{e.type} · {timeAgo(g.writtenAt)}</span>
                    {e.assumed && <span className="badge flag">assumed</span>}
                    {e.retrospective && <span className="badge flag">retrospective</span>}
                  </span>
                ))}
              </div>
              {g.source.text && <p className="excerpt">{toPlainText(g.source.text, 240)}</p>}
              {g.source.url && (
                <a className="source" href={g.source.url} target="_blank" rel="noopener noreferrer">View source post ↗</a>
              )}
            </article>
          ))}
        </div>
      </section>

      <p className="small muted" style={{ marginTop: 20 }}>
        <Link href="/traders">← All traders</Link>
      </p>
    </>
  );
}
