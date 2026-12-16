import { api, preflight, RATE_LIMIT } from "@/lib/public-api";
export const dynamic = "force-dynamic";
export const OPTIONS = preflight;

export const GET = (req: Request) => api(req, async () => ({
  maxAge: 3600,
  data: {
    name: "BULLPRINT public API",
    docs: new URL("/developers", req.url).toString(),
    rateLimit: `${RATE_LIMIT} requests per minute per client`,
    endpoints: {
      feed: "/api/v1/feed",
      traders: "/api/v1/traders",
      trader: "/api/v1/traders/{id}",
      leaderboard: "/api/v1/leaderboard",
      markets: "/api/v1/markets",
      market: "/api/v1/markets/{symbol}",
      positioning: "/api/v1/positioning",
    },
  },
}));
