# BULLPRINT

**Follow Centaur traders. Get a Telegram alert the moment they open a position.**

BULLPRINT is a social trading product built on the [Centaur API](https://docs.centaur.io). It has two surfaces on one backend:

- A **Telegram bot** that sends an alert when a followed trader opens a position. The alert includes entry price, the trader's 30-day win rate, a source excerpt and a link to the original post.
- A **web dashboard** with a live feed of trade calls, a trader leaderboard, trader track records and open positions, and a Following Pulse that shows how the traders you follow are positioned on each asset.

Following on the web and in Telegram is the same state.

## Architecture

```mermaid
flowchart LR
  C[Centaur API<br/>GET /v2/feed?since=] -->|groups, whole-group upsert| P[Poller<br/>/api/cron/poll]
  P -->|upsert| F[(feed_groups)]
  P -->|upsert| T[(traders)]
  P -->|claim first, then send| S[(sent_alerts<br/>PK chat_id, event_id)]
  S --> TG[Telegram alert]
  PG[pg_cron + pg_net<br/>every minute] -->|Bearer CRON_SECRET| P
  U[Telegram user] -->|commands| W[/api/telegram<br/>secret-token checked/]
  W -->|follows| FO[(follows)]
  D[Dashboard<br/>Next.js server components] -->|read| F
  D -->|read| FO
  D -->|stats, open positions| C
```

Full data flow and rationale: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md).

## Centaur endpoints used and why

| Endpoint | Used for |
| --- | --- |
| `GET /v2/feed` with `kinds=trade` and `since` | The core pipeline. Returns ready-to-render source-message groups (source post, trader, assets, events) and supports change polling. Each group is upserted by `id`. |
| `GET /v2/traders/stats` | Win rate and average return in alerts, leaderboard and trader profile. One request covers up to 200 traders. |
| `GET /v2/positions/open` | `/positions` in the bot and the open-positions table on trader profiles. Includes best-effort live return. |

Notes on the feed contract, taken from the docs:

- `since` polls for changes. Pass the latest `meta.nextCursor` back as `since`, loop while `hasMore`, and store the newest token.
- A group is the unit of change. Replace the stored group whole.
- Events marked `assumed` or `retrospective` are labelled in the UI and in alerts, and retrospective opens never trigger an alert.
- `source.text` is Telegram HTML or escaped X text. It is stripped to plain text and rendered as text, never as HTML.

## Setup (about 10 minutes)

1. **Get a Centaur API key.** Sign up at app.centaur.io, verify your email, and create a key in API key settings. Keep it server-side.
2. **Create the Telegram bot.** Message @BotFather, run `/newbot`, and save the token. Note the bot username.
3. **Create the Supabase project.** Apply the SQL files in `supabase/migrations/` in order. Copy the project URL and the service role key.
4. **Create the Vercel project.** Import this repo, then set the environment variables below.
5. **Register the Telegram webhook.** Once deployed, run:
   ```bash
   curl -X POST "https://api.telegram.org/bot$TELEGRAM_BOT_TOKEN/setWebhook" \
     -H "content-type: application/json" \
     -d "{\"url\":\"$NEXT_PUBLIC_SITE_URL/api/telegram\",\"secret_token\":\"$TELEGRAM_WEBHOOK_SECRET\",\"allowed_updates\":[\"message\",\"callback_query\"]}"
   ```
6. **Schedule the poller.** In Supabase SQL editor, enable `pg_cron` and `pg_net`, then schedule a call every minute:
   ```sql
   select cron.schedule('bullprint-poll', '* * * * *', $$
     select net.http_get(
       url := 'https://YOUR-DEPLOYMENT.vercel.app/api/cron/poll',
       headers := jsonb_build_object('authorization', 'Bearer YOUR_CRON_SECRET')
     );
   $$);
   ```

## Environment variables

| Name | Where | Required | Purpose |
| --- | --- | --- | --- |
| `CENTAUR_API_KEY` | Vercel, server only | yes | Centaur REST access. Never prefix with `NEXT_PUBLIC_`. |
| `TELEGRAM_BOT_TOKEN` | Vercel, server only | yes | Bot API token from @BotFather. |
| `TELEGRAM_WEBHOOK_SECRET` | Vercel, server only | yes | Verified against Telegram's `X-Telegram-Bot-Api-Secret-Token`. |
| `CRON_SECRET` | Vercel + Supabase cron, server only | yes | Bearer token that protects `/api/cron/poll`. |
| `SUPABASE_URL` | Vercel | yes | Project URL. |
| `SUPABASE_SERVICE_ROLE_KEY` | Vercel, server only | yes | Server-side database access. RLS blocks everything else. |
| `NEXT_PUBLIC_SITE_URL` | Vercel | yes | Base URL for links in alerts and the dashboard. |
| `TELEGRAM_BOT_USERNAME` | Vercel | yes | Builds the `t.me/<bot>?start=` deep link. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Vercel (optional) | no | Not used by the server code; kept for future client features. |

See [`.env.example`](.env.example) for the list with empty values.

## Local development

