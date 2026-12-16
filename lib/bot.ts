// Telegram command handling. Follow state lives in `follows` keyed by "tg:<chatId>",
// the same key the web dashboard uses after linking, so the bot and dashboard stay in sync.
import { db } from "./supabase";
import { parseRule } from "./rules";
import { fetchOpenPositions, fetchTraderStats } from "./centaur";
import { answerCallback, sendTelegram } from "./telegram";
import { cleanQuery, fmtPct, fmtPrice, escapeHtml } from "./text";
import { randomBytes } from "crypto";

type Msg = { chat: { id: number }; from?: { username?: string }; text?: string };
type Cb = { id: string; data?: string; message?: { chat: { id: number } } };

const SITE = () => process.env.NEXT_PUBLIC_SITE_URL ?? "";

const HELP = [
  "🐂 <b>BULLPRINT</b>, Centaur trader alerts",
  "",
  "/traders · top traders right now",
  "/follow &lt;name or handle&gt; · start alerts",
  "/unfollow &lt;name or handle&gt; · stop alerts",
  "/following · who you follow",
  "/positions · open positions of who you follow",
  "/rules · your smart alert rules",
  "/link · code to connect this chat to the dashboard",
  "/mute · pause alerts   /unmute · resume",
  "/help · this list",
].join("\n");

export async function handleMessage(msg: Msg) {
  const chatId = msg.chat.id;
  const text = (msg.text ?? "").trim();
  const [raw, ...rest] = text.split(/\s+/);
  const cmd = (raw ?? "").toLowerCase().split("@")[0];
  const arg = rest.join(" ").trim();

  await db().from("telegram_links").upsert(
    { chat_id: chatId, username: msg.from?.username ?? null },
    { onConflict: "chat_id", ignoreDuplicates: false },
  );

  switch (cmd) {
    case "/start":
      return onStart(chatId, arg);
    case "/help":
      return sendTelegram(chatId, HELP);
    case "/traders":
      return onTraders(chatId);
    case "/follow":
      return onFollow(chatId, arg);
    case "/unfollow":
      return onUnfollow(chatId, arg);
    case "/following":
      return onFollowing(chatId);
    case "/positions":
      return onPositions(chatId);
    case "/rules":
      return onRules(chatId);
    case "/link":
      return onLink(chatId);
    case "/mute":
      return setMuted(chatId, true);
    case "/unmute":
      return setMuted(chatId, false);
    default:
      return sendTelegram(chatId, "Unknown command. Send /help for the list.");
  }
}

export async function handleCallback(cb: Cb) {
  const chatId = cb.message?.chat.id;
  if (!chatId || !cb.data) return;
  const [action, id] = cb.data.split(":");
  const traderId = Number(id);
  if (!Number.isInteger(traderId)) return answerCallback(cb.id, "Unknown trader");
  if (action === "x") {
    await db().from("alert_rules").delete().eq("chat_id", chatId).eq("id", traderId);
    return answerCallback(cb.id, "Rule removed");
  }
  if (action === "f") {
    await addFollow(`tg:${chatId}`, traderId);
    return answerCallback(cb.id, "Following. Alerts are on.");
  }
  if (action === "u") {
    await db().from("follows").delete().eq("follower_key", `tg:${chatId}`).eq("trader_id", traderId);
    return answerCallback(cb.id, "Unfollowed");
  }
  return answerCallback(cb.id, "Unknown action");
}

async function onStart(chatId: number, arg: string) {
  if (arg.startsWith("r_")) return onNewRule(chatId, arg);
  // Deep link from the dashboard: /start w_<hex> moves web follows onto this chat.
  if (/^w_[a-f0-9]{32}$/.test(arg)) {
    const sb = db();
    const { data: webFollows } = await sb.from("follows").select("trader_id, trader_name, trader_handle").eq("follower_key", `web:${arg.slice(2)}`);
    // Copy only. The website's copy is removed when the browser enters the code, so nothing disappears from it.
    if (webFollows?.length) {
      const { error } = await sb.from("follows").upsert(webFollows.map((f) => ({ ...f, follower_key: `tg:${chatId}` })), { onConflict: "follower_key,trader_id", ignoreDuplicates: true });
      if (error) return sendTelegram(chatId, "Couldn't copy your follows. Please try the link again.");
    }
    await sendTelegram(chatId, `✅ Alerts are on for ${webFollows?.length ?? 0} trader(s). To finish connecting the website, enter the code below.`);
    return onLink(chatId);
  }
  return sendTelegram(chatId, `Welcome to BULLPRINT. Follow Centaur traders and get a Telegram alert the moment they open a position, with entry price, their track record and a link to the source post.\n\n${HELP}`);
}

