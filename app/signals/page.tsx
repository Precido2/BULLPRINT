import Link from "next/link";
import { assetsFor, cachedCrowdFade, cachedEarly, cachedSmartMoney, cachedTheses } from "@/lib/signals";
import { fmtPct } from "@/lib/text";
import { AssetLogo, Reveal, SourceStamp } from "@/components/ui";
import type { AssetLite } from "@/lib/trader-intelligence";

export const dynamic = "force-dynamic";

const Asset = ({ id, map }: { id: number; map: Map<number, AssetLite> }) => {
  const a = map.get(id);
  if (!a) return <span className="muted">Asset #{id}</span>;
  return (
    <Link href={`/markets/${encodeURIComponent(a.symbol)}`} className="row" style={{ gap: 8 }}>
      <AssetLogo symbol={a.symbol} url={a.logo_url} />
      <b className="asset">${a.symbol}</b>
    </Link>
  );
};

const Unavailable = ({ what }: { what: string }) => <div className="state">{what} is unavailable right now. Your Centaur key may not include this view, or Centaur is busy.</div>;

export default async function SignalsPage() {
  const [smart, fade, early, theses] = await Promise.all([cachedSmartMoney(), cachedCrowdFade(), cachedEarly(7), cachedTheses()]);
  const ids = [
    ...(smart?.data.results ?? []).map((r) => r.assetId),
    ...(fade?.data.results ?? []).map((r) => r.assetId),
    ...(early?.data.results ?? []).map((r) => r.assetId),
    ...(theses?.data ?? []).map((t) => t.assetId),
  ];
  const assets = await assetsFor(ids);

  return (
    <div className="stack">
      <Reveal>
        <h1>Signals</h1>
        <p className="sub">Calculated views of what tracked traders hold right now, straight from Centaur Position Intelligence. They describe positioning, they do not predict price.</p>
      </Reveal>

      <Reveal delay={0.05} className="card">
        <h2>Smart money vs crowd</h2>
        <p className="small muted" style={{ marginTop: 0 }}>Top performers and asset specialists compared with everyone else. A big gap means the best traders and the crowd disagree.</p>
        {!smart ? <Unavailable what="Smart money" /> : smart.data.results.length === 0 ? <div className="state">No assets meet the thresholds right now.</div> : (
          <div className="stack" style={{ gap: 12 }}>
            {smart.data.results.slice(0, 8).map((r) => (
              <div key={r.assetId} className="row-between" style={{ flexWrap: "wrap", gap: 8 }}>
                <Asset id={r.assetId} map={assets} />
                <span className="small">
                  Smart: <span className={`pill ${r.smart.direction}`}>{r.smart.direction.toUpperCase()}</span> <span className="muted">({r.smart.longs}L / {r.smart.shorts}S)</span>
                  {" · "}Crowd: <span className={`pill ${r.crowd.direction}`}>{r.crowd.direction.toUpperCase()}</span> <span className="muted">({r.crowd.longs}L / {r.crowd.shorts}S)</span>
                  {r.gap !== null && <> · gap <b className="mono">{r.gap.toFixed(0)} pts</b></>}
                </span>
              </div>
            ))}
          </div>
        )}
        {smart && <div style={{ marginTop: 12 }}><SourceStamp source="Centaur · Smart Money vs Crowd" at={smart.data.calculationAt} stale={smart.stale} /></div>}
      </Reveal>

      <div className="cols">
        <Reveal delay={0.1} className="stack">
          <div className="card">
            <h2>Early opportunities · 7d</h2>
            <p className="small muted" style={{ marginTop: 0 }}>Assets only 2 or 3 traders hold that have already moved 10% or more in the held direction.</p>
            {!early ? <Unavailable what="Early opportunities" /> : early.data.results.length === 0 ? <div className="state">Nothing matches right now.</div> : (
              <div className="stack" style={{ gap: 10 }}>
                {early.data.results.slice(0, 8).map((r) => (
                  <div key={`${r.assetId}-${r.direction}`} className="row-between">
                    <span className="row" style={{ gap: 8 }}><Asset id={r.assetId} map={assets} /><span className={`pill ${r.direction}`}>{r.direction.toUpperCase()}</span></span>
                    <span className="small mono">{r.traderCount} traders · move <span className={(r.movementPercent ?? 0) >= 0 ? "pos" : "neg"}>{fmtPct(r.movementPercent)}</span></span>
                  </div>
                ))}
              </div>
            )}
            {early && <div style={{ marginTop: 12 }}><SourceStamp source="Centaur · Early Opportunities" at={early.data.calculationAt} stale={early.stale} /></div>}
          </div>

          <div className="card">
            <h2>Crowd fade</h2>
            <p className="small muted" style={{ marginTop: 0 }}>Where many traders hold the same side. The fade is the opposite direction, shown for context.</p>
            {!fade ? <Unavailable what="Crowd fade" /> : fade.data.results.length === 0 ? <div className="state">No crowded positions right now.</div> : (
              <div className="stack" style={{ gap: 10 }}>
                {fade.data.results.slice(0, 8).map((r) => (
                  <div key={`${r.assetId}-${r.direction}`} className="row-between">
                    <span className="row" style={{ gap: 8 }}><Asset id={r.assetId} map={assets} /><span className={`pill ${r.direction}`}>{r.traderCount} {r.direction}</span></span>
                    <span className="small mono muted">crowd return {r.openReturnPercent !== null ? <span className={r.openReturnPercent >= 0 ? "pos" : "neg"}>{fmtPct(r.openReturnPercent)}</span> : "n/a"} · fade {r.fadeDirection}</span>
                  </div>
                ))}
              </div>
            )}
            {fade && <div style={{ marginTop: 12 }}><SourceStamp source="Centaur · Crowd Fade" at={fade.data.calculationAt} stale={fade.stale} /></div>}
          </div>
        </Reveal>

        <Reveal delay={0.15} className="stack">
          <div className="card">
            <h2>Top theses</h2>
            <p className="small muted" style={{ marginTop: 0 }}>The reasons traders give for their trades, ranked by how many credible voices back them. Text comes from public posts, shown as written.</p>
            {!theses ? <Unavailable what="Theses" /> : theses.data.length === 0 ? <div className="state">No live theses right now.</div> : (
              <div className="stack" style={{ gap: 14 }}>
                {theses.data.slice(0, 8).map((t) => (
                  <div key={t.id} className="stack" style={{ gap: 4 }}>
                    <div className="row-between"><Asset id={t.assetId} map={assets} /><span className="row" style={{ gap: 6 }}><span className={`pill ${t.side === "both" ? "outline" : t.side}`}>{t.side.toUpperCase()}</span><span className="pill outline">{t.status}</span></span></div>
                    <div className="name">{t.title}</div>
                    <div className="small muted">{t.statement}</div>
                    {t.wrongIf && <div className="small"><b>Wrong if:</b> <span className="muted">{t.wrongIf}</span></div>}
                    <div className="small muted">{t.backerCount} backer{t.backerCount === 1 ? "" : "s"} · {t.category}{t.horizon ? ` · ${t.horizon}` : ""}</div>
                  </div>
                ))}
              </div>
            )}
            {theses && <div style={{ marginTop: 12 }}><SourceStamp source="Centaur · Theses" at={theses.fetchedAt} stale={theses.stale} /></div>}
          </div>
        </Reveal>
      </div>
      <p className="small muted">Signals are calculated from public posts and stored prices. They are not financial advice.</p>
    </div>
  );
}