```bash
npm install
cp .env.example .env.local   # fill in values
npm run dev                  # http://localhost:3000
npm run typecheck && npm run build
```

Trigger a poll locally:

```bash
curl -H "authorization: Bearer $CRON_SECRET" http://localhost:3000/api/cron/poll
```

## Bot command reference

| Command | What it does |
| --- | --- |
| `/start` | Welcome and how it works. `/start w_<hex>` moves web follows into this chat. |
| `/traders` | Top traders by calls in the last 7 days, with 30-day win rate and inline Follow buttons. |
| `/follow <name or handle>` | Follow a trader. Alerts start with their next open. |
| `/unfollow <name or handle>` | Stop alerts for a trader. |
| `/following` | List who you follow. |
| `/positions` | Open positions of the traders you follow, with live return. |
| `/link` | One-time 6-character code. Enter it at `/following` to connect the browser. Expires in 10 minutes. |
| `/mute` / `/unmute` | Pause or resume alerts. |
| `/help` | Command list. |

## Design decisions and limits

- **Polling first, webhooks later.** Feed polling with `since` works with any key. Centaur webhooks need `webhooks.manage`, which requires an active partner account. A signed webhook receiver can be added as a faster path. Both would write through the same `sent_alerts` dedupe.
- **Dedupe in the database.** `sent_alerts` has primary key `(chat_id, event_id)`. A send only happens after the insert wins, so overlapping runs and replays cannot double-alert.
- **Bootstrap is silent.** The first poll loads history without alerting, so new followers aren't spammed.
- **Six-hour alert window.** Opens older than six hours are stored but not alerted, which avoids late or backfilled noise.
- **7-day window.** The feed holds seven days. Groups are stored locally, so the dashboard shows the stored history, not just the live window.
- **Quotas.** Each cycle makes one feed request per page, plus one replay, plus at most one stats request for alerting traders. On 429 the poller stops and reports `retryAfter`. It never crashes the job.
- **No fake data.** If Centaur is unavailable the UI shows an error state. The product has no demo-data fallback.
- **Identity without accounts.** A cookie holds a follower key. Linking a Telegram chat moves follows onto it. There are no passwords.

## Verification status

Items marked ✅ were verified against the live deployment. Items marked ⏳ need the secrets listed under *Setup*.

- ✅ Schema applied, RLS enabled on all tables.
- ✅ `npm run typecheck` and `npm run build` pass.
- ⏳ Live feed polling with a real `CENTAUR_API_KEY`, including confirming how the bootstrap `nextCursor` behaves.
- ⏳ Telegram webhook registration and command responses with a real bot token.
- ⏳ Scheduled poller firing every minute via `pg_cron` + `pg_net`.

## License

MIT. See [LICENSE](LICENSE).

---

# BULLPRINT 2.0

BULLPRINT 2.0 turns the Telegram-alert + feed app into a social trading intelligence terminal: a dashboard hub, live feed with market context, rich trader profiles, asset intelligence pages, a leaderboard, and an engagement layer (XP, achievements, daily missions). Everything from 1.0 (Telegram bot, follows, identity linking, alert dedupe, ingest cron) is unchanged.

## Pages

| Route | What it shows |
| - | - |
| `/` | Dashboard: market overview, 8 intelligence cards, market pulse, positioning shifts, latest calls, missions |
| `/feed` | Live feed: filters (all / following / long / short / opens / closes / asset), search, sort, 30s auto-refresh with slide-in |
| `/traders`, `/traders/[id]` | Trader directory; profile with 1D/7D/30D stats, coverage indicator, performance timeline, asset preferences, open positions, history, source posts |
| `/leaderboard` | Median / win rate / avg return (7D, 30D), most active, most followed, best by asset. Every row shows scored/sampled counts |
| `/markets`, `/markets/[symbol]` | Asset list and per-asset page: Hyperliquid price/funding/OI/volume/chart/order book + Centaur open positioning and holders |
| `/following` | Followed traders, watchlist, Telegram linking |
| `/achievements` | Level, daily missions, achievements, educational challenges |
| `/settings` | Telegram alert pause, data-source status |

## Architecture

```
lib/
  centaur.ts            Centaur REST client (v2). Handles 429 + cooldown.
  hyperliquid.ts        Hyperliquid public Info API (allMids, metaAndAssetCtxs, candleSnapshot, l2Book)
  market-data.ts        Joins Centaur assets to Hyperliquid perps (exact crypto symbol match only)
  trader-intelligence.ts  Dashboard / leaderboard / profile aggregation (server-side)
  data-cache.ts         In-memory + Supabase (`api_cache`) cache, request dedupe, stale-on-error, provider cooldowns
  feed.ts, progress.ts, game-defs.ts, challenges.ts   feed loading and the engagement engine
components/             UI (framer-motion, dependency-free SVG charts)
supabase/migrations/0003_bullprint2.sql   assets, api_cache, user_events, xp_ledger, watchlist
```

All upstream calls are server-side. Browsers only call BULLPRINT routes, except the live-price WebSocket, which connects directly to Hyperliquid's public `wss://api.hyperliquid.xyz/ws` (no credentials) and falls back to `/api/market/prices` polling.

