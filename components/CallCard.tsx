"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { createPortal } from "react-dom";
import CallStory from "./CallStory";
import TradeSetup from "./TradeSetup";
import CallExplain from "./CallExplain";
import Avatar from "./Avatar";
import Icon from "./icons";
import { AssetLogo } from "./ui";
import { fmtLivePrice, useLivePrice } from "./LivePrices";
import { useGame } from "./GameProvider";
import { useFollow } from "./useFollow";
import { fmtPct, fmtPrice, toPostText } from "@/lib/text";
import type { FeedItem } from "@/lib/feed";

/** X-style timestamps: 12s, 5m, 3h, then "Dec 4". Client only, so server and browser never disagree. */
function PostTime({ iso }: { iso: string }) {
  const [txt, setTxt] = useState("");
  useEffect(() => {
    const tick = () => {
      const d = new Date(iso), s = Math.max(0, Math.floor((Date.now() - d.getTime()) / 1000));
      setTxt(s < 60 ? `${s}s` : s < 3600 ? `${Math.floor(s / 60)}m` : s < 86400 ? `${Math.floor(s / 3600)}h`
        : d.toLocaleDateString("en-US", { month: "short", day: "numeric", ...(d.getFullYear() !== new Date().getFullYear() && { year: "numeric" }) }));
    };
    tick();
    const id = setInterval(tick, 15000);
    return () => clearInterval(id);
  }, [iso]);
  return <time dateTime={iso} suppressHydrationWarning>{txt}</time>;
}

