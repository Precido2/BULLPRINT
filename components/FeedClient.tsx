"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import CallCard from "./CallCard";
import { TimeAgo } from "./ui";
import type { FeedItem } from "@/lib/feed";

type Filter = "all" | "following" | "long" | "short" | "open" | "close";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All activity" }, { id: "following", label: "Following" }, { id: "long", label: "Long" },
  { id: "short", label: "Short" }, { id: "open", label: "New opens" }, { id: "close", label: "Closures" },
];

export default function FeedClient({ initial, following: f0, serverTime }: { initial: FeedItem[]; following: number[]; serverTime: string }) {
  const [items, setItems] = useState(initial);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [following, setFollowing] = useState(new Set(f0));
  const [filter, setFilter] = useState<Filter>("all");
  const [asset, setAsset] = useState("all");
  const [q, setQ] = useState("");
  const [sort, setSort] = useState<"new" | "old" | "trader">("new");
  const [checked, setChecked] = useState<string>(serverTime);
  const [failed, setFailed] = useState(false);
  const newest = useRef(initial[0]?.writtenAt);

  const poll = useCallback(async () => {
    try {
      const url = newest.current ? `/api/feed?after=${encodeURIComponent(newest.current)}` : "/api/feed";
      const j = await (await fetch(url, { cache: "no-store" })).json();
      if (!j.ok) throw new Error();
      setFailed(false); setChecked(j.serverTime); setFollowing(new Set(j.following));
      const incoming: FeedItem[] = j.items;
      if (incoming.length) {
        setItems((cur) => { const ids = new Set(cur.map((x) => x.id)); const add = incoming.filter((x) => !ids.has(x.id)); if (!add.length) return cur; newest.current = add[0].writtenAt > (newest.current ?? "") ? add[0].writtenAt : newest.current; setFresh((s) => new Set([...s, ...add.map((a) => a.id)])); return [...add, ...cur].slice(0, 150); });
      }
    } catch { setFailed(true); }
  }, []);

  useEffect(() => {
    const id = setInterval(() => { if (!document.hidden) poll(); }, 30000);
    return () => clearInterval(id);
  }, [poll]);

  const assets = useMemo(() => { const m = new Map<string, string>(); items.forEach((g) => g.events.forEach((e) => m.set(e.asset.symbol, e.asset.symbol))); return [...m.keys()].sort(); }, [items]);

  const view = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let out = items.filter((g) => {
      if (filter === "following" && !following.has(g.trader.id)) return false;
      if (filter === "long" && !g.events.some((e) => e.direction === "long")) return false;
      if (filter === "short" && !g.events.some((e) => e.direction === "short")) return false;
      if (filter === "open" && !g.events.some((e) => e.type === "open")) return false;
      if (filter === "close" && !g.events.some((e) => e.type === "close")) return false;
      if (asset !== "all" && !g.events.some((e) => e.asset.symbol === asset)) return false;
      if (needle && !(g.trader.name.toLowerCase().includes(needle) || (g.trader.slug ?? "").toLowerCase().includes(needle) || g.events.some((e) => e.asset.symbol.toLowerCase().includes(needle)) || (g.source.text ?? "").toLowerCase().includes(needle))) return false;
      return true;
    });
    if (sort === "old") out = [...out].reverse();
    if (sort === "trader") out = [...out].sort((a, b) => a.trader.name.localeCompare(b.trader.name));
    return out;
  }, [items, filter, asset, q, sort, following]);

  return (
    <div>
      <div className="filters">
        {FILTERS.map((f) => <button key={f.id} className={`chip${filter === f.id ? " on" : ""}`} onClick={() => setFilter(f.id)} aria-pressed={filter === f.id}>{f.label}</button>)}
      </div>
      <div className="filters">
        <input className="input" style={{ flex: "1 1 200px" }} placeholder="Search trader, asset or text…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the feed" />
        <select className="input" value={asset} onChange={(e) => setAsset(e.target.value)} aria-label="Filter by asset"><option value="all">All assets</option>{assets.map((a) => <option key={a} value={a}>${a}</option>)}</select>
        <select className="input" value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort"><option value="new">Newest first</option><option value="old">Oldest first</option><option value="trader">Trader A–Z</option></select>
        <button className="btn btn-sm" onClick={poll}>Refresh</button>
      </div>
      <div className="srcstamp" style={{ marginBottom: 12 }}>
        <span className="dot live" /> Auto-checks every 30s · last checked <TimeAgo iso={checked} /> · {view.length} of {items.length} calls shown {failed && <span className="pill warn">update failed, retrying</span>}
      </div>
      {view.length === 0 && <div className="state">{items.length === 0 ? "No calls in the feed yet. Check back shortly." : "No calls match these filters."}</div>}
      <div className="grid">
        <AnimatePresence initial={false}>
          {view.map((g) => <CallCard key={g.id} g={g} following={following.has(g.trader.id)} fresh={fresh.has(g.id)} />)}
        </AnimatePresence>
      </div>
    </div>
  );
}
