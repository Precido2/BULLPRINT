import Link from "next/link";
import { db } from "@/lib/supabase";
import { readFollowerKey } from "@/lib/identity";
import { toPlainText, fmtPrice } from "@/lib/text";
import Avatar from "@/components/Avatar";
import { computePulse, timeAgo } from "@/lib/pulse";
import type { FeedGroup } from "@/lib/centaur";

export const dynamic = "force-dynamic";

export default async function FeedPage({ searchParams }: { searchParams: { mine?: string } }) {
  const key = readFollowerKey();
  let followed = new Set<number>();
  try {
    if (key) {
      const { data } = await db().from("follows").select("trader_id").eq("follower_key", key);
      followed = new Set((data ?? []).map((r) => Number(r.trader_id)));
    }
  } catch {
    // Following state is optional on the feed; fall through with an empty set.
  }
  const mine = searchParams.mine === "1" && followed.size > 0;

  let groups: FeedGroup[] = [];
  let pulseGroups: FeedGroup[] = [];
  let error: string | null = null;
  try {
    const sb = db();
    let q = sb.from("feed_groups").select("payload").order("written_at", { ascending: false }).limit(60);
    if (mine) q = q.in("trader_id", [...followed]);
    const { data, error: qErr } = await q;
    if (qErr) throw qErr;
    groups = (data ?? []).map((r) => r.payload as FeedGroup);

    const since = new Date(Date.now() - 24 * 3600 * 1000).toISOString();
    const { data: day } = await sb.from("feed_groups").select("payload").gte("written_at", since).limit(800);
    pulseGroups = (day ?? []).map((r) => r.payload as FeedGroup);
  } catch (err) {
    console.error("feed load failed:", err instanceof Error ? err.message : err);
    error = "The live feed is unavailable right now. Please refresh in a minute.";
  }

  const pulse = computePulse(pulseGroups, followed.size ? followed : undefined);
  const pulseLabel = followed.size ? "Following Pulse · last 24h" : "Crowd Pulse · last 24h";

  return (
    <>
      <h1>Live calls</h1>
      <p className="sub">Every position Centaur sees from public trader channels, with the source post and a link to it.</p>

      <div className="calls" style={{ marginBottom: 14 }}>
        <Link className={`btn ${!mine ? "btn-solid" : "btn-ghost"}`} href="/">All traders</Link>
        <Link className={`btn ${mine ? "btn-solid" : "btn-ghost"}`} href="/?mine=1" aria-disabled={!followed.size}>
          Following {followed.size ? `(${followed.size})` : ""}
        </Link>
      </div>

      <div className="cols">
        <section>
          {error && <div className="state error">{error}</div>}
          {!error && groups.length === 0 && (
            <div className="state">{mine ? "None of the traders you follow have posted calls in the last 7 days." : "No calls in the feed yet. Check back shortly."}</div>
          )}
          <div className="grid">
            {groups.map((g) => (
              <CallCard key={g.id} g={g} following={followed.has(g.trader.id)} />
            ))}
          </div>
        </section>

        <aside>
          <div className="card">
            <h2>{pulseLabel}</h2>
            {pulse.length === 0 && <p className="muted small">No new positions in the last 24 hours{followed.size ? " from traders you follow" : ""}.</p>}
            {pulse.map((row) => {
              const longPct = row.total ? (row.long / row.total) * 100 : 0;
              return (
                <div className="pulse-row" key={row.assetId}>
                  <span className="asset">${row.symbol}</span>
                  <div>
                    <div className="bar" aria-label={`${row.long} long, ${row.short} short`}>
                      <span className="l" style={{ width: `${longPct}%` }} />
                      <span className="s" style={{ width: `${100 - longPct}%` }} />
                    </div>
                    <div className="small muted">
                      <span className="pos">{row.long} long</span> · <span className="neg">{row.short} short</span>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </aside>
      </div>
    </>
  );
}

function CallCard({ g, following }: { g: FeedGroup; following: boolean }) {
  const excerpt = toPlainText(g.source.text, 320);
  return (
    <article className="card">
      <div className="card-head">
        <Link href={`/traders/${g.trader.id}`} className="trader" style={{ textDecoration: "none" }}>
          <Avatar name={g.trader.name} url={g.trader.avatarUrl} />
          <span className="name">{g.trader.name}</span>
          {g.trader.slug && <span className="muted small">@{g.trader.slug}</span>}
        </Link>
        <span className="muted small">{timeAgo(g.writtenAt)}</span>
      </div>

      <div className="calls">
        {g.events.map((e) => (
          <span key={e.id} className="calls" style={{ margin: 0 }}>
            <span className={`badge ${e.direction}`}>{e.direction === "long" ? "▲ LONG" : "▼ SHORT"}</span>
            <span className="asset">${e.asset.symbol}</span>
            <span className="muted small">{e.type}</span>
            {e.price !== null && (
              <span className="muted small">
                @ {fmtPrice(e.price)}
                {e.priceStatus === "provisional" ? " (prov.)" : ""}
              </span>
            )}
            {e.assumed && <span className="badge flag" title="Inferred from position progression">assumed</span>}
            {e.retrospective && <span className="badge flag" title="Described after it happened">retrospective</span>}
          </span>
        ))}
        {following && <span className="badge flag">following</span>}
      </div>

      {excerpt && <p className="excerpt">{excerpt}</p>}

      {g.source.url && (
        <a className="source" href={g.source.url} target="_blank" rel="noopener noreferrer">
          View source post ↗
        </a>
      )}
    </article>
  );
}

