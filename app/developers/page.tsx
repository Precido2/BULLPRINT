import type { Metadata } from "next";
import Link from "next/link";
import ApiTester from "@/components/ApiTester";
import RuleBuilder from "@/components/RuleBuilder";

export const metadata: Metadata = { title: "Developers · BULLPRINT", description: "Free public read-only API: trader calls, trader stats, leaderboard, markets and positioning as JSON." };

const BASE = process.env.NEXT_PUBLIC_SITE_URL ?? "https://bullprint-ashy.vercel.app";

type Param = [name: string, type: string, desc: string];
const ENDPOINTS: { id: string; path: string; title: string; blurb: string; params: Param[]; example: string }[] = [
  { id: "feed", path: "/api/v1/feed", title: "Feed", blurb: "Latest trader calls, newest first, with the market move since entry where a Hyperliquid price exists.",
    params: [["limit", "1 to 100", "Number of calls. Default 25."], ["direction", "long | short", "Keep only events in that direction."], ["type", "open | close | increase | decrease", "Keep only that kind of event."], ["trader", "id", "Only calls by this trader."], ["asset", "id", "Only calls on this asset."], ["after", "ISO date-time", "Only calls newer than this, for polling."]],
    example: "/api/v1/feed?limit=10&direction=long" },
  { id: "traders", path: "/api/v1/traders", title: "Traders", blurb: "Most active traders in the last 7 days, or search by name or handle. Each row carries 30-day stats.",
    params: [["q", "text", "Search name or handle (2+ characters)."], ["limit", "1 to 50", "Default 20."]], example: "/api/v1/traders?q=alpha" },
  { id: "trader", path: "/api/v1/traders/{id}", title: "Trader profile", blurb: "One trader with 1-day, 7-day and 30-day stats and their ten most recent calls.", params: [["id", "path", "Trader id from /traders."]], example: "/api/v1/traders/123" },
  { id: "leaderboard", path: "/api/v1/leaderboard", title: "Leaderboard", blurb: "Top traders by a metric. Every row includes how many positions were scored.",
    params: [["metric", "win_rate | median_return | avg_return", "Default win_rate."], ["window", "7D | 30D", "Default 30D."], ["minPositions", "1 to 50", "Minimum scored positions. Default 5."], ["limit", "1 to 25", "Default 25."]],
    example: "/api/v1/leaderboard?metric=avg_return&window=7D" },
  { id: "markets", path: "/api/v1/markets", title: "Markets", blurb: "Hyperliquid perpetual markets: price, 24h change, funding, open interest and volume.",
    params: [["sort", "volume | openInterest | change | funding", "Default volume."], ["q", "text", "Filter by symbol."], ["limit", "1 to 200", "Default 50."]], example: "/api/v1/markets?sort=change&limit=10" },
  { id: "market", path: "/api/v1/markets/{symbol}", title: "Market", blurb: "One market, plus how many tracked traders opened longs and shorts on it in the last 7 days.", params: [["symbol", "path", "For example BTC or ETH."]], example: "/api/v1/markets/BTC" },
  { id: "positioning", path: "/api/v1/positioning", title: "Positioning", blurb: "Which assets tracked traders opened long or short most in the last 7 days. It describes positioning and does not predict price.",
    params: [["limit", "1 to 100", "Default 25."]], example: "/api/v1/positioning?limit=10" },
];

const SAMPLE = `{
  "ok": true,
  "data": [
    {
      "id": "…",
      "postedAt": "2026-12-16T09:12:04.000Z",
      "platform": "X",
      "postUrl": "https://…",
      "text": "Opened ETH long at 3,412.",
      "trader": { "id": 123, "name": "Alpha Desk", "handle": "alphadesk" },
      "events": [{
        "type": "open", "direction": "long",
        "asset": { "id": 7, "symbol": "ETH", "name": "Ethereum" },
        "price": 3412,
        "market": { "coin": "ETH", "markPrice": 3431, "entryPrice": 3412, "moveSinceEntryPct": 0.56 }
      }]
    }
  ],
  "meta": { "version": "v1", "generatedAt": "…", "count": 1, "sources": ["Centaur …", "Hyperliquid …"] }
}`;

