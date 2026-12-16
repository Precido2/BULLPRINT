import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { newWebKey, readFollowerKey, setFollowerKey } from "@/lib/identity";
import { recordEvents } from "@/lib/progress";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { traderId?: unknown; action?: unknown } | null;
  const traderId = Number(body?.traderId);
  const action = body?.action;
  if (!Number.isInteger(traderId) || traderId <= 0 || (action !== "follow" && action !== "unfollow")) {
    return NextResponse.json({ ok: false, error: "bad_request" }, { status: 400 });
  }

  const existing = readFollowerKey();
  const key = existing ?? newWebKey();
  const sb = db();

  if (action === "follow") {
    const { data: t } = await sb.from("traders").select("name, slug").eq("id", traderId).maybeSingle();
    const { error } = await sb.from("follows").upsert(
      { follower_key: key, trader_id: traderId, trader_name: t?.name ?? `Trader ${traderId}`, trader_handle: t?.slug ?? null },
      { onConflict: "follower_key,trader_id", ignoreDuplicates: true },
    );
    if (error) return NextResponse.json({ ok: false, error: "write_failed" }, { status: 500 });
  } else {
    await sb.from("follows").delete().eq("follower_key", key).eq("trader_id", traderId);
  }

  // Engagement XP is decoration: it must never make a follow fail.
  let extra: Record<string, unknown> = {};
  if (action === "follow") {
    try {
      extra = await recordEvents(key, [{ kind: "follow", ref: String(traderId) }]);
    } catch (err) {
      console.error("follow xp failed", err instanceof Error ? err.message : err);
    }
  }
  const res = NextResponse.json({ ok: true, following: action === "follow", ...extra });
  if (!existing) setFollowerKey(res, key);
  return res;
}