### Centaur endpoints (docs.centaur.io, OpenAPI v2)

Auth for all: `x-api-key` header (server-only `CENTAUR_API_KEY`). Default allowance is 1000 requests/hour/key, `429 RATE_LIMITED` with `Retry-After`. BULLPRINT caches every read in Supabase for 2-10 minutes so page views never multiply requests, and enters a cooldown on 429.

| Endpoint | Returns | Used | Unlocks |
| - | - | - | - |
| `GET /v2/feed` | Source-message groups with events | 1.0 | Live feed, alerts (cron poll only) |
| `GET /v2/traders/stats` (200 IDs) | 1D/7D/30D win rate, avg/median return, coverage | 1.0, now bulk | Dashboard average, trader tables, profile |
| `GET /v2/positions/open` (`traderIds`/`assetIds`, 200/page) | Open positions with live return | 1.0, now by asset | Asset positioning, holders |
| `GET /v2/positions` (`traderIds`, 200/page, cursor) | Open+closed history with 1D/7D/30D returns | new | Performance timeline, history, asset preferences |
| `GET /v2/traders/rankings` (max 50, no paging) | Server-side rank by event/position count, win rate, avg/median return | new | Leaderboard |
| `GET /v2/signals/trending` (max 50) | Net open positioning now vs 1/7/30 days ago | new | Positioning shifts |
| `GET /v2/assets/stats` (200 IDs) | Long/short counts for positions opened in a window (open **and** closed) | new | 30-day call split on asset pages |
| `GET /v2/assets`, `GET /v2/traders` | Asset / trader directory (needs `directory.read`) | new, fallback | Names for IDs not yet in the feed |

Not used (documented for future work): `/v2/events`, `/v2/messages`, summaries, `/v2/activity-summaries`, other Position Intelligence views (`crowd-fade`, `smart-money`, `specialist-ideas`, `early-opportunities`, `leaders-book`), theses, webhooks (would replace polling), `/v2/assets/positioning` (marked "pending release" in the docs). A key without a scope gets `403`; BULLPRINT treats that as "unavailable" and degrades.

### Hyperliquid (`POST https://api.hyperliquid.xyz/info`, no auth)

`allMids` (live ticker fallback), `metaAndAssetCtxs` (mark/oracle price, funding, open interest, 24h volume, previous-day price), `candleSnapshot` (charts), `l2Book` (depth), plus the `allMids` WebSocket subscription. Wallet endpoints (`clearinghouseState`, `userFills`, `openOrders`) are deliberately **not** used: there is no verified wallet mapping for Centaur traders, and Hyperliquid data never verifies a Centaur position. Calls are cached 5-300 s, deduplicated, and a 429 triggers a cooldown. Only coins Hyperliquid itself lists can be requested through BULLPRINT's proxy routes.

### Honest-data rules enforced in code

- "Market move since entry" compares Hyperliquid's mark price with the price Centaur recorded; it is labelled as a price comparison, not trader PnL.
- Assets map to a Hyperliquid perp only for crypto assets with an exact symbol match (scaled contracts like `kPEPE` are skipped).
- `/assets/stats` counts include closed positions, so it is labelled "opened in the last 30 days", never "currently open". Current positioning uses `/positions/open`.
- Every card shows its source and last-updated time; stale cache is flagged "cached".
- No fabricated values: a missing upstream shows `n/a` or an unavailable state.

## Gamification

XP rewards engagement only (follows, exploring traders/assets/calls, watchlist, charts, challenges), never trades or returns. Levels: Rookie 0, Scout 100, Analyst 300, Strategist 700, Market Veteran 1500, Alpha Hunter 3000. Progress lives in `user_events` (activity log) and `xp_ledger` (primary key `(follower_key, reason)` makes every award idempotent). It is keyed on the same cookie as follows and moves to the Telegram key when the chat is linked. Daily missions reset at 00:00 UTC; there are no streaks. "Most crowded" is verified server-side.

## Environment variables

No new variables. Existing ones are unchanged (`CENTAUR_API_KEY`, `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, `TELEGRAM_*`, `NEXT_PUBLIC_SITE_URL`). Apply `supabase/migrations/0003_bullprint2.sql` once.

## Telegram

Alert logic and dedupe (`sent_alerts` primary key) are untouched. Alerts now add a Hyperliquid market-price line (when available; an outage never delays an alert) and a link to the asset page. Market lookup and asset-directory writes are isolated in try/catch so they cannot break ingestion.

## Centaur coverage

Beyond the feed, stats, rankings, open positions and trending, BULLPRINT now reads Smart Money vs Crowd, Crowd Fade, Early Opportunities and Theses (page: `/signals`), and can receive Centaur's signed webhooks at `/api/centaur/webhook` for near-real-time alerts. To enable webhooks, use a Centaur key with the `webhooks.manage` scope, call `POST /api/centaur/webhook/setup` with `Authorization: Bearer $CRON_SECRET`, and store the returned secret as `CENTAUR_WEBHOOK_SECRET`. The per-minute cron remains as the safety net.
