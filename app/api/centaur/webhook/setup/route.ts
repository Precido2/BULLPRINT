// One-time registration of the webhook with Centaur. Protected by CRON_SECRET. Needs a CENTAUR_API_KEY with the
// webhooks.manage scope. The signing secret is shown ONCE in the response: save it as CENTAUR_WEBHOOK_SECRET.
import { NextResponse } from "next/server";
import { createWebhook, CentaurError } from "@/lib/centaur";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  const site = (process.env.NEXT_PUBLIC_SITE_URL ?? "").replace(/\/$/, "");
  if (!site.startsWith("https://")) return NextResponse.json({ ok: false, error: "NEXT_PUBLIC_SITE_URL must be your https production URL" }, { status: 400 });
  try {
    const ep = await createWebhook(`${site}/api/centaur/webhook`, [
      "feed_item.created", "feed_item.updated", "feed_item.deleted", "trade_event.created",
      "positioning.smart_money.updated", "positioning.crowd_fade.updated", "positioning.early_opportunities.updated", "positioning.trending.updated",
    ]);
    return NextResponse.json({ ok: true, endpoint: ep, note: "Save endpoint.secret as CENTAUR_WEBHOOK_SECRET in Vercel. It is not shown again." });
  } catch (err) {
    const status = err instanceof CentaurError ? err.status : 500;
    return NextResponse.json({ ok: false, error: err instanceof Error ? err.message : "failed", hint: status === 403 ? "Your Centaur key needs the webhooks.manage scope and a partner account." : undefined }, { status: status >= 400 && status < 600 ? status : 500 });
  }
}
