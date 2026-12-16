import { getBook, getMarkets } from "@/lib/hyperliquid";
import { json } from "@/lib/route";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const coin = new URL(req.url).searchParams.get("coin") ?? "";
  try {
    const { data: m } = await getMarkets();
    if (!m.markets[coin]) return json({ ok: false, error: "unknown_coin" }, undefined, 404);
    const { data, fetchedAt, stale } = await getBook(coin);
    return json({ ok: true, book: data, fetchedAt, stale, source: "Hyperliquid l2Book" });
  } catch {
    return json({ ok: false, error: "book_unavailable" }, undefined, 503);
  }
}
