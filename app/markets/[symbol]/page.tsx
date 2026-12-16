import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/supabase";
import * as C from "@/lib/centaur";
import { cachedOrNull } from "@/lib/data-cache";
import { assetDirectory, cachedOpenBook, cachedTraderStats, traderDirectory, type AssetLite } from "@/lib/trader-intelligence";
import { hlCoinFor, loadMarkets } from "@/lib/market-data";
import { followedSet, loadFeed } from "@/lib/feed";
import { readFollowerKey } from "@/lib/identity";
import { fmtCompactUsd, fmtFunding, fmtPct, fmtPrice, toPlainText } from "@/lib/text";
import AssetCharts, { AssetPrice } from "@/components/AssetCharts";
import CallCard from "@/components/CallCard";
import Track from "@/components/Track";
import WatchButton from "@/components/WatchButton";
import FollowButton from "@/components/FollowButton";
import Avatar from "@/components/Avatar";
import { AssetLogo, Reveal, SourceStamp } from "@/components/ui";
import { DonutGauge, SplitBar } from "@/components/charts";
import type { Marker } from "@/components/charts";

export const dynamic = "force-dynamic";

export default async function AssetPage({ params }: { params: { symbol: string } }) {
  const symbol = decodeURIComponent(params.symbol).slice(0, 20);
  const { data: cands } = await db().from("assets").select("id, name, symbol, slug, logo_url").ilike("symbol", symbol).limit(10);
  if (!cands?.length) notFound();
  const asset: AssetLite = [...cands].sort((a, b) => Number((b.slug ?? "").startsWith("crypto-")) - Number((a.slug ?? "").startsWith("crypto-")))[0] as AssetLite;
  asset.id = Number(asset.id);

  const key = readFollowerKey();
  const mk = await loadMarkets();
  const coin = mk ? hlCoinFor(asset, mk.data) : null;
  const m = coin && mk ? mk.data[coin] : null;
  const since30 = new Date(Date.now() - 30 * 86400e3).toISOString();

  const [bookR, statsR, feed, followed, wl] = await Promise.all([
    cachedOpenBook(asset.id),
    cachedOrNull(`c:astats:${asset.id}`, 600, () => C.fetchAssetStats([asset.id], { startTime: since30 }), { persist: true, provider: "centaur" }),
    loadFeed({ assetId: asset.id, limit: 15 }).catch(() => []),
    followedSet(key),
    key ? db().from("watchlist").select("asset_id").eq("follower_key", key).eq("asset_id", asset.id) : Promise.resolve({ data: [] as { asset_id: number }[] }),
  ]);
  const watching = !!wl.data?.length;
  const book = bookR?.data.book ?? null;
  const positions = bookR?.data.positions ?? [];

  // Trader breakdown: who holds it now, with their 30D track record and the sample behind it.
  const holderIds = [...new Set(positions.map((p) => p.traderId))];
  const [dir, tstats] = await Promise.all([traderDirectory(holderIds.slice(0, 100)), cachedTraderStats(holderIds.slice(0, 100))]);
  const byTrader = new Map<number, { long: number; short: number; ret: number[] }>();
  positions.forEach((p) => { const t = byTrader.get(p.traderId) ?? { long: 0, short: 0, ret: [] }; if (p.direction === "long") t.long++; else t.short++; if (p.currentReturnPercentage !== null) t.ret.push(p.currentReturnPercentage); byTrader.set(p.traderId, t); });
  const holders = [...byTrader.entries()].sort((a, b) => b[1].long + b[1].short - (a[1].long + a[1].short)).slice(0, 12);

  const events = feed.flatMap((g) => g.events.filter((e) => e.assetId === asset.id).map((e) => ({ g, e })));
  // The chart covers up to 90 days, so it reads further back than the recent-calls list.
  const history = await loadFeed({ assetId: asset.id, limit: 100 }).catch(() => feed);
  const markers: Marker[] = history.flatMap((g) => g.events.filter((e) => e.assetId === asset.id && e.price !== null).map((e) => ({
    t: new Date(e.timeOfEvent).getTime(), price: e.price as number, direction: e.direction, type: e.type,
    traderId: g.trader.id, name: g.trader.name, avatar: g.trader.avatarUrl, text: toPlainText(g.source.text, 140), url: g.source.url,
  })));
  const active = new Map<number, number>();
  events.forEach(({ e }) => active.set(e.traderId, (active.get(e.traderId) ?? 0) + 1));
  const stat30 = statsR?.data[0]?.summary.marketPositioning ?? null;

  return (
    <div className="stack">
      <Track kind="asset_view" refId={asset.symbol.toUpperCase()} />
      <Reveal>
        <div className="card hero">
          <div className="row-between" style={{ gap: 16 }}>
            <div className="row" style={{ gap: 14 }}>
              <AssetLogo symbol={asset.symbol} url={asset.logo_url} large />
              <div><h1 style={{ margin: 0 }}>${asset.symbol}</h1><div className="muted">{asset.name}{coin && ` · ${coin}-PERP on Hyperliquid`}</div></div>
            </div>
            <WatchButton assetId={asset.id} initially={watching} />
          </div>
          {coin && m ? <div style={{ marginTop: 14 }}><AssetPrice coin={coin} seed={m.markPx} change={m.change24hPct} /></div> : <div className="note" style={{ marginTop: 14 }}>No Hyperliquid perpetual matches this asset, so market price data is not available here. Trader positioning from Centaur is shown below.</div>}
        </div>
      </Reveal>

      {m && coin && (
        <Reveal delay={0.05} className="grid g4">
          <div className="card"><div className="statlabel">Funding (per hour)</div><div className={`statvalue ${(m.funding ?? 0) >= 0 ? "pos" : "neg"}`} style={{ fontSize: 22 }}>{fmtFunding(m.funding)}</div><div className="statnote">Positive: longs pay shorts</div></div>
          <div className="card"><div className="statlabel">Open interest</div><div className="statvalue" style={{ fontSize: 22 }}>{fmtCompactUsd(m.openInterestUsd)}</div><div className="statnote">{m.openInterest?.toLocaleString("en-US", { maximumFractionDigits: 0 })} {coin}</div></div>
          <div className="card"><div className="statlabel">24h volume</div><div className="statvalue" style={{ fontSize: 22 }}>{fmtCompactUsd(m.dayVolumeUsd)}</div><div className="statnote">Notional, USD</div></div>
          <div className="card"><div className="statlabel">Mark · Oracle</div><div className="statvalue mono" style={{ fontSize: 18 }}>{fmtPrice(m.markPx)}</div><div className="statnote mono">Oracle {fmtPrice(m.oraclePx)}{m.premium !== null && ` · prem ${(m.premium * 100).toFixed(3)}%`}</div></div>
        </Reveal>
      )}
      {mk && <SourceStamp source="Hyperliquid metaAndAssetCtxs" at={mk.fetchedAt} stale={mk.stale} />}

      <div className="cols">
        <Reveal delay={0.08} className="stack">
          {coin ? <AssetCharts coin={coin} markers={markers} /> : null}
          <div className="card">
            <h2>Recent opens & closes</h2>
            {feed.length === 0 ? <div className="state">No recent calls on this asset.</div> : <div className="xlist">{feed.slice(0, 6).map((g) => <CallCard key={g.id} g={g} following={followed.has(g.trader.id)} compact />)}</div>}
          </div>
        </Reveal>

        <Reveal delay={0.1} className="stack">
          <div className="card">
            <h2>Trader positioning · Centaur</h2>
            {!book ? <div className="state">Open positions are unavailable right now.</div> : (
              <>
                <div className="row" style={{ justifyContent: "center", margin: "6px 0 12px" }}><DonutGauge long={book.long} short={book.short} label="of open positions long" /></div>
                <SplitBar long={book.long} short={book.short} large />
                <div className="row-between small" style={{ marginTop: 8 }}><span className="pos">{book.long} long</span><span className="muted">{book.holders} traders holding</span><span className="neg">{book.short} short</span></div>
                {book.avgReturn !== null && <div className="small muted" style={{ marginTop: 8 }}>Average live return of {book.priced} priced open positions: <b className={book.avgReturn >= 0 ? "pos" : "neg"}>{fmtPct(book.avgReturn)}</b></div>}
                {book.truncated && <div className="small muted">Showing the first 600 open positions.</div>}
              </>
            )}
            {stat30 && <><hr className="divider" /><div className="small muted">Positions opened in the last 30 days (open or closed): <span className="pos">{stat30.longCount} long</span> · <span className="neg">{stat30.shortCount} short</span></div></>}
            {bookR && <div style={{ marginTop: 10 }}><SourceStamp source="Centaur open positions" at={bookR.fetchedAt} stale={bookR.stale} /></div>}
          </div>

          {m && book && (
            <div className="card">
              <h2>Sentiment vs market</h2>
              <p className="small" style={{ marginTop: 0 }}>Tracked traders are <b>{book.long >= book.short ? "net long" : "net short"}</b> ({Math.round((Math.max(book.long, book.short) / Math.max(book.long + book.short, 1)) * 100)}% {book.long >= book.short ? "long" : "short"}) while the market moved <b className={(m.change24hPct ?? 0) >= 0 ? "pos" : "neg"}>{fmtPct(m.change24hPct, 2)}</b> in 24h with funding at {fmtFunding(m.funding)}/h.</p>
              <div className="note">Two separate datasets shown side by side. Crowd positioning does not predict future prices, and Hyperliquid data does not verify any Centaur trader&apos;s position.</div>
            </div>
          )}

          <div className="card">
            <h2>Who holds it · trader breakdown</h2>
            {holders.length === 0 ? <div className="muted">No open positions found.</div> : (
              <div className="stack" style={{ gap: 12 }}>
                {holders.map(([tid, h]) => { const t = dir.get(tid); const p = tstats?.data.get(tid)?.summary.timeBasedPerformances["30D"]; const avg = h.ret.length ? h.ret.reduce((a, b) => a + b, 0) / h.ret.length : null; return (
                  <div key={tid} className="row-between">
                    <Link href={`/traders/${tid}`} className="trader"><Avatar name={t?.name ?? `#${tid}`} url={t?.avatar_url ?? null} /><div style={{ minWidth: 0 }}><div className="name">{t?.name ?? `Trader #${tid}`}</div><div className="small muted">{h.long > 0 && <span className="pos">{h.long} long</span>}{h.long > 0 && h.short > 0 && " · "}{h.short > 0 && <span className="neg">{h.short} short</span>}{avg !== null && <> · live <span className={avg >= 0 ? "pos" : "neg"}>{fmtPct(avg)}</span></>}</div><div className="small muted">30D: {p?.winRatePercentage != null ? `${p.winRatePercentage.toFixed(0)}% win` : "n/a"} · {p ? `${p.coverage.scoredPositionsCount} scored` : "no stats"}</div></div></Link>
                    <FollowButton traderId={tid} initiallyFollowing={followed.has(tid)} size="sm" />
                  </div>); })}
              </div>
            )}
          </div>

          {active.size > 0 && (
            <div className="card"><h2>Most active here · recent calls</h2>
              <div className="stack" style={{ gap: 6 }}>{[...active.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5).map(([tid, n]) => { const name = feed.find((g) => g.trader.id === tid)?.trader.name ?? `Trader #${tid}`; return <Link key={tid} href={`/traders/${tid}`} className="row-between"><span className="name">{name}</span><span className="small muted num">{n} event{n > 1 ? "s" : ""}</span></Link>; })}</div>
            </div>
          )}
        </Reveal>
      </div>
      <p className="small muted"><Link href="/markets" className="srclink">← All markets</Link></p>
    </div>
  );
}
