// Server-side engagement engine. Events go into `user_events`; XP awards go into `xp_ledger` whose primary key
// (follower_key, reason) makes every award idempotent. Progress is derived from stored events on each call,
// so nothing can drift and nothing is awarded twice.
import { db } from "./supabase";
import { ACHIEVEMENTS, MISSIONS, XP_RULES, levelFor, type EventKind, type ProgressDelta, type ProgressSnapshot } from "./game-defs";
import { CHALLENGES } from "./challenges";

type Ev = { kind: string; ref: string; day: string };
const utcDay = () => new Date().toISOString().slice(0, 10);

async function loadEvents(key: string): Promise<Ev[]> {
  const { data } = await db().from("user_events").select("kind, ref, day").eq("follower_key", key).order("created_at", { ascending: false }).limit(5000);
  return (data ?? []).map((r) => ({ kind: r.kind as string, ref: r.ref as string, day: String(r.day) }));
}
async function loadLedger(key: string): Promise<Map<string, number>> {
  const { data } = await db().from("xp_ledger").select("reason, xp").eq("follower_key", key);
  return new Map((data ?? []).map((r) => [r.reason as string, Number(r.xp)]));
}

const distinct = (evs: Ev[], kind: string, day?: string) => new Set(evs.filter((e) => e.kind === kind && (!day || e.day === day)).map((e) => e.ref));

function compute(evs: Ev[], key: string) {
  const day = utcDay();
  const follows = distinct(evs, "follow").size;
  const progress: Record<string, number> = {
    first_follow: follows,
    crowd_watcher: follows,
    market_explorer: distinct(evs, "asset_view").size,
    signal_hunter: distinct(evs, "call_view").size,
    early_observer: distinct(evs, "discover_new").size,
    intelligence_seeker: distinct(evs, "perf_view").size,
    watchlist_starter: distinct(evs, "watchlist").size,
    connected: key.startsWith("tg:") ? 1 : 0,
  };
  const mission: Record<string, number> = {
    m_traders: distinct(evs, "trader_view", day).size,
    m_btc: distinct(evs, "asset_view", day).has("BTC") ? 1 : 0,
    m_crowded: distinct(evs, "crowded_view", day).size ? 1 : 0,
    m_calls: distinct(evs, "call_view", day).size,
  };
  return { day, follows, progress, mission };
}

function snapshot(evs: Ev[], ledger: Map<string, number>, key: string): ProgressSnapshot {
  const c = compute(evs, key);
  const xp = [...ledger.values()].reduce((a, b) => a + b, 0);
  return {
    xp,
    level: levelFor(xp),
    achievements: ACHIEVEMENTS.map((a) => ({ id: a.id, progress: Math.min(c.progress[a.id] ?? 0, a.target), target: a.target, unlocked: (c.progress[a.id] ?? 0) >= a.target })),
    missions: MISSIONS.map((m) => ({ id: m.id, progress: Math.min(c.mission[m.id] ?? 0, m.target), target: m.target, done: (c.mission[m.id] ?? 0) >= m.target })),
    challengesDone: CHALLENGES.filter((ch) => ledger.has(`challenge:${ch.id}`)).map((ch) => ch.id),
    isLinked: key.startsWith("tg:"),
  };
}

export async function getProgress(key: string | null): Promise<ProgressSnapshot> {
  if (!key) return snapshot([], new Map(), "");
  const [evs, ledger] = await Promise.all([loadEvents(key), loadLedger(key)]);
  return snapshot(evs, ledger, key);
}

