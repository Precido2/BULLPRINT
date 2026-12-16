// Ingest job. Polls the Centaur feed with `since`, upserts whole groups by id,
// and sends Telegram alerts for NEW position opens. Idempotent: the sent_alerts
// primary key (chat_id, event_id) makes duplicate sends impossible, even if two runs overlap.
import { db } from "./supabase";
import { loadRules, ruleMatches } from "./rules";
import { alertText } from "./alerts";
import { fetchFeed, fetchTraderStats, type FeedGroup, type TraderStat } from "./centaur";
import { sendTelegram } from "./telegram";
import { getMarkets } from "./hyperliquid";
import { marketContext } from "./market-data";

const MAX_PAGES = 40;
const MAX_ALERT_AGE_MS = 6 * 60 * 60 * 1000; // don't alert on opens older than 6h (late or backfilled)

type PollStats = { pages: number; groups: number; alerts: number };

async function ingest(groups: FeedGroup[], alert: boolean): Promise<number> {
  if (!groups.length) return 0;
  const sb = db();
  const now = new Date().toISOString();

  const { error: gErr } = await sb.from("feed_groups").upsert(
    groups.map((g) => ({ id: g.id, trader_id: g.trader.id, payload: g, written_at: g.writtenAt, updated_at: now })),
    { onConflict: "id" },
  );
  if (gErr) throw new Error(`feed_groups upsert: ${gErr.message}`);

  const traders = new Map<number, { id: number; name: string; slug: string | null; avatar_url: string | null }>();
  for (const g of groups) {
    traders.set(g.trader.id, { id: g.trader.id, name: g.trader.name, slug: g.trader.slug, avatar_url: g.trader.avatarUrl });
  }
  const { error: tErr } = await sb.from("traders").upsert([...traders.values()].map((t) => ({ ...t, updated_at: now })), { onConflict: "id" });
  if (tErr) throw new Error(`traders upsert: ${tErr.message}`);

  // Asset directory for the dashboard. Isolated: a failure here must never break ingestion or alerts.
  try {
    const assets = new Map<number, { id: number; name: string; symbol: string; slug: string | null; logo_url: string | null }>();
    for (const g of groups) for (const e of g.events) assets.set(e.asset.id, { id: e.asset.id, name: e.asset.name, symbol: e.asset.symbol, slug: e.asset.slug, logo_url: e.asset.logoUrl });
    if (assets.size) await sb.from("assets").upsert([...assets.values()].map((a) => ({ ...a, updated_at: now })), { onConflict: "id" });
  } catch (err) {
    console.error("assets upsert skipped:", err instanceof Error ? err.message : err);
  }

  return alert ? alertNewOpens(groups) : 0;
}