const TOKEN = /(https?:\/\/[^\s]+|\$[A-Za-z][A-Za-z0-9]{0,9}\b|(?<![\w.])@[A-Za-z0-9_]{2,32}|(?<![\w&])#[A-Za-z]\w*)/g;

/** Links URLs, cashtags, mentions and hashtags the way X colours them. Output is React text, never HTML. */
function PostText({ text, platform }: { text: string; platform: "X" | "TELEGRAM" }) {
  return (
    <>
      {text.split(TOKEN).map((part, i) => {
        if (i % 2 === 0) return part;
        if (part.startsWith("$")) return <Link key={i} href={`/markets/${encodeURIComponent(part.slice(1).toUpperCase())}`}>{part}</Link>;
        const href = part.startsWith("@") ? (platform === "X" ? `https://x.com/${part.slice(1)}` : `https://t.me/${part.slice(1)}`)
          : part.startsWith("#") ? (platform === "X" ? `https://x.com/hashtag/${part.slice(1)}` : null) : part;
        const label = part.startsWith("http") ? part.replace(/^https?:\/\/(www\.)?/, "").slice(0, 32) + (part.length > 40 ? "…" : "") : part;
        return href ? <a key={i} href={href} target="_blank" rel="noopener noreferrer">{label}</a> : <span key={i} className="xblue">{label}</span>;
      })}
    </>
  );
}

function Media({ items }: { items: FeedItem["source"]["attachments"] }) {
  const [broken, setBroken] = useState<string[]>([]);
  const photos = items.filter((a) => /^https:\/\//.test(a.url) && (/photo|image/i.test(a.type) || /\.(jpe?g|png|webp|gif)(\?|$)/i.test(a.url)) && !broken.includes(a.url)).slice(0, 4);
  if (!photos.length) return null;
  return (
    <div className={`xmedia n${photos.length}`}>
      {photos.map((a) => (
        <a key={a.url} href={a.url} target="_blank" rel="noopener noreferrer">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={a.url} alt="Attached image" loading="lazy" referrerPolicy="no-referrer" onError={() => setBroken((b) => [...b, a.url])} />
        </a>
      ))}
    </div>
  );
}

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

type Props = {
  g: FeedItem; following: boolean; fresh?: boolean; compact?: boolean;
  /** Pass these when a parent owns the follow state, so every post by one trader stays in step. */
  onToggleFollow?: () => void; followBusy?: boolean;
};

export default function CallCard({ g, following, fresh, compact, onToggleFollow, followBusy }: Props) {
  const reduce = useReducedMotion();
  const { track, toast } = useGame();
  const own = useFollow(following ? [g.trader.id] : []);
  const isFollowing = onToggleFollow ? following : own.following.has(g.trader.id);
  const busy = onToggleFollow ? followBusy : own.busy === g.trader.id;
  const toggle = onToggleFollow ?? (() => own.toggle(g.trader.id));
  const [open, setOpen] = useState(false);
  const [info, setInfo] = useState(false);
  const [story, setStory] = useState(false);
  const [trade, setTrade] = useState(false);
  const tradable = g.events.some((e) => g.market[e.id] && (e.type === "open" || e.type === "increase"));

  const full = toPostText(g.source.text);
  const limit = compact ? 180 : 320;
  const long = full.length > limit;
  const text = long && !open ? full.slice(0, limit).trimEnd() + "…" : full;
  const handle = g.source.identity?.handle ?? g.trader.slug;
  const platform = g.source.platform === "X" ? "X" : "Telegram";
  const profile = `/traders/${g.trader.id}`;

  async function share() {
    const url = g.source.url ?? `${location.origin}${profile}`;
    try {
      if (navigator.share) await navigator.share({ url });
      else { await navigator.clipboard.writeText(url); toast({ icon: "🔗", title: "Link copied" }); }
    } catch { /* share sheet dismissed */ }
  }

  return (
    <motion.article layout="position" className={`xpost${fresh ? " fresh" : ""}`}
      initial={reduce || !fresh ? false : { opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.25 }}>
      <Link href={profile} className="xava" aria-label={g.trader.name}><Avatar name={g.trader.name} url={g.trader.avatarUrl} /></Link>
      <div className="xbody">
        <div className="xhead">
          <Link href={profile} className="xname">{g.trader.name}</Link>
          {handle && <span className="xmuted xhandle">@{handle}</span>}
          <span className="xmuted">·</span>
          <span className="xmuted"><PostTime iso={g.writtenAt} /></span>
          <span className="xsource" title={`Posted on ${platform}`}>{platform === "X" ? "𝕏" : "Telegram"}</span>
        </div>
        {text && (
          <div className="xtext"><PostText text={text} platform={g.source.platform} /></div>
        )}
        {long && <button className="xmore" onClick={() => { setOpen((o) => !o); track("call_view", g.id); }} aria-expanded={open}>{open ? "Show less" : "Show more"}</button>}
        {!compact && <Media items={g.source.attachments ?? []} />}
        <div className="xcard">
          {g.events.map((e) => <EventRow key={e.id} e={e} market={g.market[e.id]} />)}
        </div>
        <CallExplain g={g} />
        {tradable && <button className="btn setup" onClick={() => { setTrade(true); track("call_view", g.id); }} aria-haspopup="dialog">Set up this trade →</button>}
        {info && (
          <div className="xinfo">
            {g.events.length} trade event{g.events.length > 1 ? "s" : ""} read by Centaur from this {platform} post. "Market" figures are Hyperliquid mark prices, shown for comparison only. They are not the trader's verified profit or loss.
          </div>
        )}
        <div className="xactions">
          {g.source.url ? <a className="xact" href={g.source.url} target="_blank" rel="noopener noreferrer" onClick={() => track("call_view", g.id)}><i><Icon name="external" /></i><span>Original</span></a> : <span />}
          <button className={`xact follow${isFollowing ? " on" : ""}`} onClick={toggle} disabled={busy} aria-pressed={isFollowing}><i><Icon name={isFollowing ? "followed" : "follow"} /></i><span>{isFollowing ? "Following" : "Follow"}</span></button>
          <button className="xact bull" onClick={() => { setStory(true); track("call_view", g.id); }} aria-haspopup="dialog"><i><Icon name="play" /></i><span>Bull explains</span></button>
          <button className={`xact${info ? " on" : ""}`} onClick={() => { setInfo((v) => !v); track("call_view", g.id); }} aria-expanded={info}><i><Icon name="info" /></i><span>Details</span></button>
          <button className="xact" onClick={share}><i><Icon name="share" /></i><span>Share</span></button>
        </div>
      </div>
      {story && typeof document !== "undefined" && createPortal(
        <CallStory g={g} onClose={() => setStory(false)} />, document.body)}
      {trade && createPortal(<TradeSetup g={g} onClose={() => setTrade(false)} />, document.body)}
    </motion.article>
  );
}
