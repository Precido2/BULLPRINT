import Link from "next/link";
import { buildDashboard } from "@/lib/trader-intelligence";
import { getMarketStatus } from "@/lib/market-data";
import { loadFeed, followedSet, readFollowerKey } from "@/lib/feed";
import { fmtCompactUsd, fmtPct } from "@/lib/text";
import { Reveal, SourceStamp, AssetLogo } from "@/components/ui";
import { Count, Pct } from "@/components/Stats";
import { DonutGauge, SplitBar } from "@/components/charts";
import Tickers from "@/components/Tickers";
import CallCard from "@/components/CallCard";
import { XpPanel, MissionsCard } from "@/components/GamePanels";

export const dynamic = "force-dynamic";

export default async function Dashboard() {
  const key = readFollowerKey();
  const [dashR, mkt, feedR, followed] = await Promise.allSettled([buildDashboard(), getMarketStatus(), loadFeed({ limit: 5 }), followedSet(key)]);
  const d = dashR.status === "fulfilled" ? dashR.value : null;
  const m = mkt.status === "fulfilled" ? mkt.value : null;
  const feed = feedR.status === "fulfilled" ? feedR.value : [];
  const follow = followed.status === "fulfilled" ? followed.value : new Set<number>();
  const seeds = m ? [m.btc, m.eth, m.sol, m.hype].filter((x): x is NonNullable<typeof x> => !!x).map((x) => ({ coin: x.coin, mark: x.markPx, change24hPct: x.change24hPct })) : [];

  return (
    <div className="stack">
      <Reveal className="hero">
        <div className="row-between" style={{ alignItems: "flex-start", gap: 22 }}>
          <div style={{ flex: "1 1 320px" }}>
            <h1>See what traders are calling, as it happens.</h1>
            <p className="sub" style={{ marginBottom: 0 }}>Public trader calls from Centaur, set against live Hyperliquid market data. Explore, follow, and learn how to read the signal.</p>
            <div className="hero-actions">
              <Link href="/feed" className="btn btn-solid">Open live feed</Link>
              <Link href="/traders" className="btn">Browse traders</Link>
            </div>
          </div>
          <div style={{ flex: "1 1 280px", maxWidth: 380 }} className="card flat"><h2>Your progress</h2><XpPanel /></div>
        </div>
      </Reveal>

      <Reveal delay={0.05}>
        <div className="row-between" style={{ marginBottom: 10 }}>
          <h2 style={{ margin: 0 }}>Market overview</h2>
          <div className="row">
            {m && m.state !== "offline" && <span className="small muted">{m.markets} perp markets · OI {fmtCompactUsd(m.totalOpenInterestUsd)} · 24h vol {fmtCompactUsd(m.totalVolumeUsd)}</span>}
            <SourceStamp source="Hyperliquid metaAndAssetCtxs" at={m?.fetchedAt ?? null} stale={m?.state === "delayed"} />
          </div>
        </div>
        <Tickers seeds={seeds} />
      </Reveal>

      {!d ? (
        <div className="state error">The intelligence data is temporarily unavailable. Please refresh in a minute.</div>
      ) : (
        <>
          <Reveal delay={0.1} className="grid g4">
            <div className="card"><div className="statlabel">Traders in feed</div><div className="statvalue"><Count value={d.counts.traders} /></div><div className="statnote">All traders seen by BULLPRINT</div></div>
            <div className="card"><div className="statlabel">Active · 24h</div><div className="statvalue"><Count value={d.counts.active24h} /></div><div className="statnote">{d.counts.calls24h} posts with trade calls</div></div>
            <div className="card"><div className="statlabel">New positions · 24h</div><div className="statvalue"><Count value={d.counts.opens24h} /></div><div className="statnote"><span className="pos">{d.pulse24h.long} long</span> · <span className="neg">{d.pulse24h.short} short</span></div></div>
            <div className="card"><div className="statlabel">Assets tracked</div><div className="statvalue"><Count value={d.counts.assets} /></div><div className="statnote">Distinct assets in the feed</div></div>
            <div className="card hot">
              <div className="statlabel">Most called asset · 7d</div>
              {d.mostCrowded ? (<Link href={`/markets/${encodeURIComponent(d.mostCrowded.symbol)}?from=crowded`} className="row" style={{ marginTop: 6 }}><AssetLogo symbol={d.mostCrowded.symbol} url={d.mostCrowded.logoUrl} large /><div><div className="statvalue" style={{ marginTop: 0 }}>${d.mostCrowded.symbol}</div><div className="statnote" style={{ marginTop: 2 }}>{d.mostCrowded.traders} traders · {d.mostCrowded.long} long / {d.mostCrowded.short} short</div></div></Link>) : <div className="muted" style={{ marginTop: 8 }}>No calls this week</div>}
            </div>
            <div className="card"><div className="statlabel">Most active traders · 7d</div><div className="stack" style={{ gap: 6, marginTop: 8 }}>{d.mostActive.length ? d.mostActive.map((t) => <Link key={t.trader.id} href={`/traders/${t.trader.id}`} className="row-between"><span className="name">{t.trader.name}</span><span className="small muted num">{t.groups} posts</span></Link>) : <span className="muted">No data</span>}</div></div>
            <div className="card"><div className="statlabel">Avg 30D return</div><div className="statvalue">{d.avgPerf?.value != null ? <span className={d.avgPerf.value >= 0 ? "pos" : "neg"}><Pct value={d.avgPerf.value} /></span> : "n/a"}</div><div className="statnote">{d.avgPerf ? `Mean of ${d.avgPerf.sample} traders' averages (≥3 scored positions each)` : "Centaur stats unavailable"}</div></div>
            <div className="card"><div className="statlabel">Open book · long vs short</div>{d.openBook ? (<><div className="statvalue"><span className="pos">{Math.round((d.openBook.long / Math.max(d.openBook.long + d.openBook.short, 1)) * 100)}%</span> <span className="muted" style={{ fontSize: 15 }}>long</span></div><SplitBar long={d.openBook.long} short={d.openBook.short} /><div className="statnote">{d.openBook.long} long · {d.openBook.short} short across the {d.openBook.assets} most-called assets</div></>) : <div className="statvalue">n/a</div>}</div>
          </Reveal>

          <div className="cols">
            <Reveal delay={0.15} className="stack">
              <div className="card">
                <div className="card-head"><h2 style={{ margin: 0 }}>Latest calls</h2><Link href="/feed" className="srclink small">Open live feed →</Link></div>
                <div className="xlist" style={{ marginTop: 12 }}>
                  {feed.length === 0 && <div className="state">No calls in the feed yet.</div>}
                  {feed.map((g) => <CallCard key={g.id} g={g} following={follow.has(g.trader.id)} compact />)}
                </div>
              </div>
            </Reveal>

            <Reveal delay={0.2} className="stack">
              <div className="card">
                <div className="card-head"><h2 style={{ margin: 0 }}>Market pulse</h2><Link href="/markets" className="srclink small">Markets →</Link></div>
                {d.openBook ? (
                  <>
                    <div className="row" style={{ justifyContent: "center", margin: "14px 0" }}><DonutGauge long={d.openBook.long} short={d.openBook.short} label="long" /></div>
                    <div className="small muted" style={{ textAlign: "center" }}>{d.openBook.long + d.openBook.short} open Centaur positions · {d.openBook.holders} trader-asset holders</div>
                  </>
                ) : <div className="state" style={{ margin: "12px 0" }}>Open-position data is unavailable right now.</div>}
                <hr className="divider" />
                <div className="stack" style={{ gap: 12 }}>
                  {d.crowd7d.slice(0, 6).map((c) => {
                    const b = d.openBooks.get(c.assetId);
                    const l = b ? b.long : c.long, s = b ? b.short : c.short;
                    return (
                      <Link key={c.assetId} href={`/markets/${encodeURIComponent(c.symbol)}`} style={{ display: "grid", gap: 5 }}>
                        <div className="row-between"><span className="row" style={{ gap: 8 }}><AssetLogo symbol={c.symbol} url={c.logoUrl} /><b className="asset">${c.symbol}</b></span><span className="small muted num"><span className="pos">{l}L</span> · <span className="neg">{s}S</span>{b ? " open" : " calls"}</span></div>
                        <SplitBar long={l} short={s} />
                      </Link>
                    );
                  })}
                </div>
                <div style={{ marginTop: 12 }}><SourceStamp source={d.openBook ? "Centaur open positions" : "BULLPRINT feed"} at={d.openBook?.fetchedAt ?? d.generatedAt} stale={d.openBook?.stale} /></div>
                <p className="small muted" style={{ marginBottom: 0 }}>Positioning describes what tracked traders hold. It does not predict price.</p>
              </div>

              {d.trending && d.trending.rows.length > 0 && (
                <div className="card">
                  <h2>Positioning shifts · 7d</h2>
                  <div className="stack" style={{ gap: 9 }}>
                    {d.trending.rows.slice(0, 6).map((r) => (
                      <div key={`${r.assetId}-${r.direction}`} className="row-between"><span className="row" style={{ gap: 8 }}><AssetLogo symbol={r.symbol} /><b className="asset">${r.symbol}</b><span className={`pill ${r.direction}`}>{r.direction.toUpperCase()}</span></span><span className="small mono"><span className={r.delta >= 0 ? "pos" : "neg"}>{r.delta >= 0 ? "+" : ""}{r.delta}</span> <span className="muted">net traders ({r.netBefore}→{r.netNow})</span></span></div>
                    ))}
                  </div>
                  <div style={{ marginTop: 12 }}><SourceStamp source="Centaur Position Intelligence · Trending" at={d.trending.fetchedAt} stale={d.trending.stale} /></div>
                </div>
              )}
              <MissionsCard />
            </Reveal>
          </div>
        </>
      )}

      <section aria-labelledby="alerts-how" style={{ marginTop: 14 }}>
        <h2 id="alerts-how">How to get trade alerts</h2>
        <ol className="steps">
          <li className="card"><span className="lvl">1</span><h3>Follow a trader</h3><p>Pick from the <Link href="/traders" className="srclink">trader list</Link> or the leaderboard.</p></li>
          <li className="card"><span className="lvl">2</span><h3>Link Telegram</h3><p>Send /link to the bot, then enter the code on the <Link href="/following" className="srclink">Following</Link> page.</p></li>
          <li className="card"><span className="lvl">3</span><h3>Get the alert</h3><p>A message arrives when a trader you follow opens a position.</p></li>
        </ol>
      </section>
    </div>
  );
}
