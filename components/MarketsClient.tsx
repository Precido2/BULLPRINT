"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import { AssetLogo } from "./ui";
import WatchButton from "./WatchButton";
import { SplitBar } from "./charts";
import { fmtLivePrice, useLive } from "./LivePrices";
import { fmtCompactUsd, fmtFunding, fmtPct } from "@/lib/text";

export type MarketRow = { assetId: number; symbol: string; name: string; logo: string | null; coin: string | null; mark: number | null; change24h: number | null; funding: number | null; oi: number | null; vol: number | null; long: number; short: number; traders: number; calls: number; watching: boolean };
type K = "calls" | "traders" | "vol" | "oi" | "change" | "symbol";

export default function MarketsClient({ rows }: { rows: MarketRow[] }) {
  const { mids } = useLive();
  const [q, setQ] = useState(""); const [sort, setSort] = useState<K>("calls"); const [only, setOnly] = useState(false);
  const view = useMemo(() => {
    const n = q.trim().toLowerCase();
    const v = (r: MarketRow) => sort === "calls" ? r.calls : sort === "traders" ? r.traders : sort === "vol" ? r.vol ?? -1 : sort === "oi" ? r.oi ?? -1 : sort === "change" ? Math.abs(r.change24h ?? -1) : 0;
    return rows.filter((r) => (!n || r.symbol.toLowerCase().includes(n) || r.name.toLowerCase().includes(n)) && (!only || r.watching)).sort((a, b) => sort === "symbol" ? a.symbol.localeCompare(b.symbol) : v(b) - v(a));
  }, [rows, q, sort, only]);
  return (
    <div>
      <div className="filters">
        <input className="input" style={{ flex: "1 1 200px" }} placeholder="Search assets…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search assets" />
        <select className="input" value={sort} onChange={(e) => setSort(e.target.value as K)} aria-label="Sort assets"><option value="calls">Most calls (7d)</option><option value="traders">Most traders (7d)</option><option value="vol">24h volume</option><option value="oi">Open interest</option><option value="change">Biggest 24h move</option><option value="symbol">Symbol A–Z</option></select>
        <button className={`chip${only ? " on" : ""}`} onClick={() => setOnly((o) => !o)} aria-pressed={only}>Watchlist</button>
      </div>
      {view.length === 0 ? <div className="state">{only ? "Your watchlist is empty. Star an asset to add it." : "No assets match."}</div> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>Asset</th><th className="num">Price</th><th className="num hide-sm">24h</th><th className="num hide-sm">Funding/h</th><th className="num hide-sm">Open interest</th><th>Trader calls 7d</th><th /></tr></thead>
          <tbody>{view.map((r) => { const live = r.coin ? mids[r.coin] ?? r.mark : null; return (
            <tr key={r.assetId}>
              <td><Link href={`/markets/${encodeURIComponent(r.symbol)}`} className="row" style={{ gap: 10 }}><AssetLogo symbol={r.symbol} url={r.logo} /><div><b className="asset">${r.symbol}</b><div className="small muted" style={{ maxWidth: 160, overflow: "hidden", textOverflow: "ellipsis" }}>{r.name}</div></div></Link></td>
              <td className="num mono">{live !== null && live !== undefined ? fmtLivePrice(live) : <span className="muted" title="No matching Hyperliquid perpetual">n/a</span>}</td>
              <td className={`num hide-sm ${r.change24h === null ? "" : r.change24h >= 0 ? "pos" : "neg"}`}>{fmtPct(r.change24h, 2)}</td>
              <td className="num hide-sm">{fmtFunding(r.funding)}</td>
              <td className="num hide-sm">{fmtCompactUsd(r.oi)}</td>
              <td style={{ minWidth: 150 }}><div className="small muted num" style={{ marginBottom: 4 }}>{r.calls} calls · {r.traders} traders · <span className="pos">{r.long}L</span>/<span className="neg">{r.short}S</span></div><SplitBar long={r.long} short={r.short} /></td>
              <td><WatchButton assetId={r.assetId} initially={r.watching} small /></td>
            </tr>); })}</tbody>
        </table></div>
      )}
    </div>
  );
}
