import { loadFeed } from "@/lib/feed";
import { cachedTraderStats, traderDirectory } from "@/lib/trader-intelligence";
import { api, ApiError, idParam, preflight, publicCall, publicWindow } from "@/lib/public-api";
export const dynamic = "force-dynamic";
export const OPTIONS = preflight;

export const GET = (req: Request, ctx: { params: { id: string } }) => api(req, async () => {
  const id = idParam(ctx.params.id);
  const [dir, stats, calls] = await Promise.all([traderDirectory([id]), cachedTraderStats([id]), loadFeed({ traderId: id, limit: 10 })]);
  const t = dir.get(id);
  if (!t) throw new ApiError(404, "not_found", "No trader with that id.");
  const p = stats?.data.get(id)?.summary.timeBasedPerformances;
  return {
    maxAge: 60,
    data: {
      id, name: t.name, handle: t.slug, avatarUrl: t.avatar_url,
      stats: p ? { "1D": publicWindow(p["1D"]), "7D": publicWindow(p["7D"]), "30D": publicWindow(p["30D"]) } : null,
      recentCalls: calls.map(publicCall),
    },
    meta: { statsFetchedAt: stats?.fetchedAt ?? null },
  };
});
