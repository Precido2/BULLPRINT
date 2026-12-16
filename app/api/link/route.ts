// Claims a /link code from Telegram. Codes are single-use and expire after 10 minutes.
// On success the browser adopts the chat's follower key, and any anonymous web follows move over.
import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { readFollowerKey, setFollowerKey } from "@/lib/identity";
import { migrateProgress } from "@/lib/progress";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { code?: unknown } | null;
  const code = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
  if (!/^[A-F0-9]{6}$/.test(code)) return NextResponse.json({ ok: false, error: "invalid_code" }, { status: 400 });

  const sb = db();
  const { data: link } = await sb
    .from("telegram_links")
    .select("chat_id")
    .eq("link_code", code)
    .gt("link_code_expires_at", new Date().toISOString())
    .maybeSingle();
  if (!link) return NextResponse.json({ ok: false, error: "invalid_or_expired" }, { status: 404 });

  const chatKey = `tg:${link.chat_id}`;
  await sb.from("telegram_links").update({ link_code: null, link_code_expires_at: null }).eq("chat_id", link.chat_id);

  const webKey = readFollowerKey();
  if (webKey && webKey.startsWith("web:") && webKey !== chatKey) {
    const { data: webFollows } = await sb.from("follows").select("trader_id, trader_name, trader_handle").eq("follower_key", webKey);
    for (const f of webFollows ?? []) {
      await sb.from("follows").upsert(
        { follower_key: chatKey, trader_id: f.trader_id, trader_name: f.trader_name, trader_handle: f.trader_handle },
        { onConflict: "follower_key,trader_id", ignoreDuplicates: true },
      );
    }
    await sb.from("follows").delete().eq("follower_key", webKey);
    try {
      await migrateProgress(webKey, chatKey);
    } catch (err) {
      console.error("progress migration failed", err instanceof Error ? err.message : err);
    }
  }

  const res = NextResponse.json({ ok: true });
  setFollowerKey(res, chatKey);
  return res;
}
