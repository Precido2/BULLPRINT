// Protected by CRON_SECRET. Called every minute by Supabase pg_cron + pg_net.
import { NextResponse } from "next/server";
import { runPoll } from "@/lib/poll";
import { CentaurError } from "@/lib/centaur";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get("authorization");
  if (!secret || auth !== `Bearer ${secret}`) {
    return NextResponse.json({ ok: false, error: "unauthorized" }, { status: 401 });
  }
  try {
    const result = await runPoll();
    return NextResponse.json({ ok: true, ...result });
  } catch (err) {
    if (err instanceof CentaurError) {
      const status = err.status === 429 ? 429 : 502;
      return NextResponse.json(
        { ok: false, error: "upstream_unavailable", retryAfter: err.retryAfter ?? null },
        { status, headers: err.retryAfter ? { "retry-after": String(err.retryAfter) } : undefined },
      );
    }
    console.error("poll failed", err);
    return NextResponse.json({ ok: false, error: "poll_failed" }, { status: 500 });
  }
}
