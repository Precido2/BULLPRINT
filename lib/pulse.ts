// "Following Pulse": how the traders you follow are positioned on each asset over the last 24h.
// Computed entirely from groups we already store. No extra Centaur calls.
import type { FeedGroup } from "./centaur";

export type PulseRow = { assetId: number; symbol: string; long: number; short: number; total: number };

export function computePulse(groups: FeedGroup[], traderFilter?: Set<number>): PulseRow[] {
  const map = new Map<number, PulseRow>();
  for (const g of groups) {
    for (const e of g.events) {
      if (e.type !== "open" || e.retrospective) continue;
      if (traderFilter && !traderFilter.has(e.traderId)) continue;
      const row = map.get(e.assetId) ?? { assetId: e.assetId, symbol: e.asset.symbol, long: 0, short: 0, total: 0 };
      if (e.direction === "long") row.long++;
      else row.short++;
      row.total++;
      map.set(e.assetId, row);
    }
  }
  return [...map.values()].sort((a, b) => b.total - a.total).slice(0, 6);
}

export function timeAgo(iso: string): string {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}
