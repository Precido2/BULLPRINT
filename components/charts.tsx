"use client";
// Dependency-free SVG charts. Tooltips are interactive; entrance animations respect prefers-reduced-motion.
import { motion, useReducedMotion } from "framer-motion";
import { useCallback, useEffect, useRef, useState } from "react";
import { Skel, SourceStamp } from "./ui";
import { fmtLivePrice, useLivePrice } from "./LivePrices";
import Avatar from "./Avatar";

export function SplitBar({ long, short, large }: { long: number; short: number; large?: boolean }) {
  const reduce = useReducedMotion();
  const total = long + short;
  const lp = total ? (long / total) * 100 : 0;
  return (
    <div className={`bar${large ? " lg" : ""}`} role="img" aria-label={`${long} long, ${short} short`}>
      <motion.span className="l" initial={reduce ? false : { width: 0 }} animate={{ width: `${lp}%` }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
      <motion.span className="s" initial={reduce ? false : { width: 0 }} animate={{ width: `${total ? 100 - lp : 0}%` }} transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }} />
    </div>
  );
}

export function DonutGauge({ long, short, size = 150, label }: { long: number; short: number; size?: number; label?: string }) {
  const reduce = useReducedMotion();
  const total = long + short;
  const r = size / 2 - 12, c = 2 * Math.PI * r;
  const lp = total ? long / total : 0;
  return (
    <div style={{ position: "relative", width: size, height: size }} role="img" aria-label={`${(lp * 100).toFixed(0)}% long, ${((1 - lp) * 100).toFixed(0)}% short`}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ transform: "rotate(-90deg)" }}>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={total ? "var(--short)" : "var(--panel-3)"} strokeWidth={12} />
        {total > 0 && (
          <motion.circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--long)" strokeWidth={12} strokeLinecap="butt"
            strokeDasharray={c} initial={reduce ? false : { strokeDashoffset: c }} animate={{ strokeDashoffset: c * (1 - lp) }} transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }} />
        )}
      </svg>
      <div style={{ position: "absolute", inset: 0, display: "grid", placeItems: "center", textAlign: "center" }}>
        <div>
          <div style={{ fontSize: size / 5.2, fontWeight: 750 }} className="num">{total ? `${(lp * 100).toFixed(0)}%` : "n/a"}</div>
          <div className="small muted">{label ?? "long"}</div>
        </div>
      </div>
    </div>
  );
}

// ---------- shared helpers ----------
const W = 800, H = 300, PL = 8, PR = 62, PT = 12, PB = 24;
const priceFmt = (n: number) => (n >= 1000 ? n.toLocaleString("en-US", { maximumFractionDigits: 0 }) : n >= 1 ? n.toFixed(2) : n.toPrecision(3));
const dateFmt = (t: number, range: string) => new Date(t).toLocaleString("en-US", range === "1D" ? { hour: "2-digit", minute: "2-digit" } : range === "90D" ? { month: "short", day: "numeric" } : { month: "short", day: "numeric", hour: "2-digit" });

type Candle = { t: number; o: number; h: number; l: number; c: number; v: number };
export type Marker = { t: number; price: number; direction: "long" | "short"; type: string; traderId: number; name: string; avatar: string | null; text: string; url: string | null };

const ACTION: Record<string, string> = { open: "Opened", close: "Closed", increase: "Added to", decrease: "Trimmed" };

