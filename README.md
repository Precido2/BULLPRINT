<p align="center">
  <img src="docs/assets/banner.svg" alt="BULLPRINT: follow public traders, read their calls against live prices, get a Telegram alert when they open a position" width="100%">
</p>

<p align="center">
  <img alt="Next.js 14" src="https://img.shields.io/badge/Next.js-14-0a1834?logo=nextdotjs&logoColor=white">
  <img alt="TypeScript" src="https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white">
  <img alt="Telegram bot" src="https://img.shields.io/badge/Telegram-alerts-26a5e4?logo=telegram&logoColor=white">
  <img alt="Data" src="https://img.shields.io/badge/data-Centaur%20%2B%20Hyperliquid-c6ff3d?labelColor=0a1834">
  <img alt="License MIT" src="https://img.shields.io/badge/license-MIT-f0b429?labelColor=0a1834">
</p>

**BULLPRINT is social trading intelligence.** It collects the calls public traders post, sets each one against live market prices, ranks traders by their record, and messages you on Telegram the moment someone you follow opens a position.

> Informational only. Nothing in BULLPRINT is financial advice. Trading digital assets, especially with leverage, can lose you all of your money.

## What you get

| | |
| --- | --- |
| **Live feed** | A timeline of trade calls with long, short, opens and closures filters, search, and an in-app explainer that walks through any call step by step. |
| **Telegram alerts** | A message within about a minute of a followed trader opening a position, with entry price, 30-day win rate, the source excerpt and a link to the original post. |
| **Trader profiles** | 1-day, 7-day and 30-day stats, a performance timeline, favourite assets, open positions and history. Every statistic shows how many positions were scored. |
| **Leaderboard** | Rank traders by median return, win rate, average return, activity and followers, or find the best on a single asset. |
| **Markets** | Per-asset pages with live price, funding, open interest, volume, charts and order book, next to who is long and short. |
| **Signals** | Smart money against the crowd, crowd fade, early opportunities and top theses. They describe positioning and never predict price. |
| **XP and achievements** | Levels, daily missions and short challenges that teach you to read trading data responsibly. |

## See it

<p align="center">
  <img src="docs/assets/live-feed.svg" alt="Illustration of the BULLPRINT live feed with glass filter chips" width="78%">
</p>
<p align="center"><sub>The live feed. Illustration with sample names, not real traders.</sub></p>

<p align="center">
  <img src="docs/assets/telegram-alert.svg" alt="Illustration of a BULLPRINT Telegram alert" width="46%">
</p>
<p align="center"><sub>A Telegram alert. Sample values.</sub></p>

## How it works

<p align="center">
  <img src="docs/assets/how-it-works.svg" alt="Centaur and Hyperliquid feed the BULLPRINT engine, which powers the Telegram bot and the web dashboard" width="100%">
</p>

