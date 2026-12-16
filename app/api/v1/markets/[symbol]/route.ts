import { getMarkets } from "@/lib/hyperliquid";
import { crowdFromActivity, loadActivity } from "@/lib/trader-intelligence";
import { api, ApiError, preflight } from "@/lib/public-api";
import { publicMarket } from "../shape";
export const dynamic = "force-dynamic";
export const OPTIONS = preflight;

export const GET = (req: Request, ctx: { params: { symbol: string } }) => api(req, async () => {
  const symbol = decodeURIComponent(ctx.params.symbol).trim().slice(0, 16);
  const { data, fetchedAt, stale } = await getMarkets();
  const m = data.markets[symbol] ?? Object.values(data.markets).find((x) => x.coin.toUpperCase() === symbol.toUpperCase());
  if (!m) throw new ApiError(404, "not_found", "No market with that symbol.");
  const crowd = crowdFromActivity(await loadActivity(7).catch(() => [])).find((c) => c.symbol.toUpperCase() === m.coin.toUpperCase());
  return {
    maxAge: 10,
    data: {
      ...publicMarket(m),
      positioning7d: crowd ? { longCalls: crowd.long, shortCalls: crowd.short, calls: crowd.calls, traders: crowd.traders } : null,
    },
    meta: { fetchedAt, stale },
  };
});