export function PriceChart({ coin, markers = [], onInteract }: { coin: string; markers?: Marker[]; onInteract?: () => void }) {
  const reduce = useReducedMotion();
  const [range, setRange] = useState<"1D" | "7D" | "30D" | "90D">("7D");
  const [data, setData] = useState<{ candles: Candle[]; fetchedAt: string; stale: boolean } | null>(null);
  const [err, setErr] = useState(false);
  const [hover, setHover] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const [who, setWho] = useState<number | null>(null);
  const live = useLivePrice(coin);

  useEffect(() => {
    let alive = true;
    setData(null); setErr(false);
    fetch(`/api/market/candles?coin=${encodeURIComponent(coin)}&range=${range}`).then((r) => r.json()).then((j) => {
      if (!alive) return;
      if (j.ok) setData({ candles: j.candles, fetchedAt: j.fetchedAt, stale: j.stale }); else setErr(true);
    }).catch(() => alive && setErr(true));
    return () => { alive = false; };
  }, [coin, range]);

  const cs = data?.candles ?? [];
  const lo = cs.length ? Math.min(...cs.map((c) => c.l)) : 0, hi = cs.length ? Math.max(...cs.map((c) => c.h)) : 1;
  const pad = (hi - lo) * 0.06 || 1;
  const y0 = lo - pad, y1 = hi + pad;
  const x = (i: number) => PL + (i / Math.max(cs.length - 1, 1)) * (W - PL - PR);
  const y = (p: number) => PT + (1 - (p - y0) / (y1 - y0)) * (H - PT - PB);
  const line = cs.map((c, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(c.c).toFixed(1)}`).join("");
  const area = cs.length ? `${line}L${x(cs.length - 1)},${H - PB}L${x(0)},${H - PB}Z` : "";
  const change = cs.length > 1 ? (cs[cs.length - 1].c / cs[0].o - 1) * 100 : null;
  const tMin = cs[0]?.t ?? 0, tMax = cs[cs.length - 1]?.t ?? 1;

  const onMove = useCallback((e: React.PointerEvent) => {
    if (!cs.length || !box.current) return;
    const r = box.current.getBoundingClientRect();
    const frac = (e.clientX - r.left) / r.width;
    const i = Math.round(((frac * W - PL) / (W - PL - PR)) * (cs.length - 1));
    setHover(Math.max(0, Math.min(cs.length - 1, i)));
  }, [cs.length]);

  const hc = hover !== null ? cs[hover] : null;
  const ticks = [0, 1, 2, 3].map((i) => y0 + ((y1 - y0) * i) / 3);
  const inRange = markers.filter((m) => m.t >= tMin && m.t <= tMax + 3600e3 && m.price >= y0 && m.price <= y1).sort((a, b) => a.t - b.t);
  // Place each picture at its time and price, nudging it sideways if it would cover an earlier one.
  const pins: { m: Marker; cx: number; cy: number }[] = [];
  for (const m of inRange) {
    let cx = PL + Math.min((m.t - tMin) / Math.max(tMax - tMin, 1), 1) * (W - PL - PR);
    const cy = y(m.price);
    for (let n = 0; n < 8 && pins.some((p) => Math.abs(p.cx - cx) < 18 && Math.abs(p.cy - cy) < 18); n++) cx -= 18;
    pins.push({ m, cx: Math.max(cx, PL), cy });
  }
  const sel = who !== null ? pins[who] : undefined;

  return (
    <div>
      <div className="row-between" style={{ marginBottom: 10 }}>
        <div className="seg" role="tablist" aria-label="Chart range">
          {(["1D", "7D", "30D", "90D"] as const).map((r) => (
            <button key={r} className={range === r ? "on" : ""} role="tab" aria-selected={range === r} onClick={() => { setRange(r); onInteract?.(); }}>{r}</button>
          ))}
        </div>
        {change !== null && <span className={`mono ${change >= 0 ? "pos" : "neg"}`}>{change >= 0 ? "+" : ""}{change.toFixed(2)}% over {range} (market price)</span>}
      </div>
      <div ref={box} style={{ position: "relative" }} onPointerMove={onMove} onPointerLeave={() => { setHover(null); setWho(null); }} onPointerDown={onMove}>
        {!data && !err && <Skel h={300} r={12} />}
        {err && <div className="state error" style={{ height: 300, display: "grid", placeItems: "center" }}>Price history is unavailable right now.</div>}
        {data && cs.length === 0 && <div className="state">No candles returned for this range.</div>}
        {data && cs.length > 0 && (
          <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={`${coin} price chart, ${range}`}>
            <defs><linearGradient id={`g-${coin}`} x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="var(--lime)" stopOpacity=".22" /><stop offset="100%" stopColor="var(--lime)" stopOpacity="0" /></linearGradient></defs>
            {ticks.map((t, i) => (<g key={i}><line x1={PL} x2={W - PR} y1={y(t)} y2={y(t)} stroke="var(--chart-grid)" strokeDasharray="3 5" /><text x={W - PR + 6} y={y(t) + 3}>{priceFmt(t)}</text></g>))}
            {[0, 1, 2, 3].map((i) => { const idx = Math.round((i / 3) * (cs.length - 1)); return <text key={i} x={x(idx)} y={H - 6} textAnchor={i === 0 ? "start" : i === 3 ? "end" : "middle"}>{dateFmt(cs[idx].t, range)}</text>; })}
            <path d={area} fill={`url(#g-${coin})`} />
            <motion.path key={range + data.fetchedAt} d={line} fill="none" stroke="var(--lime)" strokeWidth={1.8} strokeLinejoin="round"
              initial={(reduce ? false : { pathLength: 0 }) as never} animate={{ pathLength: 1 } as never} transition={{ duration: 0.9, ease: "easeOut" }} />
            {live !== null && live >= y0 && live <= y1 && (<g><line x1={PL} x2={W - PR} y1={y(live)} y2={y(live)} stroke="var(--lime)" strokeOpacity=".5" strokeDasharray="2 4" /><rect x={W - PR} y={y(live) - 9} width={PR} height={18} rx={4} fill="var(--lime)" /><text x={W - PR + 5} y={y(live) + 3.5} style={{ fill: "#0b1000", fontWeight: 700 }}>{fmtLivePrice(live)}</text></g>)}
            {hc && hover !== null && (<g><line x1={x(hover)} x2={x(hover)} y1={PT} y2={H - PB} stroke="var(--muted)" strokeDasharray="3 3" /><circle cx={x(hover)} cy={y(hc.c)} r={4} fill="var(--lime)" /></g>)}
          </svg>
        )}
        {data && pins.map(({ m, cx, cy }, i) => (
          <button key={`${range}-${i}`} type="button" className={`pin ${m.direction}${who === i ? " on" : ""}`} style={{ left: `${(cx / W) * 100}%`, top: `${(cy / H) * 100}%` }}
            aria-label={`${m.name}: ${ACTION[m.type] ?? m.type} ${m.direction} at ${priceFmt(m.price)}`}
            onPointerEnter={() => setWho(i)} onPointerLeave={(e) => { if (e.pointerType === "mouse") setWho(null); }} onFocus={() => setWho(i)} onBlur={() => setWho(null)} onClick={() => setWho(i)}>
            <Avatar name={m.name} url={m.avatar} />
          </button>
        ))}
        {sel && (
          <div className="pincard" style={{ left: `${Math.min(Math.max((sel.cx / W) * 100, 24), 76)}%`, top: `${(sel.cy / H) * 100}%`, transform: sel.cy > H / 2 ? "translate(-50%, calc(-100% - 18px))" : "translate(-50%, 18px)" }}>
            <b>{sel.m.name}</b>
            <div><span className={`pill ${sel.m.direction}`}>{ACTION[sel.m.type] ?? sel.m.type} {sel.m.direction}</span> <span className="mono">{priceFmt(sel.m.price)}</span></div>
            <div className="muted">{new Date(sel.m.t).toLocaleString()}</div>
            {sel.m.text && <p>{sel.m.text}</p>}
          </div>
        )}
        {!sel && hc && hover !== null && (
          <div className="tip" style={{ left: `${Math.min(Math.max((x(hover) / W) * 100, 12), 78)}%`, top: 8, transform: "translateX(-50%)" }}>
            <div className="muted">{new Date(hc.t).toLocaleString()}</div>
            <div className="mono">O {priceFmt(hc.o)} · H {priceFmt(hc.h)}</div>
            <div className="mono">L {priceFmt(hc.l)} · C <b>{priceFmt(hc.c)}</b></div>
          </div>
        )}
      </div>
      <div style={{ marginTop: 8 }} className="row-between">
        <SourceStamp source="Hyperliquid candleSnapshot" at={data?.fetchedAt ?? null} stale={data?.stale} />
        {inRange.length > 0 && <div className="legend"><span><i style={{ background: "var(--long)" }} />Long call</span><span><i style={{ background: "var(--short)" }} />Short call</span><span>Hover or tap a picture to see what that trader did</span></div>}
      </div>
    </div>
  );
}

