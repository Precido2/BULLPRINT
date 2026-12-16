"use client";
import { animate, motion, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { LOCAL_COINS } from "@/lib/coins";

/** Counts up to the exact final value. Used for statistics counts only, never for prices. */
export function AnimatedNumber({ value, decimals = 0, prefix = "", suffix = "" }: { value: number; decimals?: number; prefix?: string; suffix?: string }) {
  const reduce = useReducedMotion();
  const [shown, setShown] = useState(value);
  useEffect(() => {
    if (reduce) { setShown(value); return; }
    const c = animate(0, value, { duration: 0.9, ease: [0.22, 1, 0.36, 1], onUpdate: (v) => setShown(v) });
    return () => c.stop();
  }, [value, reduce]);
  const text = shown.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals });
  return <span className="num">{prefix}{text}{suffix}</span>;
}

export function Skel({ w = "100%", h = 16, r = 8 }: { w?: number | string; h?: number; r?: number }) {
  return <div className="skel" style={{ width: w, height: h, borderRadius: r }} aria-hidden />;
}

/** Fades and lifts children in. Disabled automatically for reduced-motion users. */
export function Reveal({ children, delay = 0, className, style }: { children: ReactNode; delay?: number; className?: string; style?: React.CSSProperties }) {
  const reduce = useReducedMotion();
  return (
    <motion.div className={className} style={style as never} initial={reduce ? false : { opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.35, delay, ease: [0.22, 1, 0.36, 1] }}>
      {children}
    </motion.div>
  );
}

export function relTime(iso: string | number): string {
  const s = Math.max(0, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 5) return "just now";
  if (s < 60) return `${s}s ago`;
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  return `${Math.floor(s / 86400)}d ago`;
}

/** Relative time rendered on the client only, so server and browser never disagree. */
export function TimeAgo({ iso }: { iso: string | number | null }) {
  const [txt, setTxt] = useState("");
  useEffect(() => {
    if (iso === null) return;
    const tick = () => setTxt(relTime(iso));
    tick();
    const id = setInterval(tick, 15000);
    return () => clearInterval(id);
  }, [iso]);
  return <span suppressHydrationWarning>{iso === null ? "n/a" : txt}</span>;
}

export function SourceStamp({ source, at, stale }: { source: string; at: string | null; stale?: boolean }) {
  return (
    <div className="srcstamp">
      <span>Source: {source}</span>·<span>updated <TimeAgo iso={at} /></span>
      {stale && <span className="pill warn">cached</span>}
    </div>
  );
}

/** Logo sources in order: the one Centaur sends, a bundled icon, Hyperliquid's icon, then initials. */
export function AssetLogo({ symbol, url, large }: { symbol: string; url?: string | null; large?: boolean }) {
  const sym = symbol.toUpperCase();
  const sources = [url, LOCAL_COINS.has(sym) ? `/coins/${sym}.svg` : null, `https://app.hyperliquid.xyz/coins/${encodeURIComponent(sym)}.svg`].filter((s): s is string => !!s);
  const [failed, setFailed] = useState<string[]>([]);
  const src = sources.find((s) => !failed.includes(s));
  const img = useRef<HTMLImageElement>(null);
  const fail = (s: string) => setFailed((f) => (f.includes(s) ? f : [...f, s]));
  // An image can fail before React attaches onError (server-rendered pages), so check once after mount.
  useEffect(() => {
    const el = img.current;
    if (el && src && el.complete && el.naturalWidth === 0) el.decode().catch(() => fail(src));
  }, [src]);
  const cls = `assetlogo${large ? " lg" : ""}`;
  // eslint-disable-next-line @next/next/no-img-element
  if (src) return <img ref={img} key={src} className={cls} src={src} alt="" loading="lazy" referrerPolicy="no-referrer" onError={() => fail(src)} />;
  return <span className={`${cls} assetfallback`} aria-hidden>{sym.slice(0, 2)}</span>;
}

export function Stat({ label, children, note, hot }: { label: string; children: ReactNode; note?: ReactNode; hot?: boolean }) {
  return (
    <div className={`card${hot ? " hot" : ""}`}>
      <div className="statlabel">{label}</div>
      <div className="statvalue">{children}</div>
      {note && <div className="statnote">{note}</div>}
    </div>
  );
}
