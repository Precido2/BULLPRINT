import { db } from "@/lib/supabase";
import { readFollowerKey } from "@/lib/identity";
import { assetDirectory, crowdFromActivity, loadActivity } from "@/lib/trader-intelligence";
import { getMarketStatus, hlCoinFor, loadMarkets } from "@/lib/market-data";
import MarketsClient, { type MarketRow } from "@/components/MarketsClient";
import { Reveal, SourceStamp } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function MarketsPage() {
  let rows: MarketRow[] = [];
  let error: string | null = null;
  const [mk, status] = await Promise.all([loadMarkets(), getMarketStatus()]);
  try {
    const [act, assets] = await Promise.all([loadActivity(7), assetDirectory()]);
    const key = readFollowerKey();
    const { data: wl } = key ? await db().from("watchlist").select("asset_id").eq("follower_key", key) : { data: [] as { asset_id: number }[] };
    const watch = new Set((wl ?? []).map((w) => Number(w.asset_id)));
    const crowd = new Map(crowdFromActivity(act).map((c) => [c.assetId, c]));
    rows = [...assets.values()].map((a) => {
      const coin = mk ? hlCoinFor(a, mk.data) : null; const m = coin && mk ? mk.data[coin] : null; const c = crowd.get(a.id);
      return { assetId: a.id, symbol: a.symbol, name: a.name, logo: a.logo_url, coin, mark: m?.markPx ?? null, change24h: m?.change24hPct ?? null, funding: m?.funding ?? null, oi: m?.openInterestUsd ?? null, vol: m?.dayVolumeUsd ?? null, long: c?.long ?? 0, short: c?.short ?? 0, traders: c?.traders ?? 0, calls: c?.calls ?? 0, watching: watch.has(a.id) };
    });
  } catch { error = "Couldn't load assets right now."; }
  return (
    <Reveal>
      <h1>Markets</h1>
      <p className="sub">Every asset traders are calling, with Hyperliquid market context where a matching perpetual exists. Assets without one show Centaur data only.</p>
      {status.state === "offline" && <div className="note" style={{ marginBottom: 12 }}>Hyperliquid market data is unavailable right now. Trader activity is still shown.</div>}
      {error ? <div className="state error">{error}</div> : <MarketsClient rows={rows} />}
      <div style={{ marginTop: 12 }}><SourceStamp source="Hyperliquid metaAndAssetCtxs · Centaur feed" at={status.fetchedAt} stale={status.state === "delayed"} /></div>
    </Reveal>
  );
}