1. **Collect.** Trader calls, statistics and open positions come from the [Centaur API](https://docs.centaur.io). Prices, funding and volume come from Hyperliquid's public market data.
2. **Store.** BULLPRINT keeps a rolling history, so the dashboard shows more than the live window.
3. **Alert.** When a followed trader opens a position, each follower gets one alert. Retrospective opens never alert, and a send never repeats.
4. **Show.** The web app and the bot read the same follows, so changing one changes the other.

Want the technical walkthrough? See [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Pages

| Route | What it shows |
| --- | --- |
| `/` | Dashboard with market overview, intelligence cards, positioning shifts and latest calls |
| `/feed` | Live feed with filters, search and auto-refresh |
| `/traders`, `/traders/[id]` | Trader directory and full profiles |
| `/leaderboard` | Rankings by return, win rate, activity and followers |
| `/markets`, `/markets/[symbol]` | Asset list and per-asset market and positioning view |
| `/signals` | Smart money, crowd fade, early opportunities and theses |
| `/following` | Your traders, watchlist and Telegram linking |
| `/achievements` | Level, missions, achievements and challenges |
| `/settings` | Alert pause and data-source status |
| `/docs`, `/developers`, `/about` | How to use BULLPRINT, the public API reference, data sources, privacy and risk notice |

## Telegram bot

| Command | What it does |
| --- | --- |
| `/start` | Welcome and how it works |
| `/traders` | Most active traders this week with 30-day win rate and Follow buttons |
| `/follow <name or handle>` | Follow a trader. Alerts start with their next open |
| `/unfollow <name or handle>` | Stop alerts for a trader |
| `/following` | List who you follow |
| `/positions` | Open positions of the traders you follow, with live return |
| `/link` | One-time code that connects your browser. Expires in 10 minutes |
| `/mute`, `/unmute` | Pause or resume alerts |
| `/help` | Command list |

## Public API

BULLPRINT exposes a free, read-only JSON API. No key, no sign-up, CORS enabled.

```bash
curl "https://bullprint-ashy.vercel.app/api/v1/feed?limit=5&direction=long"
```

| Endpoint | Returns |
| --- | --- |
| `GET /api/v1/feed` | Latest trader calls with market move since entry. Filter by `direction`, `type`, `trader`, `asset`, `after`. |
| `GET /api/v1/traders` | Most active traders this week, or search with `q`. Includes 30-day stats. |
| `GET /api/v1/traders/{id}` | One trader with 1D, 7D and 30D stats and recent calls. |
| `GET /api/v1/leaderboard` | Rankings by `win_rate`, `median_return` or `avg_return` over 7D or 30D. |
| `GET /api/v1/markets` | Hyperliquid perpetuals: price, 24h change, funding, open interest, volume. |
| `GET /api/v1/markets/{symbol}` | One market plus 7-day trader positioning. |
| `GET /api/v1/positioning` | Assets tracked traders opened long or short most this week. |

Limit: 60 requests per minute per client, with `X-RateLimit-*` headers. Full reference and a live request tester are at [`/developers`](https://bullprint-ashy.vercel.app/developers).

## Levels

<p align="center">
  <img src="docs/assets/levels.svg" alt="Six levels from Rookie at 0 XP to Alpha Hunter at 3,000 XP" width="100%">
</p>

XP is earned by following traders, exploring assets and calls, using the watchlist, reading charts and finishing challenges. It is never earned by trading, and it never depends on returns. Daily missions reset at 00:00 UTC and there are no streaks.

## Honest by design

- **Market move since entry** is a price comparison between the live mark price and the price recorded for the call. It is not the trader's profit or loss.
- **Hyperliquid data never verifies a trader's position.** The two are separate datasets with no verified wallet mapping.
- **Every statistic shows its sample size.** A 100% win rate over three trades is labelled as what it is.
- **Every card names its source and last update.** Cached data is marked as cached.
- **No fabricated numbers.** If a source is unavailable you see `n/a` or an unavailable state, never demo data.
- **Calls are plain text.** Source posts are stripped and rendered as text, never as HTML.

## Privacy

There are no passwords or sign-ups. A cookie holds a random follower key for up to a year. Against that key BULLPRINT keeps the traders you follow, your watchlist and your XP activity. If you link Telegram, your chat ID is stored so alerts can reach you. Details are on the [About page](app/about/page.tsx).

## Built with

Next.js 14 (App Router), React 18, TypeScript, Framer Motion, dependency-free SVG charts, the Telegram Bot API, the Centaur API and Hyperliquid public market data.

## Run it locally

```bash
npm install
cp .env.example .env.local   # add your own keys
npm run dev                  # http://localhost:3000
npm run typecheck && npm run build
```

Live data and alerts need your own Centaur API key and Telegram bot. All upstream calls run server-side, and no key ever reaches the browser.

## Contributing

Issues and pull requests are welcome. Please run `npm run typecheck` and `npm run build` before opening a PR.

## License

MIT. See [LICENSE](LICENSE).
