import { db } from "@/lib/supabase";
import { getMarkets } from "@/lib/hyperliquid";
import { coolingDown } from "@/lib/data-cache";
import { json } from "@/lib/route";

export const dynamic = "force-dynamic";

/** Public, secret-free data-source status for the Settings page. */
export async function GET() {
  const out: Record<string, unknown> = { ok: true };
  try {
    const { data } = await db().from("poll_state").select("last_success_at, last_error").eq("id", 1).single();
    out.centaurIngest = { lastSuccessAt: data?.last_success_at ?? null, error: data?.last_error ? "last poll reported an error" : null, rateLimitedForSec: coolingDown("centaur") };
  } catch {
    out.centaurIngest = { lastSuccessAt: null, error: "unavailable", rateLimitedForSec: 0 };
  }
  try {
    const { fetchedAt, stale, data } = await getMarkets();
    out.hyperliquid = { ok: true, fetchedAt, stale, markets: Object.keys(data.markets).length };
  } catch {
    out.hyperliquid = { ok: false, fetchedAt: null, stale: true, markets: 0 };
  }
  return json(out);
}
