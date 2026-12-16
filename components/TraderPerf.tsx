"use client";
import { useEffect, useMemo, useState } from "react";
import { PerfChart, type PerfPoint } from "./charts";
import { useGame } from "./GameProvider";

export type PerfPos = { t: number; sym: string; dir: "long" | "short"; r1: number | null; r7: number | null; r30: number | null };

export default function TraderPerf({ positions, truncated }: { positions: PerfPos[]; truncated: boolean }) {
  const { track } = useGame();
  const [win, setWin] = useState<"1D" | "7D" | "30D">("7D");
  const [days, setDays] = useState<30 | 90 | 180>(90);
  useEffect(() => { track("perf_view", "perf"); }, [track]);
  const pts = useMemo<PerfPoint[]>(() => {
    const cutoff = Date.now() - days * 86400e3;
    const k = win === "1D" ? "r1" : win === "7D" ? "r7" : "r30";
    return positions.filter((p) => p.t >= cutoff && p[k] !== null).map((p) => ({ t: p.t, r: p[k] as number, sym: p.sym, dir: p.dir }));
  }, [positions, win, days]);
  const sampled = positions.filter((p) => p.t >= Date.now() - days * 86400e3).length;
  return (
    <div>
      <div className="row-between" style={{ marginBottom: 12 }}>
        <div className="seg" role="tablist" aria-label="Evaluation window">{(["1D", "7D", "30D"] as const).map((w) => <button key={w} className={win === w ? "on" : ""} onClick={() => setWin(w)} role="tab" aria-selected={win === w}>{w} return</button>)}</div>
        <div className="seg" role="tablist" aria-label="Opened within">{([30, 90, 180] as const).map((d) => <button key={d} className={days === d ? "on" : ""} onClick={() => setDays(d)} role="tab" aria-selected={days === d}>Last {d}d</button>)}</div>
      </div>
      <PerfChart points={pts} windowLabel={win} />
      <p className="small muted" style={{ marginBottom: 0 }}>Each dot is one position, plotted at its open date with its fixed {win} return after entry. Based on {pts.length} scored of {sampled} positions opened in this range{truncated ? " (history truncated to the most recent 600)" : ""}. Past results do not predict future performance.</p>
    </div>
  );
}
