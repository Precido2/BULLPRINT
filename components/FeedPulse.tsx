"use client";
// Summarises the calls already on screen into a per-asset lean. Built only from the feed, never advice.
import { useMemo } from "react";
import Link from "next/link";
import { AssetLogo } from "./ui";
import { SplitBar } from "./charts";
import { fmtPct } from "@/lib/text";
import type { FeedItem } from "@/lib/feed";

export default function FeedPulse({ items }: { items: FeedItem[] }) {
  const rows = useMemo(() => {
    const m = new Map<string, { symbol: string; logo: string | null; long: number; short: number; fav: number[] }>();
    items.forEach((g) => g.events.forEach((e) => {
      const sym = e.asset.symbol.toUpperCase();
      const r = m.get(sym) ?? { symbol: sym, logo: e.asset.logoUrl, long: 0, short: 0, fav: [] };
      r[e.direction]++;
      const mk = g.market[e.id];
      if (mk) r.fav.push(e.direction === "long" ? mk.changePct : -mk.changePct);
      m.set(sym, r);
    }));
    return [...m.values()]
      .sort((a, b) => b.long + b.short - (a.long + a.short))
      .slice(0, 4)
      .map((r) => ({ ...r, avg: r.fav.length ? r.fav.reduce((s, v) => s + v, 0) / r.fav.length : null }));
  }, [items]);

  if (!rows.length) return null;
  return (
    <div className="xbox pulse">
      <h2>Feed pulse</h2>
      <p className="xmuted pulse-note">Built from the calls on this page. Context, not advice.</p>
      {rows.map((r) => {
        const lean = r.long === r.short ? "split evenly" : r.long > r.short ? "leaning long" : "leaning short";
        return (
          <Link key={r.symbol} href={`/markets/${encodeURIComponent(r.symbol)}`} className="xrow pulse-row">
            <AssetLogo symbol={r.symbol} url={r.logo} />
            <span className="xgrow">
              <b>${r.symbol} · {lean}</b>
              <span className="xmuted">
                {r.long} long · {r.short} short
                {r.avg !== null && ` · ${fmtPct(r.avg, 2)} avg in callers' favour`}
              </span>
              <SplitBar long={r.long} short={r.short} />
            </span>
          </Link>
        );
      })}
    </div>
  );
}