/** Records events, awards any newly earned XP, and reports exactly what changed. */
export async function recordEvents(key: string, events: { kind: EventKind; ref: string }[]): Promise<{ progress: ProgressSnapshot; delta: ProgressDelta }> {
  const sb = db();
  if (events.length) {
    await sb.from("user_events").upsert(events.map((e) => ({ follower_key: key, kind: e.kind, ref: e.ref, day: utcDay() })), { onConflict: "follower_key,kind,ref,day", ignoreDuplicates: true });
  }
  const [evs, ledger] = await Promise.all([loadEvents(key), loadLedger(key)]);
  const before = [...ledger.values()].reduce((a, b) => a + b, 0);
  const c = compute(evs, key);

  const candidates: { reason: string; xp: number; label: string; meta?: "ach" | "mission"; id?: string }[] = [];
  if (c.follows >= 1) candidates.push({ reason: "follow_first", xp: XP_RULES.follow_first, label: "First follow" });
  for (const ref of distinct(evs, "trader_view")) candidates.push({ reason: `explore_trader:${ref}`, xp: XP_RULES.explore_trader, label: "Explored a trader" });
  for (const ref of distinct(evs, "asset_view")) candidates.push({ reason: `explore_asset:${ref}`, xp: XP_RULES.explore_asset, label: "Explored an asset" });
  if (distinct(evs, "chart_interact").size) candidates.push({ reason: "track_move", xp: XP_RULES.track_move, label: "Tracked a market movement" });
  if (distinct(evs, "watchlist").size) candidates.push({ reason: "watchlist_first", xp: XP_RULES.watchlist_first, label: "Created a watchlist" });
  for (const a of ACHIEVEMENTS) if ((c.progress[a.id] ?? 0) >= a.target) candidates.push({ reason: `ach:${a.id}`, xp: a.xp, label: a.title, meta: "ach", id: a.id });
  for (const m of MISSIONS) if ((c.mission[m.id] ?? 0) >= m.target) candidates.push({ reason: `mission:${m.id}:${c.day}`, xp: m.xp, label: m.title, meta: "mission", id: m.id });

  const fresh = candidates.filter((x) => !ledger.has(x.reason));
  const delta: ProgressDelta = { gained: 0, levelUp: null, achievements: [], missions: [], notes: [] };
  if (fresh.length) {
    const { data: inserted } = await sb
      .from("xp_ledger")
      .upsert(fresh.map((f) => ({ follower_key: key, reason: f.reason, xp: f.xp })), { onConflict: "follower_key,reason", ignoreDuplicates: true })
      .select("reason");
    const won = new Set((inserted ?? []).map((r) => r.reason as string));
    for (const f of fresh) {
      if (!won.has(f.reason)) continue;
      ledger.set(f.reason, f.xp);
      delta.gained += f.xp;
      if (f.meta === "ach") {
        const a = ACHIEVEMENTS.find((x) => x.id === f.id)!;
        delta.achievements.push({ id: a.id, title: a.title, icon: a.icon, xp: a.xp });
      } else if (f.meta === "mission") {
        delta.missions.push({ id: f.id!, title: f.label, xp: f.xp });
      } else {
        delta.notes.push({ label: f.label, xp: f.xp });
      }
    }
  }
  const after = before + delta.gained;
  const lb = levelFor(before), la = levelFor(after);
  if (la.index > lb.index) delta.levelUp = { from: lb.name, to: la.name };
  return { progress: snapshot(evs, ledger, key), delta };
}

export async function awardChallenge(key: string, id: string) {
  await db().from("xp_ledger").upsert({ follower_key: key, reason: `challenge:${id}`, xp: XP_RULES.challenge }, { onConflict: "follower_key,reason", ignoreDuplicates: true });
  return recordEvents(key, []);
}

/** When a browser links Telegram, its anonymous progress moves to the chat's key. */
export async function migrateProgress(from: string, to: string) {
  const sb = db();
  const [ev, xp, wl] = await Promise.all([
    sb.from("user_events").select("kind, ref, day").eq("follower_key", from),
    sb.from("xp_ledger").select("reason, xp").eq("follower_key", from),
    sb.from("watchlist").select("asset_id, symbol").eq("follower_key", from),
  ]);
  const read = ev.error ?? xp.error ?? wl.error;
  if (read) throw new Error(`progress read: ${read.message}`);
  const ok = async (q: PromiseLike<{ error: { message: string } | null }>) => {
    const { error } = await q;
    if (error) throw new Error(`progress copy: ${error.message}`);
  };
  if (ev.data?.length) await ok(sb.from("user_events").upsert(ev.data.map((r) => ({ ...r, follower_key: to })), { onConflict: "follower_key,kind,ref,day", ignoreDuplicates: true }));
  if (xp.data?.length) await ok(sb.from("xp_ledger").upsert(xp.data.map((r) => ({ ...r, follower_key: to })), { onConflict: "follower_key,reason", ignoreDuplicates: true }));
  if (wl.data?.length) await ok(sb.from("watchlist").upsert(wl.data.map((r) => ({ ...r, follower_key: to })), { onConflict: "follower_key,asset_id", ignoreDuplicates: true }));
  await Promise.all([sb.from("user_events").delete().eq("follower_key", from), sb.from("xp_ledger").delete().eq("follower_key", from), sb.from("watchlist").delete().eq("follower_key", from)]);
}
