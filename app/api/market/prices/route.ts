import { getAllMids } from "@/lib/hyperliquid";
import { json } from "@/lib/route";

export const dynamic = "force-dynamic";

/** Polling fallback for the live price provider (used when the Hyperliquid WebSocket cannot connect). */
export async function GET() {
  try {
    const { data, fetchedAt, stale } = await getAllMids();
    return json({ ok: true, mids: data, fetchedAt, stale, source: "Hyperliquid allMids" });
  } catch {
    return json({ ok: false, error: "prices_unavailable" }, undefined, 503);
  }
}
