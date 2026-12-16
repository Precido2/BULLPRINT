import { db } from "@/lib/supabase";
import { readFollowerKey } from "@/lib/identity";
import { ensureKey, json, bad } from "@/lib/route";
import { recordEvents } from "@/lib/progress";

export const dynamic = "force-dynamic";

export async function GET() {
  const key = readFollowerKey();
  if (!key) return json({ ok: true, items: [] });
  const { data } = await db().from("watchlist").select("asset_id, symbol").eq("follower_key", key).order("created_at");
  return json({ ok: true, items: (data ?? []).map((r) => ({ assetId: Number(r.asset_id), symbol: r.symbol })) });
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { assetId?: unknown; action?: unknown } | null;
  const assetId = Number(body?.assetId);
  if (!Number.isInteger(assetId) || assetId <= 0 || (body?.action !== "add" && body?.action !== "remove")) return bad();
  const ctx = ensureKey();
  const sb = db();
  if (body.action === "remove") {
    await sb.from("watchlist").delete().eq("follower_key", ctx.key).eq("asset_id", assetId);
    return json({ ok: true, watching: false }, ctx);
  }
  const { data: a } = await sb.from("assets").select("symbol").eq("id", assetId).maybeSingle();
  if (!a) return bad("unknown_asset", 404);
  const { error } = await sb.from("watchlist").upsert({ follower_key: ctx.key, asset_id: assetId, symbol: a.symbol }, { onConflict: "follower_key,asset_id", ignoreDuplicates: true });
  if (error) return json({ ok: false, error: "write_failed" }, undefined, 500);
  const result = await recordEvents(ctx.key, [{ kind: "watchlist", ref: String(a.symbol).slice(0, 32) }]);
  return json({ ok: true, watching: true, ...result }, ctx);
}
