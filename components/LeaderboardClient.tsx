"use client";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import Avatar from "./Avatar";
import { AssetLogo } from "./ui";
import { useGame } from "./GameProvider";
import { fmtPct } from "@/lib/text";

export type LbRow = { traderId: number; name: string; slug: string | null; avatar: string | null; metric: number | null; win: number | null; avg: number | null; median: number | null; scored: number; sampled: number; positions: number; events: number; followers: number };
export type Boards = Record<string, LbRow[] | null>;
const CATS = [
  { id: "median", label: "Top performers", metric: "Median return", fmt: "pct" },
  { id: "win", label: "Highest win rate", metric: "Win rate", fmt: "win" },
  { id: "avg", label: "Best avg return", metric: "Avg return", fmt: "pct" },
  { id: "active", label: "Most active", metric: "Positions (7d)", fmt: "int" },
  { id: "followed", label: "Most followed", metric: "Followers", fmt: "int" },
  { id: "asset", label: "By asset", metric: "Avg return 30D", fmt: "pct" },
] as const;

export default function LeaderboardClient({ boards, assets, minPositions }: { boards: Boards; assets: { id: number; symbol: string }[]; minPositions: number }) {
  const { track } = useGame();
  const [cat, setCat] = useState<(typeof CATS)[number]["id"]>("median");
  const [win, setWin] = useState<"7D" | "30D">("30D");
  const [asset, setAsset] = useState(assets[0]?.id ?? 0);
  const [q, setQ] = useState("");
  const [sortAsc, setSortAsc] = useState(false);
  useEffect(() => { track("leaderboard_view", "lb"); }, [track]);
  const c = CATS.find((x) => x.id === cat)!;
  const dataKey = cat === "active" || cat === "followed" ? cat : cat === "asset" ? `asset:${asset}` : `${cat}:${win}`;
  const rows = boards[dataKey];
  const view = useMemo(() => {
    const n = q.trim().toLowerCase();
    const out = (rows ?? []).filter((r) => !n || r.name.toLowerCase().includes(n) || (r.slug ?? "").toLowerCase().includes(n));
    return sortAsc ? [...out].reverse() : out;
  }, [rows, q, sortAsc]);
  const fmt = (r: LbRow) => r.metric === null ? "n/a" : c.fmt === "int" ? String(r.metric) : c.fmt === "win" ? `${r.metric.toFixed(0)}%` : fmtPct(r.metric);
  return (
    <div>
      <div className="filters">{CATS.map((x) => <button key={x.id} className={`chip${cat === x.id ? " on" : ""}`} onClick={() => setCat(x.id)} aria-pressed={cat === x.id}>{x.label}</button>)}</div>
      <div className="filters">
        {(cat === "median" || cat === "win" || cat === "avg") && <div className="seg">{(["7D", "30D"] as const).map((w) => <button key={w} className={win === w ? "on" : ""} onClick={() => setWin(w)}>{w}</button>)}</div>}
        {cat === "asset" && <div className="row" role="group" aria-label="Asset" style={{ gap: 6 }}>{assets.map((a) => <button key={a.id} className={`chip chip-coin${asset === a.id ? " on" : ""}`} onClick={() => setAsset(a.id)} aria-pressed={asset === a.id}><AssetLogo symbol={a.symbol} />${a.symbol}</button>)}</div>}
        <input className="input" style={{ flex: "1 1 200px" }} placeholder="Search traders…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search leaderboard" />
        <button className="btn btn-sm" onClick={() => setSortAsc((s) => !s)}>{sortAsc ? "Worst first" : "Best first"}</button>
      </div>
      {rows === null || rows === undefined ? <div className="state error">This ranking is unavailable right now.</div> : view.length === 0 ? <div className="state">No traders qualify{q ? " for this search" : ""}.</div> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th>#</th><th>Trader</th><th className="num">{c.metric}</th><th className="num hide-sm">Win rate</th><th className="num hide-sm">Avg</th><th className="num">Scored / sampled</th></tr></thead>
          <tbody>{view.map((r, i) => {
            const low = cat !== "active" && cat !== "followed" && r.scored < 10;
            return (<tr key={r.traderId}>
              <td className="mono muted">{sortAsc ? view.length - i : i + 1}</td>
              <td><Link href={`/traders/${r.traderId}`} className="trader"><Avatar name={r.name} url={r.avatar} /><div style={{ minWidth: 0 }}><div className="name">{r.name}</div>{r.slug && <div className="muted small">@{r.slug}</div>}</div></Link></td>
              <td className={`num ${c.fmt === "pct" && r.metric !== null ? (r.metric >= 0 ? "pos" : "neg") : ""}`}><b>{fmt(r)}</b></td>
              <td className="num hide-sm">{r.win !== null ? `${r.win.toFixed(0)}%` : "n/a"}</td>
              <td className="num hide-sm">{fmtPct(r.avg)}</td>
              <td className="num">{r.scored}/{r.sampled}{low && <span className="pill warn flag" title="Fewer than 10 scored positions"><span aria-hidden="true" className="flag-i">⚠</span><span className="flag-t">small sample</span></span>}</td>
            </tr>);
          })}</tbody>
        </table></div>
      )}
      <p className="small muted">Performance rankings require at least {minPositions} scored positions and use Centaur&apos;s server-side ranking over the last 12 months. A high win rate on a small sample is not evidence of future performance; check the scored/sampled counts.</p>
    </div>
  );
}
