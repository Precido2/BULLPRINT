import { loadFeed } from "@/lib/feed";
import { api, enumParam, idParam, intParam, preflight, publicCall, ApiError } from "@/lib/public-api";
export const dynamic = "force-dynamic";
export const OPTIONS = preflight;

export const GET = (req: Request) => api(req, async (sp) => {
  const limit = intParam(sp, "limit", 25, 1, 100);
  const direction = enumParam(sp, "direction", ["long", "short"] as const);
  const type = enumParam(sp, "type", ["open", "close", "increase", "decrease"] as const);
  const traderId = sp.get("trader") ? idParam(sp.get("trader")!, "trader") : undefined;
  const assetId = sp.get("asset") ? idParam(sp.get("asset")!, "asset") : undefined;
  const after = sp.get("after") ?? undefined;
  if (after && Number.isNaN(Date.parse(after))) throw new ApiError(400, "bad_parameter", "after must be an ISO date-time, for example 2026-12-16T09:00:00Z.");
  const filtered = !!(direction || type);
  const items = await loadFeed({ limit: filtered ? 200 : limit, after, traderId, assetId });
  const rows = items
    .map((g) => ({ ...g, events: g.events.filter((e) => (!direction || e.direction === direction) && (!type || e.type === type)) }))
    .filter((g) => g.events.length > 0)
    .slice(0, limit)
    .map(publicCall);
  return { data: rows, maxAge: 10, meta: { count: rows.length, newestPostedAt: rows[0]?.postedAt ?? null } };
});