type Book = { bids: { px: number; sz: number; cum: number }[]; asks: { px: number; sz: number; cum: number }[]; spreadPct: number | null; mid: number | null };

export function DepthChart({ coin }: { coin: string }) {
  const [res, setRes] = useState<{ book: Book; fetchedAt: string; stale: boolean } | null>(null);
  const [err, setErr] = useState(false);
  useEffect(() => {
    let alive = true;
    const load = () => fetch(`/api/market/book?coin=${encodeURIComponent(coin)}`).then((r) => r.json()).then((j) => { if (!alive) return; if (j.ok) { setRes({ book: j.book, fetchedAt: j.fetchedAt, stale: j.stale }); setErr(false); } else setErr(true); }).catch(() => alive && setErr(true));
    load();
    const id = setInterval(load, 10000);
    return () => { alive = false; clearInterval(id); };
  }, [coin]);
  if (err && !res) return <div className="state error">Order book unavailable right now.</div>;
  if (!res) return <Skel h={200} r={12} />;
  const { bids, asks } = res.book;
  const maxCum = Math.max(bids[bids.length - 1]?.cum ?? 0, asks[asks.length - 1]?.cum ?? 0, 1e-9);
  const w = 800, h = 200, mid = w / 2;
  const pts = (lv: typeof bids, dir: 1 | -1) => lv.map((l, i) => `${mid + dir * ((i + 1) / lv.length) * (mid - 6)},${h - (l.cum / maxCum) * (h - 18)}`);
  const path = (lv: typeof bids, dir: 1 | -1) => (lv.length ? `M${mid},${h} L${mid},${h - (lv[0].cum / maxCum) * (h - 18)} ${pts(lv, dir).map((p) => `L${p}`).join(" ")} L${mid + dir * (mid - 6)},${h} Z` : "");
  return (
    <div>
      <svg viewBox={`0 0 ${w} ${h + 16}`} className="chart" role="img" aria-label={`${coin} order book depth`}>
        <path d={path(bids, -1)} fill="rgba(53,224,138,.2)" stroke="#35e08a" strokeWidth={1.4} />
        <path d={path(asks, 1)} fill="rgba(255,84,112,.2)" stroke="#ff5470" strokeWidth={1.4} />
        <line x1={mid} x2={mid} y1={0} y2={h} stroke="var(--muted)" strokeDasharray="3 4" />
        <text x={8} y={h + 12}>{bids.length ? priceFmt(bids[bids.length - 1].px) : ""}</text>
        <text x={mid} y={h + 12} textAnchor="middle">{res.book.mid ? priceFmt(res.book.mid) : ""}</text>
        <text x={w - 8} y={h + 12} textAnchor="end">{asks.length ? priceFmt(asks[asks.length - 1].px) : ""}</text>
      </svg>
      <div className="row-between" style={{ marginTop: 6 }}>
        <SourceStamp source="Hyperliquid l2Book" at={res.fetchedAt} stale={res.stale} />
        <span className="small muted">Top {bids.length} levels per side · spread {res.book.spreadPct !== null ? `${res.book.spreadPct.toFixed(4)}%` : "n/a"} · cumulative size in {coin}</span>
      </div>
    </div>
  );
}

