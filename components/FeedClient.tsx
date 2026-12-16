"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence } from "framer-motion";
import Link from "next/link";
import CallCard from "./CallCard";
import Avatar from "./Avatar";
import Icon from "./icons";
import { AssetLogo, TimeAgo } from "./ui";
import { useFollow } from "./useFollow";
import FeedPulse from "./FeedPulse";
import type { FeedItem } from "@/lib/feed";

type Filter = "all" | "long" | "short" | "open" | "close";
const FILTERS: { id: Filter; label: string }[] = [
  { id: "all", label: "All" }, { id: "long", label: "Long" }, { id: "short", label: "Short" },
  { id: "open", label: "New opens" }, { id: "close", label: "Closures" },
];

export default function FeedClient({ initial, following: f0, serverTime }: { initial: FeedItem[]; following: number[]; serverTime: string }) {
  const [items, setItems] = useState(initial);
  const [fresh, setFresh] = useState<Set<string>>(new Set());
  const [pending, setPending] = useState<FeedItem[]>([]);
  const [tab, setTab] = useState<"all" | "following">("all");
  const { following, setFollowing, busy, toggle } = useFollow(f0);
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
      // New posts wait behind a "Show posts" bar, so the timeline never jumps while you read.
      if (incoming.length) {
        newest.current = incoming[0].writtenAt > (newest.current ?? "") ? incoming[0].writtenAt : newest.current;
        setPending((cur) => { const ids = new Set(cur.map((x) => x.id)); return [...incoming.filter((x) => !ids.has(x.id)), ...cur].slice(0, 150); });
      }
    } catch { setFailed(true); }
  }, [setFollowing]);

  const showPending = () => {
    const ids = new Set(items.map((x) => x.id));
    const add = pending.filter((x) => !ids.has(x.id));
    setItems([...add, ...items].slice(0, 150));
    setFresh(new Set(add.map((a) => a.id)));
    setPending([]);
  };
  const unseen = pending.filter((p) => !items.some((x) => x.id === p.id)).length;

  // Right-hand column, built only from the posts already loaded.
  const trends = useMemo(() => {
    const m = new Map<string, { symbol: string; logo: string | null; long: number; short: number }>();
    items.forEach((g) => g.events.forEach((e) => {
      const t = m.get(e.asset.symbol) ?? { symbol: e.asset.symbol, logo: e.asset.logoUrl, long: 0, short: 0 };
      t[e.direction]++;
      m.set(e.asset.symbol, t);
    }));
    return [...m.values()].sort((a, b) => b.long + b.short - (a.long + a.short)).slice(0, 5);
  }, [items]);
  const suggested = useMemo(() => {
    const m = new Map<number, FeedItem["trader"] & { n: number }>();
    items.forEach((g) => m.set(g.trader.id, { ...g.trader, n: (m.get(g.trader.id)?.n ?? 0) + 1 }));
    return [...m.values()].sort((a, b) => b.n - a.n);
  }, [items]);
  const who = suggested.filter((t) => !f0.includes(t.id)).slice(0, 4);

  useEffect(() => {
    const id = setInterval(() => { if (!document.hidden) poll(); }, 30000);
    return () => clearInterval(id);
  }, [poll]);

  const assets = useMemo(() => { const m = new Map<string, string>(); items.forEach((g) => g.events.forEach((e) => m.set(e.asset.symbol, e.asset.symbol))); return [...m.keys()].sort(); }, [items]);

  const view = useMemo(() => {
    const needle = q.trim().toLowerCase();
    let out = items.filter((g) => {
      if (tab === "following" && !following.has(g.trader.id)) return false;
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
  }, [items, filter, asset, q, sort, following, tab]);

  return (
    <div className="x">
      <section className="xcol" aria-label="Timeline">
        <div className="xtop">
          <h1><img src="/logo.svg" alt="" width={30} height={30} />Live feed</h1>
          <div className="xtabs" role="tablist">
            {([["all", "For you"], ["following", "Following"]] as const).map(([id, label]) => (
              <button key={id} role="tab" aria-selected={tab === id} className={tab === id ? "on" : ""} onClick={() => setTab(id)}><span>{label}</span></button>
            ))}
          </div>
        </div>
        <div className="xfilters">
          {FILTERS.map((f) => <button key={f.id} className={`xchip${filter === f.id ? " on" : ""}`} onClick={() => setFilter(f.id)} aria-pressed={filter === f.id}>{f.label}</button>)}
          <select value={asset} onChange={(e) => setAsset(e.target.value)} aria-label="Filter by asset"><option value="all">All assets</option>{assets.map((a) => <option key={a} value={a}>${a}</option>)}</select>
          <select value={sort} onChange={(e) => setSort(e.target.value as typeof sort)} aria-label="Sort"><option value="new">Latest</option><option value="old">Oldest</option><option value="trader">Trader A–Z</option></select>
        </div>
        <div className="xstatus">
          <span className="dot live" />
          <span>Checks every 30s, last <TimeAgo iso={checked} /></span>
          {failed && <span className="pill warn">update failed, retrying</span>}
          <button onClick={poll}>Refresh</button>
        </div>
        <div className="xlegend" aria-label="How to read a call">
          <span><i className="dot-l" />Long = bet the price rises</span>
          <span><i className="dot-s" />Short = bet it falls</span>
          <span>Entry = price the trader got in</span>
          <span>Market = live Hyperliquid price</span>
        </div>
        {unseen > 0 && <button className="xshow" onClick={showPending}>Show {unseen} post{unseen > 1 ? "s" : ""}</button>}
        {view.length === 0 && <div className="xempty">{items.length === 0 ? "No calls in the feed yet. Check back shortly." : tab === "following" && following.size === 0 ? "Follow a trader and their posts appear here." : "No posts match these filters."}</div>}
        <AnimatePresence initial={false}>
          {view.map((g) => <CallCard key={g.id} g={g} following={following.has(g.trader.id)} fresh={fresh.has(g.id)} onToggleFollow={() => toggle(g.trader.id)} followBusy={busy === g.trader.id} />)}
        </AnimatePresence>
      </section>

      <aside className="xside">
        <label className="xsearch"><Icon name="search" /><input placeholder="Search posts" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search the feed" /></label>
        <FeedPulse items={items} />
        {trends.length > 0 && (
          <div className="xbox">
            <h2>What&apos;s happening</h2>
            {trends.map((t) => (
              <Link key={t.symbol} href={`/markets/${encodeURIComponent(t.symbol)}`} className="xrow">
                <AssetLogo symbol={t.symbol} url={t.logo} />
                <span className="xgrow"><b>${t.symbol}</b><span className="xmuted">{t.long} long · {t.short} short in this feed</span></span>
              </Link>
            ))}
          </div>
        )}
        {who.length > 0 && (
          <div className="xbox">
            <h2>Who to follow</h2>
            {who.map((t) => (
              <div key={t.id} className="xrow">
                <Link href={`/traders/${t.id}`} className="xgrow xwho"><Avatar name={t.name} url={t.avatarUrl} /><span className="xgrow"><b>{t.name}</b><span className="xmuted">{t.slug ? `@${t.slug}` : `${t.n} posts`}</span></span></Link>
                <button className={`xfollow${following.has(t.id) ? " on" : ""}`} onClick={() => toggle(t.id)} disabled={busy === t.id}>{following.has(t.id) ? "Following" : "Follow"}</button>
              </div>
            ))}
          </div>
        )}
      </aside>
    </div>
  );
}
