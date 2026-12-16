// Centaur webhook receiver. Feed and trade events trigger an immediate poll (the poller is idempotent and
// deduplicates alerts in the database), positioning events drop the cached signal views. The minute cron
// stays as the safety net, so a missed delivery only delays data and never loses it.
import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";
import { runPoll } from "@/lib/poll";
import { verifyCentaurSignature, webhookSecrets } from "@/lib/centaur-webhook";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

let polling: Promise<unknown> | null = null;

export async function POST(req: Request) {
  const raw = await req.text();
  const secrets = webhookSecrets();
  if (!secrets.length) return NextResponse.json({ ok: false, error: "webhook_not_configured" }, { status: 503 });
  if (!verifyCentaurSignature(req.headers.get("centaur-signature"), raw, secrets)) {
    return NextResponse.json({ ok: false, error: "bad_signature" }, { status: 401 });
  }

  let type = "";
  try {
    type = String((JSON.parse(raw) as { type?: string }).type ?? "");
  } catch {
    return NextResponse.json({ ok: false, error: "bad_json" }, { status: 400 });
  }

  if (type.startsWith("positioning.")) {
    try {
      await db().from("api_cache").delete().like("key", "c:sig:%");
    } catch (err) {
      console.error("signal cache clear failed", err instanceof Error ? err.message : err);
    }
  } else if (type.startsWith("feed_item.") || type.startsWith("trade_event.")) {
    // Coalesce bursts into one poll, and answer inside Centaur's 10 second limit even if the poll is slow.
    polling ??= runPoll().catch((err) => console.error("webhook poll failed", err instanceof Error ? err.message : err)).finally(() => { polling = null; });
    await Promise.race([polling, new Promise((r) => setTimeout(r, 8000))]);
  }
  return NextResponse.json({ ok: true, type });
}
