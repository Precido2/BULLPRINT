"use client";
import { useEffect, useState } from "react";
import { useGame } from "./GameProvider";
import { TimeAgo } from "./ui";

type Status = { centaurIngest?: { lastSuccessAt: string | null; error: string | null; rateLimitedForSec: number }; hyperliquid?: { ok: boolean; fetchedAt: string | null; stale: boolean; markets: number } };

export default function SettingsClient({ linked, muted: m0 }: { linked: boolean; muted: boolean }) {
  const { toast } = useGame();
  const [muted, setMuted] = useState(m0);
  const [st, setSt] = useState<Status | null>(null);
  useEffect(() => { fetch("/api/status", { cache: "no-store" }).then((r) => r.json()).then(setSt).catch(() => setSt({})); }, []);
  async function toggle() {
    const next = !muted;
    const r = await fetch("/api/settings", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ muted: next }) });
    if (r.ok) { setMuted(next); toast({ icon: next ? "🔕" : "🔔", title: next ? "Telegram alerts paused" : "Telegram alerts resumed" }); } else toast({ icon: "⚠️", title: "Couldn't update alerts" });
  }
  return (
    <div className="stack">
      <div className="card"><h2>Telegram alerts</h2>
        {linked ? (<div className="row-between"><div><b>{muted ? "Paused" : "Active"}</b><div className="small muted">Alerts fire once per trader open you follow. Duplicates are prevented by the database.</div></div><button className={`btn ${muted ? "btn-solid" : ""}`} onClick={toggle}>{muted ? "Resume alerts" : "Pause alerts"}</button></div>)
          : <div className="muted">Telegram is not linked. Link it from the Following page to manage alerts here.</div>}
      </div>
      <div className="card"><h2>Data sources</h2>
        <div className="stack" style={{ gap: 10 }}>
          <div className="row-between"><span>Centaur (trader calls)</span><span className="small muted">{st === null ? "checking…" : st.centaurIngest?.lastSuccessAt ? <>last ingest <TimeAgo iso={st.centaurIngest.lastSuccessAt} />{st.centaurIngest.rateLimitedForSec > 0 && " · rate limited"}</> : "no successful ingest yet"}</span></div>
          <div className="row-between"><span>Hyperliquid (market data)</span><span className="small muted">{st === null ? "checking…" : st.hyperliquid?.ok ? <><span className="dot live" /> {st.hyperliquid.markets} markets{st.hyperliquid.stale ? " · cached" : ""}</> : <><span className="dot offline" /> unavailable</>}</span></div>
        </div>
        <p className="small muted" style={{ marginBottom: 0 }}>Centaur positions and Hyperliquid prices are separate datasets. Hyperliquid never verifies a Centaur trader&apos;s position.</p>
      </div>
      <div className="card"><h2>Motion & accessibility</h2><p className="small muted" style={{ margin: 0 }}>BULLPRINT follows your system&apos;s &quot;reduce motion&quot; setting automatically: animations, counters and celebrations are disabled when it is on.</p></div>
    </div>
  );
}
