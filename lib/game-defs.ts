// Shared (client + server) definitions for the engagement layer.
// XP rewards platform ENGAGEMENT only. It never reflects trades, returns or market outcomes.

export const LEVELS = [
  { name: "Rookie", min: 0 },
  { name: "Scout", min: 100 },
  { name: "Analyst", min: 300 },
  { name: "Strategist", min: 700 },
  { name: "Market Veteran", min: 1500 },
  { name: "Alpha Hunter", min: 3000 },
] as const;

export function levelFor(xp: number) {
  let i = 0;
  LEVELS.forEach((l, idx) => { if (xp >= l.min) i = idx; });
  const cur = LEVELS[i];
  const next = LEVELS[i + 1] ?? null;
  const pct = next ? Math.min(100, ((xp - cur.min) / (next.min - cur.min)) * 100) : 100;
  return { index: i, name: cur.name, min: cur.min, next: next ? { name: next.name, min: next.min } : null, pct, toNext: next ? next.min - xp : 0 };
}

export type EventKind = "trader_view" | "asset_view" | "call_view" | "perf_view" | "chart_interact" | "leaderboard_view" | "discover_new" | "follow" | "watchlist" | "crowded_view";
export const EVENT_KINDS: EventKind[] = ["trader_view", "asset_view", "call_view", "perf_view", "chart_interact", "leaderboard_view", "discover_new", "follow", "watchlist", "crowded_view"];

export type AchievementDef = { id: string; icon: string; title: string; description: string; target: number; xp: number };
export const ACHIEVEMENTS: AchievementDef[] = [
  { id: "first_follow", icon: "🐂", title: "First Follow", description: "Follow your first trader.", target: 1, xp: 25 },
  { id: "crowd_watcher", icon: "👀", title: "Crowd Watcher", description: "Follow 10 different traders.", target: 10, xp: 75 },
  { id: "market_explorer", icon: "🧭", title: "Market Explorer", description: "Explore 10 different assets.", target: 10, xp: 50 },
  { id: "signal_hunter", icon: "📡", title: "Signal Hunter", description: "Explore 50 trade calls.", target: 50, xp: 100 },
  { id: "early_observer", icon: "🔭", title: "Early Observer", description: "Discover a lesser-known trader (5 or fewer calls this week).", target: 1, xp: 25 },
  { id: "intelligence_seeker", icon: "📊", title: "Intelligence Seeker", description: "Explore performance data on 3 trader profiles.", target: 3, xp: 50 },
  { id: "watchlist_starter", icon: "⭐", title: "Watchlist Starter", description: "Add an asset to your watchlist.", target: 1, xp: 25 },
  { id: "connected", icon: "✈️", title: "Connected", description: "Link Telegram to get alerts.", target: 1, xp: 25 },
];

export type MissionDef = { id: string; title: string; description: string; target: number; xp: number };
export const MISSIONS: MissionDef[] = [
  { id: "m_traders", title: "Explore three trader profiles", description: "Open any 3 different trader profiles.", target: 3, xp: 20 },
  { id: "m_btc", title: "Check the BTC market overview", description: "Open the BTC market page.", target: 1, xp: 15 },
  { id: "m_crowded", title: "Discover the most crowded asset", description: "Open the page of the asset most called this week.", target: 1, xp: 20 },
  { id: "m_calls", title: "Review five recent trade calls", description: "Expand or open 5 different trade calls.", target: 5, xp: 20 },
];

export const XP_RULES = {
  follow_first: 50,
  explore_trader: 5,
  explore_asset: 5,
  track_move: 10,
  watchlist_first: 20,
  challenge: 25,
} as const;

export type ProgressSnapshot = {
  xp: number;
  level: ReturnType<typeof levelFor>;
  achievements: { id: string; progress: number; target: number; unlocked: boolean }[];
  missions: { id: string; progress: number; target: number; done: boolean }[];
  challengesDone: string[];
  isLinked: boolean;
};

export type ProgressDelta = {
  gained: number;
  levelUp: { from: string; to: string } | null;
  achievements: { id: string; title: string; icon: string; xp: number }[];
  missions: { id: string; title: string; xp: number }[];
  notes: { label: string; xp: number }[];
};
