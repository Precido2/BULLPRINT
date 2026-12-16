"use client";
import { PriceChart, DepthChart, type Marker } from "./charts";
import { fmtLivePrice, useLivePrice } from "./LivePrices";
import { useGame } from "./GameProvider";
import { fmtPct } from "@/lib/text";

export function AssetPrice({ coin, seed, change }: { coin: string; seed: number | null; change: number | null }) {
  const live = useLivePrice(coin);
  const p = live ?? seed;
  return (
    <div className="row" style={{ gap: 12, alignItems: "baseline" }}>
      <span className="mono" style={{ fontSize: 34, fontWeight: 750, letterSpacing: "-.02em" }}>{p !== null ? fmtLivePrice(p) : "n/a"}</span>
      {change !== null && <span className={`mono ${change >= 0 ? "pos" : "neg"}`}>{fmtPct(change, 2)} · 24h</span>}
      {live !== null && <span className="pill outline"><span className="dot live" />live</span>}
    </div>
  );
}

export default function AssetCharts({ coin, markers }: { coin: string; markers: Marker[] }) {
  const { track } = useGame();
  return (
    <div className="stack">
      <div className="card"><h2>Price history · {coin}-PERP</h2><PriceChart coin={coin} markers={markers} onInteract={() => track("chart_interact", coin)} /></div>
      <div className="card"><h2>Order book depth</h2><DepthChart coin={coin} /></div>
    </div>
  );
}
