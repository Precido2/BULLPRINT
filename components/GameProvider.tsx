"use client";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { EventKind, ProgressDelta, ProgressSnapshot } from "@/lib/game-defs";

type Toast = { id: number; icon: string; title: string; text?: string; tone?: "ach" };
type ApplyInput = { progress?: ProgressSnapshot; delta?: ProgressDelta } | null | undefined;
type Ctx = {
  progress: ProgressSnapshot | null;
  track: (kind: EventKind, ref: string) => void;
  apply: (r: ApplyInput) => void;
  toast: (t: Omit<Toast, "id">) => void;
};
const GameCtx = createContext<Ctx>({ progress: null, track: () => {}, apply: () => {}, toast: () => {} });
export const useGame = () => useContext(GameCtx);

export function GameProvider({ children }: { children: ReactNode }) {
  const reduce = useReducedMotion();
  const [progress, setProgress] = useState<ProgressSnapshot | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [levelUp, setLevelUp] = useState<{ from: string; to: string } | null>(null);
  const seen = useRef(new Set<string>());
  const queue = useRef<{ kind: EventKind; ref: string }[]>([]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const nextId = useRef(1);

  const toast = useCallback((t: Omit<Toast, "id">) => {
    const id = nextId.current++;
    setToasts((l) => [...l.slice(-3), { ...t, id }]);
    setTimeout(() => setToasts((l) => l.filter((x) => x.id !== id)), t.tone === "ach" ? 6500 : 4000);
  }, []);

  const apply = useCallback((r: ApplyInput) => {
    if (!r) return;
    if (r.progress) setProgress(r.progress);
    const d = r.delta;
    if (!d) return;
    d.achievements.forEach((a) => toast({ icon: a.icon, title: `Achievement unlocked: ${a.title}`, text: `+${a.xp} XP`, tone: "ach" }));
    d.missions.forEach((m) => toast({ icon: "🎯", title: "Mission complete", text: `${m.title} · +${m.xp} XP` }));
    const plain = d.notes.reduce((a, n) => a + n.xp, 0);
    if (plain > 0) toast({ icon: "✨", title: `+${plain} XP`, text: d.notes.map((n) => n.label).slice(0, 2).join(" · ") });
    if (d.levelUp) setLevelUp(d.levelUp);
  }, [toast]);

  const flush = useCallback(async () => {
    timer.current = null;
    const events = queue.current.splice(0, 10);
    if (!events.length) return;
    try {
      const res = await fetch("/api/engage", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ events }) });
      if (res.ok) apply(await res.json());
    } catch { /* engagement is decoration; never surface network errors */ }
    if (queue.current.length && !timer.current) timer.current = setTimeout(flush, 500);
  }, [apply]);

  const track = useCallback((kind: EventKind, ref: string) => {
    const k = `${kind}:${ref}`;
    if (seen.current.has(k)) return;
    seen.current.add(k);
    queue.current.push({ kind, ref });
    if (!timer.current) timer.current = setTimeout(flush, 500);
  }, [flush]);

  useEffect(() => {
    fetch("/api/progress", { cache: "no-store" }).then((r) => r.json()).then((j) => { if (j.ok) setProgress(j.progress); }).catch(() => {});
  }, []);

  const value = useMemo(() => ({ progress, track, apply, toast }), [progress, track, apply, toast]);

  return (
    <GameCtx.Provider value={value}>
      {children}
      <div className="toasts" aria-live="polite">
        <AnimatePresence>
          {toasts.map((t) => (
            <motion.div key={t.id} className={`toast${t.tone ? " ach" : ""}`} layout
              initial={reduce ? false : { opacity: 0, x: 40, scale: 0.96 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: 40 }} transition={{ type: "spring", stiffness: 380, damping: 30 }}>
              <span className="ic">{t.icon}</span>
              <div><b>{t.title}</b>{t.text && <span>{t.text}</span>}</div>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
      <AnimatePresence>
        {levelUp && (
          <motion.div className="modal-back" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setLevelUp(null)} role="dialog" aria-modal aria-label="Level up">
            <motion.div className="modal" initial={reduce ? false : { scale: 0.85, y: 20 }} animate={{ scale: 1, y: 0 }} exit={{ scale: 0.95, opacity: 0 }} transition={{ type: "spring", stiffness: 300, damping: 24 }} onClick={(e) => e.stopPropagation()}>
              {!reduce && Array.from({ length: 14 }).map((_, i) => (
                <motion.i key={i} className="sparkle" style={{ left: "50%", top: "38%" }}
                  initial={{ opacity: 1, x: 0, y: 0, scale: 1 }}
                  animate={{ opacity: 0, x: Math.cos((i / 14) * Math.PI * 2) * 150, y: Math.sin((i / 14) * Math.PI * 2) * 110, scale: 0.3 }}
                  transition={{ duration: 1.1, ease: "easeOut" }} />
              ))}
              <div style={{ fontSize: 44 }}>🏆</div>
              <h1 style={{ fontSize: 26, marginTop: 6 }}>Level up</h1>
              <p className="sub" style={{ margin: "6px auto 18px" }}>You reached <b className="accent">{levelUp.to}</b>. XP only reflects how you explore BULLPRINT, never trading results.</p>
              <button className="btn btn-solid" onClick={() => setLevelUp(null)}>Keep exploring</button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </GameCtx.Provider>
  );
}
