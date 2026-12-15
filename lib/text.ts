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