async function onNewRule(chatId: number, payload: string) {
  const rule = parseRule(payload);
  if (!rule) return sendTelegram(chatId, "That rule link isn't valid. Build it again on the website.");
  const sb = db();
  const { count } = await sb.from("alert_rules").select("id", { count: "exact", head: true }).eq("chat_id", chatId);
  if ((count ?? 0) >= 20) return sendTelegram(chatId, "You have 20 rules, the maximum. Remove one with /rules.");
  const { error } = await sb.from("alert_rules").upsert({ chat_id: chatId, ...rule }, { onConflict: "chat_id,trader_id,asset,direction" });
  if (error) return sendTelegram(chatId, "Couldn't save the rule. Please try again later.");
  return onRules(chatId);
}

async function onRules(chatId: number) {
  const sb = db();
  const { data, error } = await sb.from("alert_rules").select("*").eq("chat_id", chatId).order("id");
  if (error) return sendTelegram(chatId, "Rules aren't available right now.");
  if (!data?.length) return sendTelegram(chatId, `No rules yet. Make one at ${escapeHtml(SITE())}/developers#rules`);
  const { data: names } = await sb.from("traders").select("id, name").in("id", data.map((r) => r.trader_id));
  const byId = new Map((names ?? []).map((t) => [Number(t.id), t.name as string]));
  const lines = data.map((r, i) => {
    const who = Number(r.trader_id) ? byId.get(Number(r.trader_id)) ?? `Trader ${r.trader_id}` : "any trader";
    const dir = r.direction === "l" ? "long" : r.direction === "s" ? "short" : "long or short";
    const what = r.asset === "ANY" ? "any asset" : `$${r.asset}`;
    return `${i + 1}. When <b>${escapeHtml(who)}</b> opens ${dir} on ${escapeHtml(what)}${r.min_win_rate ? `, if 30D win rate is ${r.min_win_rate}% or more` : ""}`;
  });
  return sendTelegram(chatId, ["✅ <b>Your alert rules</b>", ...lines].join("\n"), {
    inline_keyboard: data.map((r, i) => [{ text: `Remove rule ${i + 1}`, callback_data: `x:${r.id}` }]),
  });
}

async function findTrader(q: string): Promise<{ id: number; name: string; slug: string | null } | null> {
  const id = Number(q);
  const sb = db();
  if (Number.isInteger(id) && id > 0) {
    const { data } = await sb.from("traders").select("id, name, slug").eq("id", id).maybeSingle();
    return data ?? null;
  }
  const c = cleanQuery(q);
  if (!c) return null;
  const { data } = await sb.from("traders").select("id, name, slug").or(`slug.ilike.${c},name.ilike.${c}`).limit(1).maybeSingle();
  return data ?? null;
}

async function addFollow(key: string, traderId: number) {
  const sb = db();
  const { data: t } = await sb.from("traders").select("id, name, slug").eq("id", traderId).maybeSingle();
  await sb.from("follows").upsert(
    { follower_key: key, trader_id: traderId, trader_name: t?.name ?? `Trader ${traderId}`, trader_handle: t?.slug ?? null },
    { onConflict: "follower_key,trader_id", ignoreDuplicates: true },
  );
  return t;
}

async function onFollow(chatId: number, arg: string) {
  if (!arg) return sendTelegram(chatId, "Usage: /follow &lt;name or handle&gt;");
  const t = await findTrader(arg);
  if (!t) return sendTelegram(chatId, `No trader matches “${escapeHtml(arg)}” yet. Try /traders to see who is active.`);
  await addFollow(`tg:${chatId}`, t.id);
  return sendTelegram(chatId, `✅ Following <b>${escapeHtml(t.name)}</b>${t.slug ? ` (@${escapeHtml(t.slug)})` : ""}. You'll get an alert on their next open.`);
}

async function onUnfollow(chatId: number, arg: string) {
  if (!arg) return sendTelegram(chatId, "Usage: /unfollow &lt;name or handle&gt;");
  const t = await findTrader(arg);
  if (!t) return sendTelegram(chatId, `No trader matches “${escapeHtml(arg)}”.`);
  await db().from("follows").delete().eq("follower_key", `tg:${chatId}`).eq("trader_id", t.id);
  return sendTelegram(chatId, `Unfollowed <b>${escapeHtml(t.name)}</b>.`);
}

async function onFollowing(chatId: number) {
  const { data } = await db().from("follows").select("trader_id, trader_name, trader_handle").eq("follower_key", `tg:${chatId}`).order("created_at");
  if (!data?.length) return sendTelegram(chatId, "You aren't following anyone yet. Try /traders.");
  const lines = data.map((f) => `• <b>${escapeHtml(f.trader_name)}</b>${f.trader_handle ? ` (@${escapeHtml(f.trader_handle)})` : ""}`);
  return sendTelegram(chatId, ["<b>Following</b>", ...lines].join("\n"));
}

