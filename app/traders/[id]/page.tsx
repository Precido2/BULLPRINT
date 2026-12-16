import Link from "next/link";
import { notFound } from "next/navigation";
import { readFollowerKey } from "@/lib/identity";
import * as C from "@/lib/centaur";
import { cachedOrNull } from "@/lib/data-cache";
import { assetDirectory, cachedTraderStats, traderDirectory } from "@/lib/trader-intelligence";
import { loadFeed, followedSet } from "@/lib/feed";
import { loadMarkets, hlCoinFor } from "@/lib/market-data";
import { fmtPct, fmtPrice } from "@/lib/text";
import FollowButton from "@/components/FollowButton";
import Avatar from "@/components/Avatar";
import CallCard from "@/components/CallCard";
import TraderPerf, { type PerfPos } from "@/components/TraderPerf";
import Track from "@/components/Track";
import { AssetLogo, Reveal, SourceStamp } from "@/components/ui";
import { DonutGauge } from "@/components/charts";

export const dynamic = "force-dynamic";

function coverage(scored: number, ratio: number) {
  if (scored === 0) return { label: "No scored data", cls: "outline", tip: "Centaur has no scored positions for this trader in the 30D window yet." };
  if (scored < 10) return { label: "Limited data", cls: "warn", tip: "Fewer than 10 scored 30D positions: treat statistics as anecdotal." };
  if (scored < 30 || ratio < 0.6) return { label: "Moderate coverage", cls: "lime", tip: "10-29 scored 30D positions, or under 60% of sampled positions scored." };
  return { label: "Strong coverage", cls: "long", tip: "30+ scored 30D positions covering at least 60% of sampled positions. Coverage describes data volume, not trader quality." };
}

