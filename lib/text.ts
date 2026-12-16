// Feed text comes as Telegram HTML or escaped X text. We never render it as HTML:
// tags are stripped, entities decoded, and the result is output as plain text.
export function toPlainText(raw: string | null | undefined, max = 280): string {
  if (!raw) return "";
  const stripped = raw
    .replace(/<[^>]*>/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .replace(/\s+/g, " ")
    .trim();
  return stripped.length > max ? stripped.slice(0, max - 1).trimEnd() + "…" : stripped;
}

/** Like toPlainText, but keeps the post's line breaks for the timeline view. Still never rendered as HTML. */
export function toPostText(raw: string | null | undefined, max = 4000): string {
  if (!raw) return "";
  const text = raw
    .replace(/<br\s*\/?>|<\/(p|div|blockquote)>/gi, "\n")
    .replace(/<[^>]*>/g, "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  return text.length > max ? text.slice(0, max - 1).trimEnd() + "…" : text;
}

export function escapeHtml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}

export function fmtPct(n: number | null | undefined, digits = 1): string {
  if (n === null || n === undefined || Number.isNaN(n)) return "n/a";
  return `${n >= 0 ? "+" : ""}${n.toFixed(digits)}%`;
}

export function fmtPrice(n: number | null | undefined): string {
  if (n === null || n === undefined) return "n/a";
  return n >= 1000 ? n.toLocaleString("en-US", { maximumFractionDigits: 2 }) : n.toPrecision(6).replace(/\.?0+$/, "");
}

/** Strip anything that is not a safe Telegram/handle character, so user input can go into ilike patterns. */
export function cleanQuery(q: string): string {
  return q.replace(/[%_,()*\\]/g, "").trim().slice(0, 64);
}

export function fmtCompactUsd(n: number | null | undefined): string {
  if (n === null || n === undefined || !Number.isFinite(n)) return "n/a";
  const a = Math.abs(n);
  const f = (v: number, s: string) => `$${v.toFixed(v >= 100 ? 0 : v >= 10 ? 1 : 2)}${s}`;
  return a >= 1e9 ? f(n / 1e9, "B") : a >= 1e6 ? f(n / 1e6, "M") : a >= 1e3 ? f(n / 1e3, "K") : `$${n.toFixed(0)}`;
}

/** Hyperliquid funding is a per-hour fraction. Shown as a percentage with enough precision to be useful. */
export function fmtFunding(f: number | null | undefined): string {
  if (f === null || f === undefined || !Number.isFinite(f)) return "n/a";
  return `${f >= 0 ? "+" : ""}${(f * 100).toFixed(4)}%`;
}
