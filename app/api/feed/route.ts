import { loadFeed, followedSet, readFollowerKey } from "@/lib/feed";
import { json } from "@/lib/route";

export const dynamic = "force-dynamic";

/** Polled by the live feed. `after` is the newest written_at the client already has. */
export async function GET(req: Request) {
  const sp = new URL(req.url).searchParams;
  const after = sp.get("after") ?? undefined;
  if (after && Number.isNaN(Date.parse(after))) return json({ ok: false, error: "bad_after" }, undefined, 400);
  try {
    const [items, following] = await Promise.all([loadFeed({ limit: 60, after }), followedSet(readFollowerKey())]);
    return json({ ok: true, items, following: [...following], serverTime: new Date().toISOString() });
  } catch (err) {
    console.error("feed api failed", err instanceof Error ? err.message : err);
    return json({ ok: false, error: "feed_unavailable" }, undefined, 503);
  }
}
