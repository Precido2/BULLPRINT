"use client";
import Link from "next/link";
import { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import Avatar from "./Avatar";
import { AssetLogo, TimeAgo } from "./ui";
import { fmtLivePrice, useLivePrice } from "./LivePrices";
import { useGame } from "./GameProvider";
import { fmtPct, fmtPrice, toPlainText } from "@/lib/text";
import type { FeedItem } from "@/lib/feed";

function EventRow({ e, market }: { e: FeedItem["events"][number]; market?: FeedItem["market"][number] }) {
  const live = useLivePrice(market?.coin);
  const cur = live ?? market?.current ?? null;
  const move = cur !== null && e.price ? (cur / e.price - 1) * 100 : null;
  const sinceLabel = e.type === "close" ? "since exit" : "since entry";
  return (
    <div className="event">
      <Link href={`/markets/${encodeURIComponent(e.asset.symbol)}`} className="row" style={{ gap: 8 }}>
        <AssetLogo symbol={e.asset.symbol} url={e.asset.logoUrl} /><span className="asset">${e.asset.symbol}</span>
      </Link>
      <span className={`pill ${e.direction}`}>{e.direction === "long" ? "▲ LONG" : "▼ SHORT"}</span>
      <div className="meta">
        <span className="muted" style={{ textTransform: "capitalize" }}>{e.type}</span>
        <span>{e.type === "close" ? "Exit" : "Entry"} <b className="mono">{e.price !== null ? fmtPrice(e.price) : "n/a"}</b>{e.priceStatus === "provisional" && <span className="muted"> (prov.)</span>}</span>
        {cur !== null && <span title="Hyperliquid market price">Market <b className="mono">{fmtLivePrice(cur)}</b></span>}
        {move !== null && <span title="Market-price comparison since the price Centaur recorded. Not the trader's verified PnL." className={move >= 0 ? "pos" : "neg"}>{fmtPct(move, 2)} <span className="muted">mkt {sinceLabel}</span></span>}
        {e.assumed && <span className="pill outline" title="Inferred from position progression">assumed</span>}
        {e.retrospective && <span className="pill outline" title="Described after it happened">retrospective</span>}
      </div>
    </div>
  );
}

export default function CallCard({ g, following, fresh, compact }: { g: FeedItem; following: boolean; fresh?: boolean; compact?: boolean }) {
  const reduce = useReducedMotion();
  const { track } = useGame();
  const [open, setOpen] = useState(false);
  const text = g.source.text ?? "";
  const excerpt = toPlainText(text, open ? 1200 : 240);
  const more = toPlainText(text, 1200).length > 240;
  return (
    <motion.article layout="position" className={`card call${fresh ? " fresh" : ""}`}
      initial={reduce || !fresh ? false : { opacity: 0, y: -18, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 340, damping: 30 }}>
      <div className="card-head">
        <Link href={`/traders/${g.trader.id}`} className="trader"><Avatar name={g.trader.name} url={g.trader.avatarUrl} /><div style={{ minWidth: 0 }}><div className="name">{g.trader.name}</div>{g.trader.slug && <div className="muted small">@{g.trader.slug}</div>}</div></Link>
        <div className="row" style={{ gap: 8 }}>
          {following && <span className="pill lime">Following</span>}
          <span className="pill outline">{g.source.platform === "X" ? "𝕏" : "Telegram"}</span>
          <span className="muted small"><TimeAgo iso={g.writtenAt} /></span>
        </div>
      </div>
      {g.events.map((e) => <EventRow key={e.id} e={e} market={g.market[e.id]} />)}
      {!compact && excerpt && <p className="excerpt">{excerpt}</p>}
      {!compact && open && (
        <div className="note">
          {g.events.length} event{g.events.length > 1 ? "s" : ""} from one {g.source.platform === "X" ? "X" : "Telegram"} post{g.source.identity?.handle ? ` by @${g.source.identity.handle}` : ""}. Prices come from the post as classified by Centaur; "market" figures are Hyperliquid mark prices and are a price comparison only, not verified trader PnL.
        </div>
      )}
      <div className="row-between">
        <div className="row" style={{ gap: 14 }}>
          {g.source.url && <a className="srclink" href={g.source.url} target="_blank" rel="noopener noreferrer" onClick={() => track("call_view", g.id)}>Original post ↗</a>}
          {!compact && <button className="chip" onClick={() => { setOpen((o) => !o); track("call_view", g.id); }} aria-expanded={open}>{open ? "Hide details" : more ? "Read more" : "Details"}</button>}
        </div>
      </div>
    </motion.article>
  );
}
