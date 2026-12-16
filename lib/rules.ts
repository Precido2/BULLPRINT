// No-code alert rules: "when <trader> opens <asset> <direction>, if 30D win rate >= N, message me".
import { db } from "./supabase";
import type { FeedEvent, TraderStat } from "./centaur";

export type Rule = { id: number; chat_id: number; trader_id: number; asset: string; direction: "l" | "s" | "a"; min_win_rate: number };

/** Parses the Telegram deep-link payload built by the web form: r_<trader>_<asset>_<l|s|a>_<winrate>. */
export function parseRule(payload: string) {
  const m = /^r_(\d{1,15})_([A-Z0-9]{1,12})_([lsa])_(\d{1,3})$/.exec(payload);
  if (!m || Number(m[4]) > 100) return null;
  return { trader_id: Number(m[1]), asset: m[2], direction: m[3] as Rule["direction"], min_win_rate: Number(m[4]) };
}

/** Returns what it can read; a failure never blocks ordinary follow alerts. */
export async function loadRules(): Promise<Rule[]> {
  const out: Rule[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await db().from("alert_rules").select("*").order("id").range(from, from + 999);
    if (error) console.error("alert_rules read:", error.message);
    out.push(...(data ?? []).map((r) => ({ ...r, chat_id: Number(r.chat_id), trader_id: Number(r.trader_id) }) as Rule));
    if (!data || data.length < 1000) return out;
  }
}

export function ruleMatches(r: Rule, e: FeedEvent, stat?: TraderStat): boolean {
  if (r.trader_id && r.trader_id !== e.traderId) return false;
  if (r.asset !== "ANY" && r.asset !== e.asset.symbol.toUpperCase()) return false;
  if (r.direction !== "a" && r.direction !== e.direction[0]) return false;
  if (!r.min_win_rate) return true;
  // Unknown win rate never satisfies a minimum.
  const wr = stat?.summary.timeBasedPerformances["30D"]?.winRatePercentage;
  return typeof wr === "number" && wr >= r.min_win_rate;
}