export default async function TraderPage({ params }: { params: { id: string } }) {
  const id = Number(params.id);
  if (!Number.isInteger(id) || id <= 0) notFound();

  const dir = await traderDirectory([id]);
  const trader = dir.get(id);
  if (!trader) notFound();
  const key = readFollowerKey();
  const since180 = new Date(Date.now() - 180 * 86400e3).toISOString();

  const [followed, feed, statsR, openR, histR, markets] = await Promise.all([
    followedSet(key),
    loadFeed({ limit: 12, traderId: id }).catch(() => []),
    cachedTraderStats([id]),
    cachedOrNull(`c:open:${id}`, 120, () => C.fetchOpenPositions([id]), { persist: true, provider: "centaur" }),
    cachedOrNull(`c:hist:${id}`, 600, () => C.fetchPositionHistory(id, { startTime: since180, maxPages: 3 }), { persist: true, provider: "centaur" }),
    loadMarkets(),
  ]);

  const stat = statsR?.data.get(id) ?? null;
  const perf = stat?.summary.timeBasedPerformances;
  const open = openR?.data ?? [];
  const hist = histR?.data.positions ?? [];
  const ids = [...new Set([...open.map((p) => p.assetId), ...hist.map((p) => p.assetId)])];
  const assets = await assetDirectory(ids);
  const sym = (aid: number) => assets.get(aid)?.symbol ?? `#${aid}`;

  const perfPos: PerfPos[] = hist.map((p) => ({ t: new Date(p.openAt).getTime(), sym: sym(p.assetId), dir: p.direction, r1: p.timeBasedPerformances["1D"]?.returnPercentage ?? null, r7: p.timeBasedPerformances["7D"]?.returnPercentage ?? null, r30: p.timeBasedPerformances["30D"]?.returnPercentage ?? null }));
  const byAsset = new Map<number, number>();
  hist.forEach((p) => byAsset.set(p.assetId, (byAsset.get(p.assetId) ?? 0) + 1));
  const prefs = [...byAsset.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  const longs = hist.filter((p) => p.direction === "long").length, shorts = hist.length - longs;
  const p30 = perf?.["30D"];
  const cov = coverage(p30?.coverage.scoredPositionsCount ?? 0, p30?.coverage.ratio ?? 0);

  return (
    <div className="stack">
      <Track kind="trader_view" refId={String(id)} />
      <Reveal>
        <div className="card hero">
          <div className="row-between" style={{ gap: 18 }}>
            <div className="trader" style={{ gap: 16 }}>
              <Avatar name={trader.name} url={trader.avatar_url} large />
              <div style={{ minWidth: 0 }}>
                <h1 style={{ margin: 0 }}>{trader.name}</h1>
                <div className="row" style={{ marginTop: 6 }}>{trader.slug && <span className="muted">@{trader.slug}</span>}<span className={`pill ${cov.cls}`} title={cov.tip}>{cov.label}</span>{p30 && <span className="small muted">{p30.coverage.scoredPositionsCount} of {p30.coverage.sampledPositionsCount} sampled positions scored (30D)</span>}</div>
              </div>
            </div>
            <FollowButton traderId={id} initiallyFollowing={followed.has(id)} />
          </div>
        </div>
      </Reveal>

      <Reveal delay={0.05}>
        <h2>Track record</h2>
        {!perf ? <div className="state">{statsR === null ? "Live stats are temporarily unavailable." : "No scored positions yet."}</div> : (
          <div className="grid g3">
            {(["1D", "7D", "30D"] as const).map((w) => { const p = perf[w]; return (
              <div className="card" key={w}>
                <div className="row-between"><b>{w}</b><span className="small muted">{p.coverage.scoredPositionsCount}/{p.positionsCount} scored · {(p.coverage.ratio * 100).toFixed(0)}% coverage</span></div>
                <div className="grid g3" style={{ marginTop: 10, gap: 8 }}>
                  <div><div className="statlabel">Win rate</div><div className="statvalue" style={{ fontSize: 22 }}>{p.winRatePercentage != null ? `${p.winRatePercentage.toFixed(0)}%` : "n/a"}</div></div>
                  <div><div className="statlabel">Avg</div><div className={`statvalue ${(p.averageReturnPercentage ?? 0) >= 0 ? "pos" : "neg"}`} style={{ fontSize: 22 }}>{fmtPct(p.averageReturnPercentage)}</div></div>
                  <div><div className="statlabel">Median</div><div className="statvalue" style={{ fontSize: 22 }}>{fmtPct(p.medianReturnPercentage)}</div></div>
                </div>
                {p.coverage.scoredPositionsCount < 5 && <div className="note" style={{ marginTop: 10 }}>Small sample: fewer than 5 scored positions.</div>}
              </div>); })}
          </div>
        )}
        {statsR && <div style={{ marginTop: 8 }}><SourceStamp source="Centaur trader stats" at={statsR.fetchedAt} stale={statsR.stale} /></div>}
      </Reveal>

      <Reveal delay={0.1}>
        <div className="card">
          <h2>Performance timeline</h2>
          {histR === null ? <div className="state">Position history is temporarily unavailable.</div> : <TraderPerf positions={perfPos} truncated={histR.data.truncated} />}
          {histR && <div style={{ marginTop: 10 }}><SourceStamp source="Centaur positions" at={histR.fetchedAt} stale={histR.stale} /></div>}
        </div>
      </Reveal>

      <div className="grid g2">
        <Reveal delay={0.12}>
          <div className="card" style={{ height: "100%" }}>
            <h2>Asset preferences & direction</h2>
            {hist.length === 0 ? <div className="muted">No position history in the last 180 days.</div> : (
              <div className="row" style={{ gap: 20, alignItems: "flex-start" }}>
                <DonutGauge long={longs} short={shorts} size={130} label="long" />
                <div className="stack" style={{ flex: 1, minWidth: 180, gap: 9 }}>
                  {prefs.map(([aid, n]) => (<Link key={aid} href={`/markets/${encodeURIComponent(sym(aid))}`} style={{ display: "grid", gap: 4 }}><div className="row-between"><span className="row" style={{ gap: 8 }}><AssetLogo symbol={sym(aid)} url={assets.get(aid)?.logo_url ?? null} /><b className="asset">${sym(aid)}</b></span><span className="small muted num">{n} positions</span></div><div className="bar"><span className="a" style={{ width: `${(n / prefs[0][1]) * 100}%` }} /></div></Link>))}
                  <div className="small muted">{longs} long · {shorts} short in {hist.length} positions (180d)</div>
                </div>
              </div>
            )}
          </div>
        </Reveal>

        <Reveal delay={0.14}>
          <div className="card" style={{ height: "100%" }}>
            <h2>Open positions</h2>
            {openR === null ? <div className="state">Open positions are temporarily unavailable.</div> : open.length === 0 ? <div className="muted">No open positions right now.</div> : (
              <div className="table-wrap" style={{ border: 0 }}><table className="table" style={{ minWidth: 380 }}>
                <thead><tr><th>Asset</th><th>Side</th><th className="num">Entry</th><th className="num">Centaur return</th></tr></thead>
                <tbody>{open.map((p) => { const a = assets.get(p.assetId); const coin = a && markets ? hlCoinFor(a, markets.data) : null; const mk = coin && markets ? markets.data[coin].markPx : null; const mv = mk && p.openPrice ? (mk / p.openPrice - 1) * 100 : null; return (
                  <tr key={p.id}>
                    <td><Link href={`/markets/${encodeURIComponent(sym(p.assetId))}`} className="row asset" style={{ gap: 8, flexWrap: "nowrap" }}><AssetLogo symbol={sym(p.assetId)} url={assets.get(p.assetId)?.logo_url} />${sym(p.assetId)}</Link></td>
                    <td><span className={`pill ${p.direction}`}>{p.direction.toUpperCase()}</span></td>
                    <td className="num">{fmtPrice(p.openPrice)}{mv !== null && <div className={`small ${mv >= 0 ? "pos" : "neg"}`} title="Hyperliquid market move since the recorded entry price. Not trader PnL.">mkt {fmtPct(mv, 2)}</div>}</td>
                    <td className={`num ${p.currentReturnPercentage === null ? "" : p.currentReturnPercentage >= 0 ? "pos" : "neg"}`}>{p.currentReturnPercentage === null ? "n/a" : fmtPct(p.currentReturnPercentage)}</td>
                  </tr>); })}</tbody>
              </table></div>
            )}
            {openR && <div style={{ marginTop: 8 }}><SourceStamp source="Centaur open positions" at={openR.fetchedAt} stale={openR.stale} /></div>}
          </div>
        </Reveal>
      </div>

      {hist.length > 0 && (
        <Reveal delay={0.16}>
          <div className="card"><h2>Historical trade activity</h2>
            <div className="table-wrap" style={{ border: 0 }}><table className="table">
              <thead><tr><th>Opened</th><th>Asset</th><th>Side</th><th className="num">Entry</th><th className="num">1D</th><th className="num">7D</th><th className="num">30D</th></tr></thead>
              <tbody>{hist.slice(0, 15).map((p) => (<tr key={p.id}>
                <td>{new Date(p.openAt).toLocaleDateString()}</td><td><span className="row asset" style={{ gap: 8, flexWrap: "nowrap" }}><AssetLogo symbol={sym(p.assetId)} url={assets.get(p.assetId)?.logo_url} />${sym(p.assetId)}</span></td><td><span className={`pill ${p.direction}`}>{p.direction.toUpperCase()}</span></td><td className="num">{fmtPrice(p.openPrice)}{p.openPriceStatus === "provisional" && <span className="muted small"> prov.</span>}</td>
                {(["1D", "7D", "30D"] as const).map((w) => { const r = p.timeBasedPerformances[w]?.returnPercentage ?? null; return <td key={w} className={`num ${r === null ? "muted" : r >= 0 ? "pos" : "neg"}`}>{r === null ? "n/a" : fmtPct(r)}</td>; })}
              </tr>))}</tbody>
            </table></div>
          </div>
        </Reveal>
      )}

      <Reveal delay={0.18}>
        <h2>Recent calls & source posts</h2>
        {feed.length === 0 ? <div className="state">No calls captured for this trader yet.</div> : <div className="xlist">{feed.map((g) => <CallCard key={g.id} g={g} following={followed.has(id)} />)}</div>}
      </Reveal>
      <p className="small muted"><Link href="/traders" className="srclink">← All traders</Link></p>
    </div>
  );
}
