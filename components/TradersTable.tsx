"use client";
import Link from "next/link";
import { useMemo, useState } from "react";
import Avatar from "./Avatar";
import FollowButton from "./FollowButton";
import { fmtPct } from "@/lib/text";

export type TraderRow = { id: number; name: string; slug: string | null; avatar: string | null; calls: number; opens: number; win30: number | null; avg30: number | null; scored30: number; followers: number; following: boolean };
type SortKey = "calls" | "win30" | "avg30" | "followers" | "name";

export default function TradersTable({ rows }: { rows: TraderRow[] }) {
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<SortKey>("calls");
  const [onlyF, setOnlyF] = useState(false);
  const view = useMemo(() => {
    const n = q.trim().toLowerCase();
    const out = rows.filter((r) => (!n || r.name.toLowerCase().includes(n) || (r.slug ?? "").toLowerCase().includes(n)) && (!onlyF || r.following));
    const v = (r: TraderRow) => (sort === "name" ? r.name.toLowerCase() : sort === "calls" ? r.calls : sort === "followers" ? r.followers : sort === "win30" ? r.win30 ?? -1 : r.avg30 ?? -1e9);
    return out.sort((a, b) => (sort === "name" ? String(v(a)).localeCompare(String(v(b))) : (v(b) as number) - (v(a) as number)));
  }, [rows, q, sort, onlyF]);
  const th = (k: SortKey, label: string, cls = "num") => <th className={`sortable ${cls}`} onClick={() => setSort(k)} aria-sort={sort === k ? "descending" : "none"}>{label}{sort === k ? " ↓" : ""}</th>;
  return (
    <div>
      <div className="filters">
        <input className="input" style={{ flex: "1 1 220px" }} placeholder="Search traders…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search traders" />
        <select className="input" value={sort} onChange={(e) => setSort(e.target.value as SortKey)} aria-label="Sort traders"><option value="calls">Most calls (7d)</option><option value="win30">Win rate 30D</option><option value="avg30">Avg return 30D</option><option value="followers">Most followed</option><option value="name">Name A–Z</option></select>
        <button className={`chip${onlyF ? " on" : ""}`} onClick={() => setOnlyF((o) => !o)} aria-pressed={onlyF}>Following only</button>
      </div>
      {view.length === 0 ? <div className="state">No traders match.</div> : (
        <div className="table-wrap"><table className="table">
          <thead><tr><th className="sortable" onClick={() => setSort("name")}>Trader</th>{th("calls", "Calls 7D")}{th("win30", "Win 30D")}{th("avg30", "Avg 30D")}<th className="num hide-sm">Scored</th>{th("followers", "Followers", "num hide-sm")}<th /></tr></thead>
          <tbody>{view.map((r) => (
            <tr key={r.id}>
              <td><Link href={`/traders/${r.id}`} className="trader"><Avatar name={r.name} url={r.avatar} /><div style={{ minWidth: 0 }}><div className="name">{r.name}</div>{r.slug && <div className="muted small">@{r.slug}</div>}</div></Link></td>
              <td className="num">{r.calls}</td>
              <td className="num">{r.win30 !== null ? `${r.win30.toFixed(0)}%` : "n/a"}</td>
              <td className={`num ${r.avg30 !== null && r.avg30 >= 0 ? "pos" : "neg"}`}>{fmtPct(r.avg30)}</td>
              <td className="num hide-sm">{r.scored30 < 5 ? <span className="pill warn" title="Fewer than 5 scored positions">{r.scored30} · low</span> : r.scored30}</td>
              <td className="num hide-sm">{r.followers}</td>
              <td><FollowButton traderId={r.id} initiallyFollowing={r.following} size="sm" /></td>
            </tr>))}</tbody>
        </table></div>
      )}
    </div>
  );
}
