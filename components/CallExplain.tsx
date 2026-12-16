// Plain-English reading of a call. Pure text, no jargon, and it never claims a verified profit or loss.
import type { FeedEvent } from "@/lib/centaur";
import type { FeedItem } from "@/lib/feed";
import { fmtPct, fmtPrice } from "@/lib/text";

export function explainEvent(e: FeedEvent, changePct: number | null | undefined): string {
  const sym = `$${e.asset.symbol.toUpperCase()}`;
  const side = e.direction;
  const bet = e.direction === "long" ? "a rise in price" : "a fall in price";
  const act =
    e.type === "open" ? `opened a ${side} on ${sym}, betting on ${bet}`
    : e.type === "close" ? `closed their ${side} on ${sym}, so that position is over`
    : e.type === "increase" ? `added to their ${side} on ${sym}`
    : `took some size off their ${side} on ${sym}`;
  const entry = e.price !== null ? ` at about ${fmtPrice(e.price)}` : "";
  let tail = "";
  if (changePct !== null && changePct !== undefined && e.price !== null) {
    const favourable = e.direction === "long" ? changePct >= 0 : changePct <= 0;
    tail = ` The live market is ${fmtPct(changePct, 2)} from that price, which is ${favourable ? "good" : "bad"} news for a ${side}.`;
  }
  return `The trader ${act}${entry}.${tail}`;
}

export default function CallExplain({ g }: { g: FeedItem }) {
  if (!g.events.length) return null;
  const text = g.events.map((e) => explainEvent(e, g.market[e.id]?.changePct)).join(" ");
  return (
    <div className="xexplain">
      <b>In plain English:</b> {text}
    </div>
  );
}