export type PerfPoint = { t: number; r: number; sym: string; dir: "long" | "short" };

export function PerfChart({ points, windowLabel }: { points: PerfPoint[]; windowLabel: string }) {
  const reduce = useReducedMotion();
  const [hover, setHover] = useState<number | null>(null);
  const box = useRef<HTMLDivElement>(null);
  if (points.length < 2) return <div className="state">Not enough scored positions in this range to draw a timeline.</div>;
  const pts = [...points].sort((a, b) => a.t - b.t);
  const t0 = pts[0].t, t1 = pts[pts.length - 1].t;
  const rs = pts.map((p) => p.r);
  const max = Math.max(...rs, 1), min = Math.min(...rs, -1);
  const pad = (max - min) * 0.1;
  const ya = min - pad, yb = max + pad;
  const x = (t: number) => PL + 40 + ((t - t0) / Math.max(t1 - t0, 1)) * (W - PL - 40 - 16);
  const y = (v: number) => PT + (1 - (v - ya) / (yb - ya)) * (H - PT - PB);
  // Rolling mean of the last 5 scored positions, shown as a trend guide only.
  const roll = pts.map((_, i) => { const s = pts.slice(Math.max(0, i - 4), i + 1); return { t: pts[i].t, v: s.reduce((a, p) => a + p.r, 0) / s.length }; });
  const rollPath = roll.map((p, i) => `${i ? "L" : "M"}${x(p.t).toFixed(1)},${y(p.v).toFixed(1)}`).join("");
  const hp = hover !== null ? pts[hover] : null;
  const onMove = (e: React.PointerEvent) => {
    if (!box.current) return;
    const r = box.current.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W;
    let best = 0, bd = Infinity;
    pts.forEach((p, i) => { const d = Math.abs(x(p.t) - px); if (d < bd) { bd = d; best = i; } });
    setHover(best);
  };
  const ticks = [ya + pad, 0, yb - pad];
  return (
    <div ref={box} style={{ position: "relative" }} onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
      <svg viewBox={`0 0 ${W} ${H}`} className="chart" role="img" aria-label={`Per-position ${windowLabel} returns over time`}>
        {ticks.map((t, i) => (<g key={i}><line x1={PL + 40} x2={W - 16} y1={y(t)} y2={y(t)} stroke={t === 0 ? "var(--chart-zero)" : "var(--chart-grid)"} strokeDasharray={t === 0 ? "0" : "3 5"} /><text x={PL} y={y(t) + 3}>{t.toFixed(0)}%</text></g>))}
        <text x={PL + 40} y={H - 6}>{new Date(t0).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</text>
        <text x={W - 16} y={H - 6} textAnchor="end">{new Date(t1).toLocaleDateString("en-US", { month: "short", day: "numeric" })}</text>
        <motion.path d={rollPath} fill="none" stroke="var(--lime)" strokeWidth={1.6} strokeOpacity={.9} initial={(reduce ? false : { pathLength: 0 }) as never} animate={{ pathLength: 1 } as never} transition={{ duration: 1 }} />
        {pts.map((p, i) => (<motion.circle key={i} cx={x(p.t)} cy={y(p.r)} r={hover === i ? 6 : 3.6} fill={p.r >= 0 ? "#35e08a" : "#ff5470"} fillOpacity={0.85}
          initial={reduce ? false : { opacity: 0, scale: 0 }} animate={{ opacity: 1, scale: 1 }} transition={{ delay: Math.min(i * 0.01, 0.5) }} />))}
      </svg>
      {hp && (
        <div className="tip" style={{ left: `${Math.min(Math.max((x(hp.t) / W) * 100, 14), 82)}%`, top: 6, transform: "translateX(-50%)" }}>
          <div><b>${hp.sym}</b> <span className={`pill ${hp.dir}`}>{hp.dir.toUpperCase()}</span></div>
          <div className="muted">Opened {new Date(hp.t).toLocaleDateString()}</div>
          <div className={`mono ${hp.r >= 0 ? "pos" : "neg"}`}>{hp.r >= 0 ? "+" : ""}{hp.r.toFixed(2)}% at {windowLabel}</div>
        </div>
      )}
      <div className="legend" style={{ marginTop: 6 }}><span><i style={{ background: "var(--long)" }} />Positive</span><span><i style={{ background: "var(--short)" }} />Negative</span><span><i style={{ background: "var(--lime)" }} />Rolling mean of last 5 (trend guide)</span></div>
    </div>
  );
}
