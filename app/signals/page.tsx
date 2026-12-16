import Link from "next/link";
import { assetsFor, cachedCrowdFade, cachedEarly, cachedSmartMoney, cachedTheses } from "@/lib/signals";
import { fmtPct } from "@/lib/text";
import { AssetLogo, Reveal, SourceStamp } from "@/components/ui";
import type { AssetLite } from "@/lib/trader-intelligence";

export const dynamic = "force-dynamic";

type Map_ = Map<number, AssetLite>;

const Coin = ({ id, map, large }: { id: number; map: Map_; large?: boolean }) => {
  const a = map.get(id);
  if (!a) return <b>asset #{id}</b>;
  return (
    <Link href={`/markets/${encodeURIComponent(a.symbol)}`} className="coin">
      <AssetLogo symbol={a.symbol} url={a.logo_url} large={large} /><b>${a.symbol}</b>
    </Link>
  );
};

const lean = (d: string) => (d === "long" ? "betting on a rise" : d === "short" ? "betting on a fall" : "split down the middle");
const traders = (n: number) => `${n} trader${n === 1 ? "" : "s"}`;
const Missing = () => <p className="muted">This part of the story couldn&apos;t be loaded from Centaur just now. Check back in a few minutes.</p>;

export default async function SignalsPage() {
  const [smart, fade, early, theses] = await Promise.all([cachedSmartMoney(), cachedCrowdFade(), cachedEarly(7), cachedTheses()]);
  const duel = [...(smart?.data.results ?? [])].sort((a, b) => (b.gap ?? -1) - (a.gap ?? -1));
  const crowd = [...(fade?.data.results ?? [])].sort((a, b) => b.traderCount - a.traderCount).slice(0, 6);
  const birds = (early?.data.results ?? []).slice(0, 6);
  const ideas = (theses?.data ?? []).slice(0, 5);
  const ids = [...duel.slice(0, 6), ...crowd, ...birds, ...ideas].map((r) => r.assetId);
  const assets = await assetsFor(ids);
  const top = duel[0];
  const name = (id: number) => assets.get(id)?.symbol ?? `asset #${id}`;

  return (
    <article className="story">
      <Reveal className="card story-head">
        {top && <Coin id={top.assetId} map={assets} large />}
        <h1>{!top ? "Today on the trading floor"
          : top.smart.direction !== top.crowd.direction ? `The pros and the crowd are at odds over ${name(top.assetId)}`
          : `${name(top.assetId)}: same side, different conviction`}</h1>
        <p>A live read of what tracked traders are holding, told in four short chapters. It updates as their positions change.</p>
      </Reveal>

      <Reveal className="card">
        <h2>1. The showdown</h2>
        <p>In one corner, the top performers. In the other, everyone else.</p>
        {!smart ? <Missing /> : !top ? <p>A quiet day: no asset has enough traders on it to stage a fight.</p> : (
          <div className="story-grid">
            {duel.slice(0, 6).map((r) => (
              <div className="story-item" key={r.assetId}>
                <Coin id={r.assetId} map={assets} />
                <p>The pros are {lean(r.smart.direction)} ({r.smart.longs} long, {r.smart.shorts} short). The crowd is {lean(r.crowd.direction)} ({r.crowd.longs} long, {r.crowd.shorts} short).{r.gap !== null && ` That is a ${r.gap.toFixed(0)}-point gap.`}</p>
              </div>
            ))}
          </div>
        )}
        {smart && <SourceStamp source="Centaur · Smart Money vs Crowd" at={smart.data.calculationAt} stale={smart.stale} />}
      </Reveal>

      <Reveal className="card">
        <h2>2. The early birds</h2>
        <p>Only a couple of traders are in these, and the price has already started moving their way.</p>
        {!early ? <Missing /> : !birds.length ? <p>No early birds right now. Nothing lightly held has moved far enough.</p> : (
          <div className="story-grid">
            {birds.map((r) => (
              <div className="story-item" key={`${r.assetId}-${r.direction}`}>
                <Coin id={r.assetId} map={assets} />
                <p>{traders(r.traderCount)} went <span className={`pill ${r.direction}`}>{r.direction}</span>. Price change since: <b>{fmtPct(r.movementPercent)}</b>.</p>
              </div>
            ))}
          </div>
        )}
        {early && <SourceStamp source="Centaur · Early Opportunities" at={early.data.calculationAt} stale={early.stale} />}
      </Reveal>

      <Reveal className="card">
        <h2>3. The crowded room</h2>
        <p>When lots of people squeeze onto one side, some traders like to look the other way. That is called fading the crowd.</p>
        {!fade ? <Missing /> : !crowd.length ? <p>Plenty of elbow room today. No position looks crowded.</p> : (
          <div className="story-grid">
            {crowd.map((r) => (
              <div className="story-item" key={`${r.assetId}-${r.direction}`}>
                <Coin id={r.assetId} map={assets} />
                <p>{traders(r.traderCount)} are <span className={`pill ${r.direction}`}>{r.direction}</span>{r.openReturnPercent !== null && <>, with a crowd return of <b>{fmtPct(r.openReturnPercent)}</b></>}. A fader would look {r.fadeDirection}.</p>
              </div>
            ))}
          </div>
        )}
        {fade && <SourceStamp source="Centaur · Crowd Fade" at={fade.data.calculationAt} stale={fade.stale} />}
      </Reveal>

      <Reveal className="card">
        <h2>4. In their own words</h2>
        <p>The reasons behind the trades, taken from public posts.</p>
        {!theses ? <Missing /> : !ideas.length ? <p>Nobody has put forward a live thesis right now.</p> : ideas.map((t) => (
          <div className="story-idea" key={t.id}>
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}><Coin id={t.assetId} map={assets} /><span className={`pill ${t.side === "both" ? "outline" : t.side}`}>{t.side}</span><span className="pill outline">{t.status}</span></div>
            <h3>{t.title}</h3>
            <p>{t.statement}</p>
            {t.wrongIf && <p><b>Wrong if:</b> {t.wrongIf}</p>}
            <p className="small muted">{t.backerCount} backer{t.backerCount === 1 ? "" : "s"}</p>
          </div>
        ))}
        {theses && <SourceStamp source="Centaur · Theses" at={theses.fetchedAt} stale={theses.stale} />}
      </Reveal>

      <p className="small muted">The end, for now. This story describes positioning from public posts and stored prices. It does not predict price and is not financial advice.</p>
    </article>
  );
}
