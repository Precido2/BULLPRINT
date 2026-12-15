// Alert copy. Built as Telegram HTML; every dynamic value is escaped.
import type { FeedEvent, FeedGroup, TraderStat } from "./centaur";
import { escapeHtml, fmtPct, fmtPrice, toPlainText } from "./text";

const SITE = () => process.env.NEXT_PUBLIC_SITE_URL ?? "";

export function alertText(g: FeedGroup, e: FeedEvent, stat?: TraderStat): string {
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
  if (SITE()) lines.push(`📊 <a href="${escapeHtml(SITE())}/traders/${g.trader.id}">View on dashboard</a>`);
  return lines.join("\n");
}