async function alertNewOpens(groups: FeedGroup[]): Promise<number> {
  const sb = db();
  const cutoff = Date.now() - MAX_ALERT_AGE_MS;
  const pairs = groups.flatMap((g) =>
    g.events
      .filter((e) => e.type === "open" && !e.retrospective && new Date(e.timeOfEvent).getTime() >= cutoff)
      .map((e) => ({ g, e })),
  );
  if (!pairs.length) return 0;

  const traderIds = [...new Set(pairs.map((p) => p.e.traderId))];
  const follows: { follower_key: string; trader_id: number }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from("follows").select("follower_key, trader_id").in("trader_id", traderIds).like("follower_key", "tg:%").order("id").range(from, from + 999);
    if (error) throw new Error(`follows read: ${error.message}`);
    follows.push(...(data ?? []));
    if (!data || data.length < 1000) break;
  }
  const rules = await loadRules();
  if (!follows.length && !rules.length) return 0;

  const chatIds = [...new Set([...follows.map((f) => Number(String(f.follower_key).slice(3))), ...rules.map((r) => r.chat_id)])];
  const unmuted = new Set<number>();
  for (let i = 0; i < chatIds.length; i += 500) {
    const { data: links, error } = await sb.from("telegram_links").select("chat_id, muted").in("chat_id", chatIds.slice(i, i + 500));
    if (error) throw new Error(`telegram_links read: ${error.message}`);
    for (const l of links ?? []) if (!l.muted) unmuted.add(Number(l.chat_id));
  }

  const stats = await statsFor(traderIds);
  // Market context is decoration from a second provider; an outage must never delay or drop an alert.
  let markets: Awaited<ReturnType<typeof getMarkets>>["data"]["markets"] | null = null;
  try {
    markets = (await getMarkets()).data.markets;
  } catch {
    markets = null;
  }
  let sent = 0;

  for (const { g, e } of pairs) {
    // A rule naming this trader replaces plain follow alerts for that chat.
    const followers = follows
      .filter((f) => f.trader_id === e.traderId)
      .map((f) => Number(String(f.follower_key).slice(3)))
      .filter((c) => !rules.some((r) => r.chat_id === c && r.trader_id === e.traderId));
    const matched = rules.filter((r) => ruleMatches(r, e, stats.get(e.traderId))).map((r) => r.chat_id);
    const targets = [...new Set([...followers, ...matched])].filter((c) => unmuted.has(c));

    for (const chat of targets) {
      // Claim the alert first. If the row already exists, someone else sent it.
      const { data: claimed, error } = await sb
        .from("sent_alerts")
        .upsert({ chat_id: chat, event_id: e.id, group_id: g.id }, { onConflict: "chat_id,event_id", ignoreDuplicates: true })
        .select("chat_id");
      if (error) throw new Error(`sent_alerts claim: ${error.message}`);
      if (!claimed?.length) continue;

      try {
        await sendTelegram(chat, alertText(g, e, stats.get(e.traderId), markets ? marketContext([g], markets)[e.id] : undefined), {
          inline_keyboard: [[followers.includes(chat) ? { text: "Unfollow", callback_data: `u:${e.traderId}` } : { text: "Remove this rule", callback_data: `x:${rules.find((r) => r.chat_id === chat && ruleMatches(r, e, stats.get(e.traderId)))?.id ?? 0}` }]],
        });
        sent++;
      } catch {
        // Release the claim so the next cycle retries this alert.
        await sb.from("sent_alerts").delete().eq("chat_id", chat).eq("event_id", e.id);
      }
    }
  }
  return sent;
}

async function statsFor(traderIds: number[]): Promise<Map<number, TraderStat>> {
  try {
    const rows = await fetchTraderStats(traderIds);
    return new Map(rows.map((r) => [r.traderId, r]));
  } catch {
    return new Map(); // stats are decoration; never block an alert on them
  }
}

/** Reads the feed from `since` (or the newest page when undefined), following hasMore pages. */
async function drain(since: string | undefined, alert: boolean, stats: PollStats): Promise<string | undefined> {
  let token = since;
  let next: string | undefined = since;
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await fetchFeed({ since: token });
    stats.pages++;
    stats.groups += res.results.length;
    stats.alerts += await ingest(res.results, alert);
    next = res.meta.nextCursor ?? next;
    if (!res.meta.hasMore || !res.meta.nextCursor) break;
    token = res.meta.nextCursor;
  }
  return next;
}

export async function runPoll(): Promise<PollStats & { since: string | null }> {
  const sb = db();
  const stats: PollStats = { pages: 0, groups: 0, alerts: 0 };
  const now = new Date().toISOString();

  const { data: state, error: sErr } = await sb.from("poll_state").select("since_token, prev_token").eq("id", 1).single();
  if (sErr) throw new Error(`poll_state read: ${sErr.message}`);
  const prev = (state?.prev_token as string | null) ?? null;
  const current = (state?.since_token as string | null) ?? null;
  await sb.from("poll_state").update({ last_run_at: now }).eq("id", 1);

  try {
    let nextSince: string | undefined;
    if (!current) {
      // Bootstrap: load the current 7-day window without alerting, so followers aren't spammed with history.
      nextSince = await drain(undefined, false, stats);
    } else {
      // Replay the watermark from before the last poll once, to catch late-committed events, then advance.
      if (prev) await drain(prev, true, stats);
      nextSince = (await drain(current, true, stats)) ?? current;
    }

    await sb
      .from("poll_state")
      .update({
        since_token: nextSince ?? current,
        prev_token: current,
        last_success_at: new Date().toISOString(),
        last_error: null,
      })
      .eq("id", 1);

    return { ...stats, since: nextSince ?? current };
  } catch (err) {
    const message = err instanceof Error ? err.message : "unknown error";
    await sb.from("poll_state").update({ last_error: message.slice(0, 500) }).eq("id", 1);
    throw err;
  }
}
