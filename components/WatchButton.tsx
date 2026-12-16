"use client";
import { useState } from "react";
import { useGame } from "./GameProvider";
import Icon from "./icons";

export default function WatchButton({ assetId, initially, small }: { assetId: number; initially: boolean; small?: boolean }) {
  const { apply, toast } = useGame();
  const [on, setOn] = useState(initially);
  const [busy, setBusy] = useState(false);
  async function toggle(e: React.MouseEvent) {
    e.preventDefault(); e.stopPropagation();
    setBusy(true);
    try {
      const res = await fetch("/api/watchlist", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ assetId, action: on ? "remove" : "add" }) });
      if (!res.ok) throw new Error();
      const j = await res.json();
      setOn(!on);
      if (!on) { toast({ icon: "⭐", title: "Added to watchlist" }); apply(j); }
    } catch { toast({ icon: "⚠️", title: "Couldn't update watchlist" }); } finally { setBusy(false); }
  }
  return (
    <button className={`btn ${small ? "btn-sm btn-icon" : ""}${on ? "" : ""}`} onClick={toggle} disabled={busy} aria-pressed={on} aria-label={on ? "Remove from watchlist" : "Add to watchlist"} style={on ? { color: "var(--lime)", borderColor: "rgba(198,255,61,.5)" } : undefined}>
      <span style={{ width: 16, height: 16, display: "inline-block" }}><Icon name="star" filled={on} /></span>{!small && (on ? "Watching" : "Watch")}
    </button>
  );
}
