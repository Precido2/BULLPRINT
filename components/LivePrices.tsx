"use client";
// Live Hyperliquid mid prices. One shared WebSocket subscription (allMids) feeds every component, updates are
// throttled to 1/s, the socket sleeps while the tab is hidden, and /api/market/prices polling takes over when
// the socket cannot connect. All values are market prices from Hyperliquid, nothing else.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

type Status = "connecting" | "live" | "polling" | "offline";
type Ctx = { mids: Record<string, number>; status: Status; updatedAt: number | null };
const LiveCtx = createContext<Ctx>({ mids: {}, status: "connecting", updatedAt: null });
const WS_URL = "wss://api.hyperliquid.xyz/ws";

export function LivePricesProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Ctx>({ mids: {}, status: "connecting", updatedAt: null });
  const buf = useRef<Record<string, number> | null>(null);

  useEffect(() => {
    let ws: WebSocket | null = null;
    let retry = 1000;
    let closed = false;
    let poll: ReturnType<typeof setInterval> | null = null;
    let sleepTimer: ReturnType<typeof setTimeout> | null = null;
    let failures = 0;

    const push = (mids: Record<string, number>, status: Status) => { buf.current = mids; setState((s) => ({ ...s, status })); };
    const startPolling = () => {
      if (poll) return;
      const run = async () => {
        try {
          const r = await fetch("/api/market/prices", { cache: "no-store" });
          const j = await r.json();
          if (j.ok) push(j.mids, "polling"); else setState((s) => ({ ...s, status: "offline" }));
        } catch { setState((s) => ({ ...s, status: "offline" })); }
      };
      run();
      poll = setInterval(run, 15000);
    };
    const stopPolling = () => { if (poll) { clearInterval(poll); poll = null; } };

    const connect = () => {
      if (closed || ws) return;
      try { ws = new WebSocket(WS_URL); } catch { failures++; startPolling(); return; }
      ws.onopen = () => { failures = 0; retry = 1000; stopPolling(); ws?.send(JSON.stringify({ method: "subscribe", subscription: { type: "allMids" } })); };
      ws.onmessage = (ev) => {
        try {
          const msg = JSON.parse(ev.data as string) as { channel?: string; data?: { mids?: Record<string, string> } };
          if (msg.channel !== "allMids" || !msg.data?.mids) return;
          const next: Record<string, number> = { ...(buf.current ?? {}) };
          for (const [k, v] of Object.entries(msg.data.mids)) { const n = Number(v); if (Number.isFinite(n) && !k.startsWith("@")) next[k] = n; }
          buf.current = next;
          setState((s) => (s.status === "live" ? s : { ...s, status: "live" }));
        } catch { /* ignore malformed frames */ }
      };
      ws.onclose = () => {
        ws = null;
        if (closed) return;
        failures++;
        if (failures >= 2) startPolling();
        setTimeout(connect, retry);
        retry = Math.min(retry * 2, 30000);
      };
      ws.onerror = () => ws?.close();
    };

    const onVis = () => {
      if (document.hidden) {
        sleepTimer = setTimeout(() => { ws?.close(); stopPolling(); closed = true; }, 30000);
      } else {
        if (sleepTimer) clearTimeout(sleepTimer);
        if (closed) { closed = false; failures = 0; connect(); }
      }
    };
    document.addEventListener("visibilitychange", onVis);
    connect();
    const flush = setInterval(() => { if (buf.current) { const m = buf.current; setState((s) => ({ ...s, mids: m, updatedAt: Date.now() })); buf.current = null; } }, 1000);
    return () => { closed = true; ws?.close(); stopPolling(); clearInterval(flush); document.removeEventListener("visibilitychange", onVis); if (sleepTimer) clearTimeout(sleepTimer); };
  }, []);

  const value = useMemo(() => state, [state]);
  return <LiveCtx.Provider value={value}>{children}</LiveCtx.Provider>;
}

export const useLive = () => useContext(LiveCtx);
export const useLivePrice = (coin: string | null | undefined): number | null => {
  const { mids } = useLive();
  return coin ? mids[coin] ?? null : null;
};

export function fmtLivePrice(n: number): string {
  return n >= 1000 ? n.toLocaleString("en-US", { maximumFractionDigits: 2 }) : n >= 1 ? n.toFixed(3) : n.toPrecision(4);
}

export function LiveStatus() {
  const { status, mids } = useLive();
  const label = status === "live" ? "Live" : status === "polling" ? "Polling" : status === "connecting" ? "Connecting" : "Offline";
  const cls = status === "live" ? "live" : status === "offline" ? "offline" : "delayed";
  return (
    <span className="pill outline" title="Hyperliquid market data connection">
      <span className={`dot ${cls}`} />{label}
      {mids.BTC !== undefined && <span className="mono" style={{ color: "var(--text-2)" }}>BTC {fmtLivePrice(mids.BTC)}</span>}
    </span>
  );
}
