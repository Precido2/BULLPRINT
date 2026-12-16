"use client";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { useGame } from "./GameProvider";
import { ACHIEVEMENTS, MISSIONS } from "@/lib/game-defs";
import { Skel } from "./ui";

export function XpPanel() {
  const { progress } = useGame();
  const reduce = useReducedMotion();
  if (!progress) return <div className="stack"><Skel h={22} w={160} /><Skel h={8} /></div>;
  const l = progress.level;
  return (
    <div>
      <div className="row-between">
        <div className="row"><span className="lvl" style={{ width: 34, height: 34, fontSize: 15 }}>{l.index + 1}</span><div><b style={{ fontSize: 17 }}>{l.name}</b><div className="small muted num">{progress.xp.toLocaleString()} XP</div></div></div>
        <span className="small muted">{l.next ? `${l.toNext} XP to ${l.next.name}` : "Top level reached"}</span>
      </div>
      <div className="progress" style={{ marginTop: 12, height: 8 }}><motion.span initial={reduce ? false : { width: 0 }} animate={{ width: `${l.pct}%` }} transition={{ duration: 0.9, ease: "easeOut" }} /></div>
      <p className="small muted" style={{ margin: "8px 0 0" }}>XP rewards exploring BULLPRINT. It never reflects trades or returns.</p>
    </div>
  );
}

export function MissionsList({ limit }: { limit?: number }) {
  const { progress } = useGame();
  const reduce = useReducedMotion();
  const list = limit ? MISSIONS.slice(0, limit) : MISSIONS;
  return (
    <div className="stack">
      {list.map((m) => {
        const p = progress?.missions.find((x) => x.id === m.id);
        const pct = p ? (p.progress / p.target) * 100 : 0;
        return (
          <div key={m.id} className={`card flat mission${p?.done ? " done" : ""}`}>
            <div className="row-between"><b>{m.title}</b><span className={`pill ${p?.done ? "long" : "lime"}`}>{p?.done ? "✓ Done" : `+${m.xp} XP`}</span></div>
            <div className="small muted">{m.description}</div>
            <div className="row-between"><div className="progress" style={{ flex: 1 }}><motion.span initial={reduce ? false : { width: 0 }} animate={{ width: `${pct}%` }} transition={{ duration: 0.7 }} style={p?.done ? { background: "var(--long)" } : undefined} /></div><span className="small mono muted">{p ? `${p.progress}/${p.target}` : `0/${m.target}`}</span></div>
          </div>
        );
      })}
      <div className="small muted">Missions reset daily at 00:00 UTC. No streaks, no penalties.</div>
    </div>
  );
}

export function AchievementGrid() {
  const { progress } = useGame();
  const reduce = useReducedMotion();
  return (
    <div className="grid g2">
      {ACHIEVEMENTS.map((a, i) => {
        const p = progress?.achievements.find((x) => x.id === a.id);
        const unlocked = !!p?.unlocked;
        return (
          <motion.div key={a.id} className={`card flat ach ${unlocked ? "unlocked" : "locked"}`} initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: unlocked ? 1 : 0.62, y: 0 }} transition={{ delay: i * 0.04 }}>
            <div className="badge">{a.icon}</div>
            <div style={{ minWidth: 0 }}>
              <div className="row-between"><b>{a.title}</b><span className="small mono muted">{unlocked ? "Unlocked" : "Locked"}</span></div>
              <div className="small muted">{a.description}</div>
              <div className="row-between" style={{ marginTop: 8 }}><div className="progress" style={{ flex: 1 }}><motion.span initial={reduce ? false : { width: 0 }} animate={{ width: `${p ? (p.progress / p.target) * 100 : 0}%` }} transition={{ duration: 0.8 }} /></div><span className="small mono muted">{p?.progress ?? 0}/{a.target}</span></div>
            </div>
          </motion.div>
        );
      })}
    </div>
  );
}

export function MissionsCard() {
  return (
    <div className="card">
      <div className="card-head"><h2 style={{ margin: 0 }}>Daily missions</h2><Link href="/achievements" className="srclink small">All →</Link></div>
      <div style={{ marginTop: 12 }}><MissionsList limit={4} /></div>
    </div>
  );
}
