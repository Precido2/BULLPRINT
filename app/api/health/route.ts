// Setup diagnostics. Open /api/health after deploying to see exactly what is missing.
// Protected by CRON_SECRET: send "Authorization: Bearer <CRON_SECRET>".
import { NextResponse } from "next/server";
import { db } from "@/lib/supabase";

export const dynamic = "force-dynamic";

const ENV = [
  "SUPABASE_URL",
  "SUPABASE_SERVICE_ROLE_KEY",
  "CENTAUR_API_KEY",
  "TELEGRAM_BOT_TOKEN",
  "TELEGRAM_WEBHOOK_SECRET",
  "CRON_SECRET",
  "NEXT_PUBLIC_SITE_URL",
  "TELEGRAM_BOT_USERNAME",
] as const;

async function tableCheck(table: string) {
  try {
    const { count, error } = await db().from(table).select("*", { count: "exact", head: true });
    if (error) return { ok: false, error: error.message.slice(0, 160) };
    return { ok: true, rows: count ?? 0 };
  } catch (e) {
    return { ok: false, error: (e instanceof Error ? e.message : "failed").slice(0, 160) };
  }
}

async function supabaseProbe() {
  const url = process.env.SUPABASE_URL ?? "";
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
  let keyRole: string | null = null;
  try {
    keyRole = JSON.parse(Buffer.from(key.split(".")[1] ?? "", "base64url").toString()).role ?? null;
  } catch {
    keyRole = key.startsWith("sb_secret_") ? "sb_secret (service)" : key.startsWith("sb_publishable_") ? "sb_publishable (ANON - wrong key)" : "unrecognised format";
  }
  let host = "invalid URL";
  try {
    host = new URL(url).host;
  } catch {}
  const out: Record<string, unknown> = { host, urlLooksRight: /^https:\/\/[a-z0-9]+\.supabase\.co\/?$/.test(url), keyRole };
  try {
    const res = await fetch(`${url.replace(/\/$/, "")}/rest/v1/poll_state?select=id&limit=1`, {
      headers: { apikey: key, authorization: `Bearer ${key}` },
      cache: "no-store",
    });
    out.status = res.status;
    out.body = (await res.text()).slice(0, 200);
  } catch (e) {
    out.fetchError = e instanceof Error ? e.message.slice(0, 160) : "failed";
  }
  return out;
}

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  const env = Object.fromEntries(ENV.map((k) => [k, Boolean(process.env[k])]));
  const tables: Record<string, unknown> = {};
  for (const t of ["feed_groups", "traders", "follows", "telegram_links", "sent_alerts", "poll_state", "alert_rules"]) {
    tables[t] = await tableCheck(t);
  }

  let pollState: unknown = null;
  try {
    const { data } = await db().from("poll_state").select("last_run_at, last_success_at, last_error").eq("id", 1).maybeSingle();
    pollState = data ?? "no poll_state row (insert id=1, see migration 0001)";
  } catch {
    pollState = "unreadable";
  }

  let centaur: unknown = "CENTAUR_API_KEY missing";
  if (process.env.CENTAUR_API_KEY) {
    try {
      const res = await fetch("https://api.centaur.io/v2/feed?kinds=trade&limit=1", {
        headers: { "x-api-key": process.env.CENTAUR_API_KEY },
        cache: "no-store",
      });
      centaur = { ok: res.ok, status: res.status };
    } catch {
      centaur = { ok: false, error: "network" };
    }
  }

  let telegram: unknown = "TELEGRAM_BOT_TOKEN missing";
  if (process.env.TELEGRAM_BOT_TOKEN) {
    try {
      const res = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_BOT_TOKEN}/getWebhookInfo`, { cache: "no-store" });
      const j = (await res.json()) as { ok: boolean; description?: string; result?: Record<string, unknown> };
      telegram = j.ok
        ? {
            tokenValid: true,
            webhookUrl: j.result?.url || "NOT SET (run setWebhook)",
            pendingUpdates: j.result?.pending_update_count,
            lastError: j.result?.last_error_message ?? null,
          }
        : { tokenValid: false, error: j.description };
    } catch {
      telegram = { error: "network" };
    }
  }

  const supabase = await supabaseProbe();
  return NextResponse.json({ env, supabase, tables, pollState, centaur, telegram, host: process.env.VERCEL_ENV ?? "unknown" });
}
