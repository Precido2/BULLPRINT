// Alert copy. Built as Telegram HTML; every dynamic value is escaped.
import type { FeedEvent, FeedGroup, TraderStat } from "./centaur";
import { escapeHtml, fmtPct, fmtPrice, toPlainText } from "./text";
import type { EventMarket } from "./market-data";

const SITE = () => process.env.NEXT_PUBLIC_SITE_URL ?? "";

export function alertText(g: FeedGroup, e: FeedEvent, stat?: TraderStat, market?: EventMarket): string {
  const dir = e.direction === "long" ? "🟢 LONG" : "🔴 SHORT";
  const name = escapeHtml(g.trader.name);
  const handle = g.trader.slug ? ` (@${escapeHtml(g.trader.slug)})` : "";
  const lines: string[] = [];
  lines.push(`🐂 <b>BULLPRINT</b> · new position`);
  lines.push("");
  lines.push(`<b>${name}</b>${handle}`);
  lines.push(`${dir} <b>$${escapeHtml(e.asset.symbol)}</b>`);

  const entry = e.price !== null ? `Entry ${escapeHtml(fmtPrice(e.price))}${e.priceStatus === "provisional" ? " (provisional)" : ""}` : "Entry n/a";
  lines.push(entry);

  if (market) {
    // Market-price comparison from Hyperliquid, not the trader's verified PnL.
    lines.push(`🏷 Market now ${escapeHtml(fmtPrice(market.current))} · ${escapeHtml(fmtPct(market.changePct))} vs entry <i>(price comparison, not trader PnL)</i>`);
  }

  const perf = stat?.summary.timeBasedPerformances["30D"];
  if (perf) {
    const wr = perf.winRatePercentage !== null ? `${perf.winRatePercentage.toFixed(0)}% win rate` : "win rate n/a";
    lines.push(`📈 30D: ${escapeHtml(wr)} · avg ${escapeHtml(fmtPct(perf.averageReturnPercentage))} · ${perf.coverage.scoredPositionsCount} scored`);
  }

  if (e.assumed) lines.push("⚠️ <i>Assumed: inferred from position progression, not stated directly.</i>");
  if (e.retrospective) lines.push("⏪ <i>Retrospective: the source described this after it happened.</i>");

  const excerpt = toPlainText(g.source.text, 220);
  if (excerpt) {
    lines.push("");
    lines.push(`💬 “${escapeHtml(excerpt)}”`);
  }

  if (g.source.url) {
    lines.push("");
    lines.push(`🔗 <a href="${escapeHtml(g.source.url)}">Source post</a>`);
  }
  if (SITE()) {
    const m = `📊 <a href="${escapeHtml(SITE())}/traders/${g.trader.id}">Trader profile</a>`;
    const asset = e.asset.slug?.startsWith("crypto-") ? ` · <a href="${escapeHtml(SITE())}/markets/${encodeURIComponent(e.asset.symbol)}">$${escapeHtml(e.asset.symbol)} market</a>` : "";
    lines.push(m + asset);
  }
  return lines.join("\n");
}
