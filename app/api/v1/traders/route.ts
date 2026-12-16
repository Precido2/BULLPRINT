import { db } from "@/lib/supabase";
import { cleanQuery } from "@/lib/text";
import { cachedTraderStats, callsByTrader, loadActivity, traderDirectory } from "@/lib/trader-intelligence";
import { api, intParam, preflight, publicWindow } from "@/lib/public-api";
export const dynamic = "force-dynamic";
export const OPTIONS = preflight;

export const GET = (req: Request) => api(req, async (sp) => {
  const limit = intParam(sp, "limit", 20, 1, 50);
  const q = cleanQuery(sp.get("q") ?? "");
  let ids: number[];
  const calls = new Map<number, number>();
  if (q.length >= 2) {
    const { data } = await db().from("traders").select("id").or(`name.ilike.%${q}%,slug.ilike.%${q}%`).limit(limit);
    ids = (data ?? []).map((r) => Number(r.id));
  } else {
    const by = callsByTrader(await loadActivity(7));
    const top = [...by.entries()].sort((a, b) => b[1].groups - a[1].groups).slice(0, limit);
    ids = top.map(([id]) => id);
    top.forEach(([id, v]) => calls.set(id, v.groups));
  }
  const [dir, stats] = await Promise.all([traderDirectory(ids), cachedTraderStats(ids)]);
  const rows = ids.flatMap((id) => {
    const t = dir.get(id);
    if (!t) return [];
    const s = stats?.data.get(id)?.summary.timeBasedPerformances["30D"];
    return [{ id, name: t.name, handle: t.slug, avatarUrl: t.avatar_url, calls7d: calls.get(id) ?? null, stats30d: s ? publicWindow(s) : null }];
  });
  return { data: rows, maxAge: 60, meta: { count: rows.length, order: q.length >= 2 ? "search" : "most active in the last 7 days" } };
});