async function onTraders(chatId: number) {
  const sb = db();
  const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const { data: recent } = await sb.from("feed_groups").select("trader_id").gte("written_at", since).limit(1000);
  const counts = new Map<number, number>();
  for (const r of recent ?? []) counts.set(Number(r.trader_id), (counts.get(Number(r.trader_id)) ?? 0) + 1);
  const top = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8).map(([id]) => id);
  if (!top.length) return sendTelegram(chatId, "No recent trader activity in the feed yet. Check back shortly.");

  const { data: names } = await sb.from("traders").select("id, name, slug").in("id", top);
  const byId = new Map((names ?? []).map((t) => [Number(t.id), t]));
  let statsById = new Map<number, { wr: number | null; ret: number | null; n: number }>();
  try {
    const rows = await fetchTraderStats(top);
    statsById = new Map(rows.map((r) => {
      const p = r.summary.timeBasedPerformances["30D"];
      return [r.traderId, { wr: p.winRatePercentage, ret: p.averageReturnPercentage, n: p.coverage.scoredPositionsCount }];
    }));
  } catch {
    // stats are optional on this screen
  }

  const lines = top.map((id, i) => {
    const t = byId.get(id);
    const s = statsById.get(id);
    const extra = s ? ` · 30D win ${s.wr !== null ? s.wr.toFixed(0) + "%" : "n/a"} · avg ${fmtPct(s.ret)} (${s.n} scored)` : "";
    return `${i + 1}. <b>${escapeHtml(t?.name ?? `Trader ${id}`)}</b>${extra}`;
  });
  const markup = {
    inline_keyboard: top.slice(0, 8).map((id) => [{ text: `Follow ${byId.get(id)?.name ?? id}`.slice(0, 40), callback_data: `f:${id}` }]),
  };
  return sendTelegram(chatId, ["<b>Top traders, last 7 days</b>", ...lines].join("\n"), markup);
}

async function onPositions(chatId: number) {
  const sb = db();
  const { data: f } = await sb.from("follows").select("trader_id, trader_name").eq("follower_key", `tg:${chatId}`);
  if (!f?.length) return sendTelegram(chatId, "Follow someone first with /follow.");
  const ids = f.map((x) => Number(x.trader_id));
  const names = new Map(f.map((x) => [Number(x.trader_id), x.trader_name]));
  let positions;
  try {
    positions = await fetchOpenPositions(ids);
  } catch {
    return sendTelegram(chatId, "Couldn't reach Centaur just now. Try again in a minute.");
  }
  if (!positions.length) return sendTelegram(chatId, "None of the traders you follow have open positions right now.");
  const symbols = await assetSymbols([...new Set(positions.map((p) => p.assetId))]);
  const lines = positions.slice(0, 25).map((p) => {
    const dir = p.direction === "long" ? "🟢 LONG" : "🔴 SHORT";
    const ret = p.currentReturnPercentage !== null ? ` · live ${fmtPct(p.currentReturnPercentage)}` : "";
    return `${dir} <b>$${escapeHtml(symbols.get(p.assetId) ?? String(p.assetId))}</b> · ${escapeHtml(names.get(p.traderId) ?? `Trader ${p.traderId}`)} · entry ${escapeHtml(fmtPrice(p.openPrice))}${ret}`;
  });
  return sendTelegram(chatId, ["<b>Open positions you follow</b>", ...lines].join("\n"));
}

async function assetSymbols(assetIds: number[]): Promise<Map<number, string>> {
  const out = new Map<number, string>();
  const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
  const { data } = await db().from("feed_groups").select("payload").gte("written_at", since).limit(500);
  for (const row of data ?? []) {
    const groups = (row.payload as { events?: { assetId: number; asset: { symbol: string } }[] }).events ?? [];
    for (const e of groups) if (assetIds.includes(e.assetId)) out.set(e.assetId, e.asset.symbol);
  }
  return out;
}

async function onLink(chatId: number) {
  const code = randomBytes(3).toString("hex").toUpperCase();
  const expires = new Date(Date.now() + 10 * 60 * 1000).toISOString();
  await db().from("telegram_links").update({ link_code: code, link_code_expires_at: expires }).eq("chat_id", chatId);
  return sendTelegram(
    chatId,
    `Link code: <code>${code}</code>\nEnter it at ${escapeHtml(SITE())}/following within 10 minutes. It expires after one use.`,
  );
}

async function setMuted(chatId: number, muted: boolean) {
  await db().from("telegram_links").update({ muted }).eq("chat_id", chatId);
  return sendTelegram(chatId, muted ? "🔕 Alerts paused. /unmute to resume." : "🔔 Alerts are on.");
}
