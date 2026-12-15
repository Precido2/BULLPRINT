// Registers the Telegram webhook using the server's own env vars.
// Idempotent and takes no input: it can only point Telegram at this site's /api/telegram
// with this deployment's secret token, so it is safe to leave public.
import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const token = process.env.TELEGRAM_BOT_TOKEN;
  const secret = process.env.TELEGRAM_WEBHOOK_SECRET;
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  if (!token || !secret || !site) {
    return NextResponse.json({ ok: false, error: "TELEGRAM_BOT_TOKEN, TELEGRAM_WEBHOOK_SECRET or NEXT_PUBLIC_SITE_URL missing" }, { status: 500 });
  }
  if (!/^https:\/\//.test(site)) {
    return NextResponse.json({ ok: false, error: "NEXT_PUBLIC_SITE_URL must be the public https URL", site }, { status: 500 });
  }
  const url = `${site}/api/telegram`;
  const res = await fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ url, secret_token: secret, allowed_updates: ["message", "callback_query"], drop_pending_updates: false }),
    cache: "no-store",
  });
  const j = (await res.json().catch(() => ({}))) as { ok?: boolean; description?: string };
  return NextResponse.json({ ok: Boolean(j.ok), webhook: url, telegram: j.description ?? null }, { status: j.ok ? 200 : 502 });
}
