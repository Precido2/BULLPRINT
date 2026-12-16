import { db } from "@/lib/supabase";
import { readFollowerKey } from "@/lib/identity";
import { json, bad } from "@/lib/route";

export const dynamic = "force-dynamic";

/** Alert preferences live on the Telegram link, so they only apply once Telegram is linked. */
export async function POST(req: Request) {
  const body = (await req.json().catch(() => null)) as { muted?: unknown } | null;
  const key = readFollowerKey();
  if (typeof body?.muted !== "boolean") return bad();
  if (!key?.startsWith("tg:")) return bad("telegram_not_linked", 409);
  const { error } = await db().from("telegram_links").update({ muted: body.muted }).eq("chat_id", Number(key.slice(3)));
  if (error) return json({ ok: false, error: "write_failed" }, undefined, 500);
  return json({ ok: true, muted: body.muted });
}
