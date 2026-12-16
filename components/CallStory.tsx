"use client";
// "Bull explains": a short animated, narrated walkthrough of one call. Scenes auto-advance like a story reel.
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import Avatar from "./Avatar";
import BullMark from "./BullMark";
import { AssetLogo } from "./ui";
import { fmtLivePrice } from "./LivePrices";
import { explainEvent } from "./CallExplain";
import { fmtPct, fmtPrice } from "@/lib/text";
import type { FeedItem } from "@/lib/feed";

const SCENES = 4;
const SCENE_MS = 4200;

function StoryChart({ entry, cur, favourable }: { entry: number | null; cur: number | null; favourable: boolean | null }) {
  if (entry === null || cur === null) {
    return <p>The chart needs both the recorded price and the live market price. One is missing for this call.</p>;
  }
  const W = 320, H = 170, P = 26;
  const lo = Math.min(entry, cur), hi = Math.max(entry, cur);
  const span = (hi - lo) || hi * 0.01 || 1;
  const top = lo - span * 0.3, range = span * 1.6;
  const y = (p: number) => P + (1 - (p - top) / range) * (H - 2 * P);
  const x0 = P, x1 = W - P, mid = (x0 + x1) / 2;
  const d = `M${x0},${y(entry)} C${mid},${y(entry)} ${mid},${y(cur)} ${x1},${y(cur)}`;
  const color = favourable === false ? "#ff7d93" : "#4ff0a0";
  return (
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Entry ${fmtPrice(entry)}, market now ${fmtLivePrice(cur)}`}>
      <line x1={x0} x2={x1} y1={y(entry)} y2={y(entry)} stroke="rgba(255,255,255,.18)" strokeDasharray="3 5" />
      <motion.path d={d} fill="none" stroke={color} strokeWidth={3} strokeLinecap="round"
        initial={{ pathLength: 0 } as never} animate={{ pathLength: 1 } as never} transition={{ duration: 1.6, ease: "easeInOut" }}
        style={{ filter: `drop-shadow(0 0 8px ${color})` }} />
      <circle cx={x0} cy={y(entry)} r={5} fill="#cdd3dc" />
      <text x={x0} y={y(entry) - 10} fill="#cdd3dc" fontSize="12">Entry {fmtPrice(entry)}</text>
      <motion.circle cx={x1} cy={y(cur)} r={7} fill={color}
        initial={{ scale: 0 }} animate={{ scale: [0, 1.3, 1] }} transition={{ delay: 1.5, duration: 0.6 }} />
      <text x={x1} y={y(cur) - 12} textAnchor="end" fill={color} fontSize="12" fontWeight="700">Now {fmtLivePrice(cur)}</text>
    </svg>
  );
}

export default function CallStory({ g, onClose }: { g: FeedItem; onClose: () => void }) {
  const reduce = useReducedMotion();
  const [scene, setScene] = useState(0);
  const [playing, setPlaying] = useState(true);
  const ev = g.events[0];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowRight") setScene((s) => Math.min(s + 1, SCENES - 1));
      if (e.key === "ArrowLeft") setScene((s) => Math.max(s - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    if (!playing) return;
    const t = setTimeout(() => {
      if (scene < SCENES - 1) setScene(scene + 1);
      else setPlaying(false);
    }, SCENE_MS);
    return () => clearTimeout(t);
  }, [playing, scene]);

  if (!ev) return null;
  const mk = g.market[ev.id];
  const entry = ev.price ?? null;
  const cur = mk?.current ?? null;
  const move = mk?.changePct ?? null;
  const isLong = ev.direction === "long";
  const favourable = move === null ? null : isLong ? move >= 0 : move <= 0;
  const sym = ev.asset.symbol.toUpperCase();

  const captions = [
    `${g.trader.name} just made a call. Let me break it down.`,
    explainEvent(ev, move),
    cur !== null ? "Recorded entry against the live market price, from Hyperliquid." : "Live market price is unavailable for this asset right now.",
    move === null ? "No live market comparison for this call yet." : `The market moved ${fmtPct(move, 2)} from the recorded price. That is ${favourable ? "in the caller's favour" : "against the caller"}.`,
  ];

  return (
    <motion.div className="modal-back story-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
      onClick={onClose} role="dialog" aria-modal aria-label={`Bull explains the ${sym} call`}>
      <motion.div className="story" initial={{ scale: 0.96, y: 16 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.96, opacity: 0 }}
        onClick={(e) => e.stopPropagation()}>
        <div className="story-glow" aria-hidden />
        <div className="story-bars" aria-hidden>
          {Array.from({ length: SCENES }, (_, i) => (
            <span key={i}>
              {i < scene && <i style={{ width: "100%" }} />}
              {i === scene && (
                <motion.i key={`${scene}-${playing}`} initial={{ width: 0 }}
                  animate={{ width: playing ? "100%" : "0%" }}
                  transition={{ duration: playing ? SCENE_MS / 1000 : 0.2, ease: "linear" }} />
              )}
            </span>
          ))}
        </div>

        <div className="story-stage">
          <AnimatePresence mode="wait">
            <motion.div key={scene} className="story-scene"
              initial={reduce ? false : { opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }}
              exit={reduce ? { opacity: 0 } : { opacity: 0, y: -10 }} transition={{ duration: 0.35 }}>
              {scene === 0 && (
                <>
                  <div className="story-avatar"><Avatar name={g.trader.name} url={g.trader.avatarUrl} large /></div>
                  <h3>{g.trader.name}</h3>
                  <p>{g.trader.slug ? `@${g.trader.slug}` : "Trader"}</p>
                </>
              )}
              {scene === 1 && (
                <>
                  <div className="story-coin"><AssetLogo symbol={sym} url={ev.asset.logoUrl} large /></div>
                  <span className={`pill ${ev.direction} story-dir`}>{isLong ? "▲ LONG" : "▼ SHORT"}</span>
                  <h3>${sym}</h3>
                  <p>Entry <b className="mono">{entry !== null ? fmtPrice(entry) : "n/a"}</b></p>
                </>
              )}
              {scene === 2 && (
                <div className="story-chart" style={{ width: "100%" }}>
                  <StoryChart entry={entry} cur={cur} favourable={favourable} />
                </div>
              )}
              {scene === 3 && (
                <>
                  <div className={`story-verdict ${favourable === null ? "" : favourable ? "pos" : "neg"}`}>
                    {move !== null ? fmtPct(move, 2) : "n/a"}
                  </div>
                  <p>{favourable === null ? "No live comparison yet." : `Market is ${favourable ? "in favour of" : "against"} this ${ev.direction}.`}</p>
                  <p className="small">Market comparison only. This is not the trader's verified profit or loss.</p>
                </>
              )}
            </motion.div>
          </AnimatePresence>
        </div>

        <div className="story-caption">
          <BullMark size={36} />
          <p>{captions[scene]}</p>
        </div>
        <div className="story-ctrl">
          <button className="btn" onClick={() => setScene((s) => Math.max(0, s - 1))} disabled={scene === 0} aria-label="Previous scene">‹</button>
          <button className="btn" onClick={() => { if (scene === SCENES - 1 && !playing) setScene(0); setPlaying((p) => !p); }}>
            {playing ? "Pause" : scene === SCENES - 1 ? "Replay" : "Play"}
          </button>
          <button className="btn" onClick={() => setScene((s) => Math.min(SCENES - 1, s + 1))} disabled={scene === SCENES - 1} aria-label="Next scene">›</button>
          <button className="btn" onClick={onClose}>Close</button>
        </div>
      </motion.div>
    </motion.div>
  );
}
