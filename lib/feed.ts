import { db } from "./supabase";
import { readFollowerKey } from "./identity";
import type { FeedGroup } from "./centaur";
import { marketContext, loadMarkets, type EventMarket } from "./market-data";

export type FeedItem = FeedGroup & { market: Record<number, EventMarket> };

export async function followedSet(key: string | null): Promise<Set<number>> {
  if (!key) return new Set();
  try {
    const { data } = await db().from("follows").select("trader_id").eq("follower_key", key);
    return new Set((data ?? []).map((r) => Number(r.trader_id)));
  } catch {
    return new Set();
  }
}

/** Latest stored feed groups, newest first, with Hyperliquid market context attached where available. */
export async function loadFeed(o: { limit?: number; after?: string; traderId?: number; assetId?: number } = {}): Promise<FeedItem[]> {
  let q = db().from("feed_groups").select("payload").order("written_at", { ascending: false }).limit(o.limit ?? 60);
  if (o.after) q = q.gt("written_at", o.after);
  if (o.traderId) q = q.eq("trader_id", o.traderId);
  if (o.assetId) q = q.contains("payload", { events: [{ assetId: o.assetId }] });
  const { data, error } = await q;
  if (error) throw new Error(`feed read: ${error.message}`);
  const groups = (data ?? []).map((r) => r.payload as FeedGroup);
  const markets = await loadMarkets();
  return groups.map((g) => ({ ...g, market: markets ? marketContext([g], markets.data) : {} }));
}

export { readFollowerKey };
