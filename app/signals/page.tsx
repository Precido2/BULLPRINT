import Link from "next/link";
import { assetsFor, cachedCrowdFade, cachedEarly, cachedSmartMoney, cachedTheses } from "@/lib/signals";
import { fmtPct } from "@/lib/text";
import { birdLine, byDrama, crowdLine, duelLine, headline, sceneOf } from "@/lib/story";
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

const Missing = () => <p className="muted">This part of the story couldn&apos;t be loaded from Centaur just now. Check back in a few minutes.</p>;

export default async function SignalsPage() {
  const [smart, fade, early, theses] = await Promise.all([cachedSmartMoney(), cachedCrowdFade(), cachedEarly(7), cachedTheses()]);
  const duel = byDrama(smart?.data.results ?? []);
  const crowd = [...(fade?.data.results ?? [])].sort((a, b) => b.traderCount - a.traderCount).slice(0, 6);
  const birds = (early?.data.results ?? []).slice(0, 6);
  const ideas = (theses?.data ?? []).slice(0, 5);
  const ids = [...duel.slice(0, 6), ...crowd, ...birds, ...ideas].map((r) => r.assetId);
  const assets = await assetsFor(ids);
  const top = duel[0];
  const name = (id: number) => assets.get(id)?.symbol ?? `asset #${id}`;
  const clashes = duel.filter((r) => sceneOf(r) === "clash").length;
  const losing = crowd.filter((r) => (r.openReturnPercent ?? 0) < 0).length;
  // Chapters are ordered by how much is happening in each right now.
  const heat = { showdown: clashes * 3 + 1, birds: birds.length, crowd: losing * 2, ideas: 0 };

  const order = (Object.keys(heat) as (keyof typeof heat)[]).sort((a, b) => heat[b] - heat[a]);
  const no = (k: keyof typeof heat) => order.indexOf(k) + 1;

  return (
    <article className="sig">
      <Reveal className="card sig-head">
        {top && <Coin id={top.assetId} map={assets} large />}
        <h1>{headline(top, top ? name(top.assetId) : "")}</h1>
        <p>{clashes ? `${clashes} fight${clashes === 1 ? "" : "s"} between the pros and the crowd today.` : "No head-on fights between the pros and the crowd today."} {birds.length ? `${birds.length} early mover${birds.length === 1 ? "" : "s"} spotted.` : "No early movers yet."} {losing ? `${losing} crowded trade${losing === 1 ? " is" : "s are"} losing money.` : ""} The liveliest chapter comes first.</p>
      </Reveal>

      <Reveal className={`card ch${no("showdown")}`}>
        <h2>{no("showdown")}. The showdown</h2>
        <p>In one corner, the top performers. In the other, everyone else.</p>
        {!smart ? <Missing /> : !top ? <p>A quiet day: no asset has enough traders on it to stage a fight.</p> : (
          <div className="sig-grid">
            {duel.slice(0, 6).map((r) => (
              <div className="sig-item" key={r.assetId}>
                <Coin id={r.assetId} map={assets} />
                <p>{duelLine(r)}</p>
              </div>
            ))}
          </div>
        )}
        {smart && <SourceStamp source="Centaur · Smart Money vs Crowd" at={smart.data.calculationAt} stale={smart.stale} />}
      </Reveal>

      <Reveal className={`card ch${no("birds")}`}>
        <h2>{no("birds")}. The early birds</h2>
        <p>Only a couple of traders are in these, and the price has already started moving their way.</p>
        {!early ? <Missing /> : !birds.length ? <p>No early birds right now. Nothing lightly held has moved far enough.</p> : (
          <div className="sig-grid">
            {birds.map((r) => (
              <div className="sig-item" key={`${r.assetId}-${r.direction}`}>
                <Coin id={r.assetId} map={assets} />
                <p>{birdLine(r.traderCount, r.direction, r.movementPercent, r.assetId)} Change: <b>{fmtPct(r.movementPercent)}</b></p>
              </div>
            ))}
          </div>
        )}
        {early && <SourceStamp source="Centaur · Early Opportunities" at={early.data.calculationAt} stale={early.stale} />}
      </Reveal>

      <Reveal className={`card ch${no("crowd")}`}>
        <h2>{no("crowd")}. The crowded room</h2>
        <p>When lots of people squeeze onto one side, some traders like to look the other way. That is called fading the crowd.</p>
        {!fade ? <Missing /> : !crowd.length ? <p>Plenty of elbow room today. No position looks crowded.</p> : (
          <div className="sig-grid">
            {crowd.map((r) => (
              <div className="sig-item" key={`${r.assetId}-${r.direction}`}>
                <Coin id={r.assetId} map={assets} />
                <p>{crowdLine(r.traderCount, r.direction, r.openReturnPercent, r.fadeDirection, r.assetId)}{r.openReturnPercent !== null && <> Crowd return: <b>{fmtPct(r.openReturnPercent)}</b></>}</p>
              </div>
            ))}
          </div>
        )}
        {fade && <SourceStamp source="Centaur · Crowd Fade" at={fade.data.calculationAt} stale={fade.stale} />}
      </Reveal>

      <Reveal className={`card ch${no("ideas")}`}>
        <h2>{no("ideas")}. In their own words</h2>
        <p>The reasons behind the trades, taken from public posts.</p>
        {!theses ? <Missing /> : !ideas.length ? <p>Nobody has put forward a live thesis right now.</p> : ideas.map((t) => (
          <div className="sig-idea" key={t.id}>
            <div className="row" style={{ gap: 8, flexWrap: "wrap" }}><Coin id={t.assetId} map={assets} /><span className={`pill ${t.side === "both" ? "outline" : t.side}`}>{t.side}</span><span className="pill outline">{t.status}</span></div>
            <h3>{t.title}</h3>
            <p>{t.statement}</p>
            {t.wrongIf && <p><b>Wrong if:</b> {t.wrongIf}</p>}
            <p className="small muted">{t.backerCount} backer{t.backerCount === 1 ? "" : "s"}</p>
          </div>
        ))}
        {theses && <SourceStamp source="Centaur · Theses" at={theses.fetchedAt} stale={theses.stale} />}
      </Reveal>

      <p className="small muted sig-end">The end, for now. This story describes positioning from public posts and stored prices. It does not predict price and is not financial advice.</p>
    </article>
  );
}
