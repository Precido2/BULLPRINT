import { crowdFromActivity, loadActivity } from "@/lib/trader-intelligence";
import { api, intParam, preflight } from "@/lib/public-api";
export const dynamic = "force-dynamic";
export const OPTIONS = preflight;

export const GET = (req: Request) => api(req, async (sp) => {
  const limit = intParam(sp, "limit", 25, 1, 100);
  const rows = crowdFromActivity(await loadActivity(7)).slice(0, limit);
  return {
    maxAge: 60,
    data: rows.map((c) => ({ symbol: c.symbol, name: c.name, longCalls: c.long, shortCalls: c.short, calls: c.calls, traders: c.traders })),
    meta: { windowDays: 7, note: "Counts new positions opened by tracked traders. It describes positioning and does not predict price." },
  };
});
