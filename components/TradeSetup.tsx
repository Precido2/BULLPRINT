"use client";
// Turns a call into a risk-sized trade ticket. It never places orders: the user confirms on Hyperliquid.
import { useState } from "react";
import { AssetLogo } from "./ui";
import { fmtPct, fmtPrice } from "@/lib/text";
import type { FeedItem } from "@/lib/feed";

export default function TradeSetup({ g, onClose }: { g: FeedItem; onClose: () => void }) {
  const live = g.events.find((e) => g.market[e.id] && (e.type === "open" || e.type === "increase"));
  const [account, setAccount] = useState("100");
  const [risk, setRisk] = useState("1");
  const [stop, setStop] = useState("5");
  const [copied, setCopied] = useState(false);
  if (!live) return null;
  const mk = g.market[live.id];
  const long = live.direction === "long";
  const a = Number(account), r = Number(risk) / 100, s = Number(stop) / 100;
  const valid = a > 0 && r > 0 && r <= 1 && s > 0 && s < 1;
  const size = valid ? (a * r) / s : 0;
  const sl = mk.current * (long ? 1 - s : 1 + s);
  const tp = mk.current * (long ? 1 + 2 * s : 1 - 2 * s);
  const moved = long ? mk.changePct : -mk.changePct;
  const ticket = `${mk.coin} ${long ? "LONG" : "SHORT"}\nPrice ~${fmtPrice(mk.current)}\nSize $${size.toFixed(2)} (${(size / mk.current).toPrecision(4)} ${mk.coin})\nStop loss ${fmtPrice(sl)}\nTake profit ${fmtPrice(tp)}`;
  const field = (label: string, v: string, set: (x: string) => void) => (
    <label>{label}<input className="input" inputMode="decimal" value={v} onChange={(e) => { set(e.target.value); setCopied(false); }} /></label>
  );

  return (
    <div className="modal-back story-back" onClick={onClose} role="dialog" aria-modal aria-label={`Trade setup for ${mk.coin}`}>
      <div className="story ticket" onClick={(e) => e.stopPropagation()}>
        <h3><AssetLogo symbol={mk.coin} url={live.asset.logoUrl} /> {mk.coin} <span className={`pill ${live.direction}`}>{long ? "▲ LONG" : "▼ SHORT"}</span></h3>
        <p className={moved > 3 ? "warnline" : "small"}>Price is {fmtPct(mk.changePct, 2)} from the call.{moved > 3 ? " Much of the move may be gone, so you would be entering late." : ""}</p>
        <div className="fields">{field("Account $", account, setAccount)}{field("Risk %", risk, setRisk)}{field("Stop %", stop, setStop)}</div>
        {valid ? (
          <>
            <pre className="mono">{ticket}</pre>
            <p className="small">If the stop fills at its price you lose about ${(a * r).toFixed(2)}. Fees and slippage add to that.{size > a ? ` Needs at least ${(size / a).toFixed(1)}x leverage.` : ""}</p>
            <a className="btn" href={`https://app.hyperliquid.xyz/trade/${encodeURIComponent(mk.coin)}`} target="_blank" rel="noopener noreferrer"
              onClick={() => { navigator.clipboard?.writeText(ticket).then(() => setCopied(true)).catch(() => {}); }}>Copy setup &amp; open Hyperliquid ↗</a>
          </>
        ) : <p className="warnline">Enter an account size, a risk from 0 to 100% and a stop under 100%.</p>}
        {copied && <p className="small" role="status">Copied. Enter these values on Hyperliquid and confirm there.</p>}
        <p className="small">Not financial advice. BULLPRINT places no orders and never touches your funds.</p>
        <button className="btn" onClick={onClose}>Close</button>
      </div>
    </div>
  );
}
