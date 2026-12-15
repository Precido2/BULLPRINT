# Architecture

BULLPRINT has one data pipeline and two surfaces that read the same state.

```mermaid
flowchart LR
  C[Centaur API<br/>GET /v2/feed?since=] -->|groups, whole-group upsert| P[Poller<br/>/api/cron/poll]
  P -->|upsert| F[(feed_groups)]
  P -->|upsert| T[(traders)]
  P -->|claim first, then send| S[(sent_alerts<br/>PK chat_id, event_id)]
  S --> TG[Telegram alert]
  PG[pg_cron + pg_net<br/>every minute] -->|Bearer CRON_SECRET| P
  U[Telegram user] -->|commands| W[/api/telegram<br/>secret-token checked/]
  W -->|follows| FO[(follows<br/>tg:chat / web:hex)]
  D[Dashboard pages<br/>server components] -->|read| F
  D -->|read| FO
  D -->|/api/follow| FO
  D -->|stats, open positions| C
```

## Data flow

1. **Poll.** The poller calls the Centaur feed with `since`, the watermark from the previous run. It follows `hasMore` pages and records the newest `nextCursor`. Each cycle it also replays the watermark from before the last poll once, which catches events Centaur committed late.
2. **Upsert.** Each returned group replaces the stored group with the same `id`. Groups are the unit of change, so a partial group can never be stored.
3. **Alert.** For each new `open` event that is not retrospective and is under six hours old, the poller looks up followers of that trader. For each unmuted chat it inserts a `sent_alerts` row with `ON CONFLICT DO NOTHING`. Only the insert that returns a row sends. If the send fails, the row is deleted so the next cycle retries.
4. **Bootstrap.** The first run loads the current window without alerting, so new followers don't get a flood of historical calls.

## Why this shape

- **Dedupe lives in the database.** Two overlapping cron runs, or a replay, cannot double-send, because the primary key decides the winner.
- **Keys never reach the browser.** Every Centaur call is server-side. The browser only talks to Next route handlers and server components.
- **One follow state.** The bot and the dashboard both write `follows` keyed by `tg:<chatId>` or `web:<hex>`. Linking moves web follows onto the chat.
- **RLS on everything.** The public anon key can read nothing. All access uses the server-only service role key.