export default function DevelopersPage() {
  return (
    <div className="docs">
      <nav className="docs-nav glass" aria-label="Developer sections">
        <a href="#rules">Alert rules</a><a href="#start">Quick start</a><a href="#try">Try it</a><a href="#endpoints">Endpoints</a><a href="#format">Responses</a><a href="#limits">Limits</a><a href="#terms">Terms</a>
      </nav>
      <div className="docs-body">
        <h1>BULLPRINT API</h1>
        <p className="sub">A free, read-only JSON API for the same trader calls, stats, leaderboard and market data you see in the app. No key and no sign-up.</p>

        <section className="card" id="rules">
          <h2>Smart alert rules, no code</h2>
          <p>Pick what you care about, press the button, then press Start in Telegram. Send <code>/rules</code> to the bot to see or remove your rules.</p>
          <RuleBuilder bot={process.env.TELEGRAM_BOT_USERNAME} />
          <p className="small muted">A rule for a specific trader replaces your ordinary follow alerts for that trader. Alerts only; no trades are placed.</p>
        </section>

        <section className="card" id="start">
          <h2>Quick start</h2>
          <p>Base URL: <code>{BASE}/api/v1</code></p>
          <pre className="codeblock">{`curl "${BASE}/api/v1/feed?limit=5"`}</pre>
          <pre className="codeblock">{`const res = await fetch("${BASE}/api/v1/markets/BTC");
const { ok, data } = await res.json();
if (ok) console.log(data.markPrice, data.positioning7d);`}</pre>
          <p>Every endpoint is a <code>GET</code>, answers with CORS enabled, and can be called straight from a browser.</p>
        </section>

        <section className="card" id="try">
          <h2>Try it</h2>
          <p>Send a real request to this site and see the response.</p>
          <ApiTester />
        </section>

        <section className="card" id="endpoints">
          <h2>Endpoints</h2>
          {ENDPOINTS.map((e) => (
            <div key={e.id} className="endpoint" id={`ep-${e.id}`}>
              <h3><span className="pill lime">GET</span> <code>{e.path}</code></h3>
              <p>{e.blurb}</p>
              <div className="table-wrap"><table className="table"><thead><tr><th>Parameter</th><th>Values</th><th>Notes</th></tr></thead><tbody>
                {e.params.map(([n, t, d]) => <tr key={n}><td><code>{n}</code></td><td>{t}</td><td>{d}</td></tr>)}
              </tbody></table></div>
              <p className="small muted">Example: <code>{e.example}</code></p>
            </div>
          ))}
        </section>

        <section className="card" id="format">
          <h2>Responses</h2>
          <p>Success returns <code>ok: true</code>, the payload in <code>data</code>, and details such as the version, timestamps and data sources in <code>meta</code>. Failures return <code>ok: false</code> with an <code>error</code> code and message.</p>
          <pre className="codeblock">{SAMPLE}</pre>
          <div className="table-wrap"><table className="table"><thead><tr><th>Status</th><th>Code</th><th>Meaning</th></tr></thead><tbody>
            <tr><td>400</td><td><code>bad_parameter</code></td><td>A parameter is missing or out of range. The message says which.</td></tr>
            <tr><td>404</td><td><code>not_found</code></td><td>No trader or market with that id or symbol.</td></tr>
            <tr><td>429</td><td><code>rate_limited</code></td><td>Too many requests. Wait for the seconds in the <code>Retry-After</code> header.</td></tr>
            <tr><td>503</td><td><code>unavailable</code></td><td>A data source is down. BULLPRINT never fills the gap with made-up data, so retry shortly.</td></tr>
          </tbody></table></div>
          <p><code>moveSinceEntryPct</code> compares the live Hyperliquid mark price with the price recorded for the call. It is not the trader&apos;s profit or loss. Read win rates together with <code>scoredPositions</code>, because a high rate over a few trades proves little.</p>
        </section>

        <section className="card" id="limits">
          <h2>Limits and caching</h2>
          <ul>
            <li><b>60 requests per minute</b> per client. Every response carries <code>X-RateLimit-Limit</code>, <code>X-RateLimit-Remaining</code> and <code>X-RateLimit-Reset</code>.</li>
            <li>Responses are cached for 10 to 120 seconds, so polling faster than that returns the same data. For new calls, poll <code>/feed?after=</code> with the newest <code>postedAt</code> you have.</li>
            <li>Results are capped per request (see each endpoint). Need more? Page through the feed with <code>after</code>.</li>
          </ul>
        </section>

        <section className="card" id="terms">
          <h2>Terms</h2>
          <ul>
            <li>Free for personal and non-commercial projects. Please credit <b>BULLPRINT</b> and link back.</li>
            <li>Trader data comes from Centaur and market data from Hyperliquid. Their terms also apply to how you use it.</li>
            <li>Data is informational only and is not financial advice. See the <Link href="/about#risk">risk notice</Link>.</li>
            <li>No uptime guarantee. Fields may be added at any time. Breaking changes will ship under a new version path such as <code>/api/v2</code>.</li>
            <li>Questions or ideas? Message <a href="https://x.com/Precidoboss" target="_blank" rel="noopener noreferrer">@Precidoboss</a> or open an issue on <a href="https://github.com/Precido2/BULLPRINT" target="_blank" rel="noopener noreferrer">GitHub</a>.</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
