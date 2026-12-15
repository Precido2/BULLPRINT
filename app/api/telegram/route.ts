// Telegram webhook. Rejects anything without the secret token Telegram echoes back.
import { NextResponse } from "next/server";
import { handleCallback, handleMessage } from "@/lib/bot";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const expected = process.env.TELEGRAM_WEBHOOK_SECRET;
  if (!expected || req.headers.get("x-telegram-bot-api-secret-token") !== expected) {
    return new NextResponse("forbidden", { status: 403 });
  }
  const update = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  try {
    if (update?.message) await handleMessage(update.message as Parameters<typeof handleMessage>[0]);
    if (update?.callback_query) await handleCallback(update.callback_query as Parameters<typeof handleCallback>[0]);
  } catch (err) {
    // Always 200 so Telegram doesn't retry a poisoned update forever.
    console.error("bot handler error", err);
  }
  return NextResponse.json({ ok: true });
}
