"use client";
import { useState } from "react";

const PRESETS = [
  "/api/v1/feed?limit=5&direction=long",
  "/api/v1/traders?limit=5",
  "/api/v1/leaderboard?metric=win_rate&window=30D&limit=5",
  "/api/v1/markets?sort=volume&limit=5",
  "/api/v1/markets/BTC",
  "/api/v1/positioning?limit=5",
];

export default function ApiTester() {
  const [path, setPath] = useState(PRESETS[0]);
  const [out, setOut] = useState<string>("");
  const [meta, setMeta] = useState<string>("");
  const [busy, setBusy] = useState(false);

  async function run() {
    setBusy(true); setOut(""); setMeta("");
    const t0 = performance.now();
    try {
      const res = await fetch(path.startsWith("/") ? path : `/${path}`);
      const text = await res.text();
      let pretty = text;
      try { pretty = JSON.stringify(JSON.parse(text), null, 2); } catch { /* not JSON */ }
      setOut(pretty.length > 12000 ? pretty.slice(0, 12000) + "\n…truncated in this preview" : pretty);
      setMeta(`${res.status} ${res.statusText || ""} · ${Math.round(performance.now() - t0)} ms · ${res.headers.get("x-ratelimit-remaining") ?? "?"} requests left this minute`);
    } catch {
      setOut("Network error. Check your connection and try again.");
    } finally { setBusy(false); }
  }

  return (
    <div className="apitest">
      <div className="apitest-row">
        <select className="input" value={PRESETS.includes(path) ? path : ""} onChange={(e) => e.target.value && setPath(e.target.value)} aria-label="Example request">
          <option value="">Custom request</option>
          {PRESETS.map((p) => <option key={p} value={p}>{p}</option>)}
        </select>
      </div>
      <div className="apitest-row">
        <span className="pill lime">GET</span>
        <input className="input" value={path} onChange={(e) => setPath(e.target.value)} onKeyDown={(e) => e.key === "Enter" && !busy && run()} spellCheck={false} aria-label="Request path" />
        <button className="btn btn-solid" onClick={run} disabled={busy}>{busy ? "Running" : "Send request"}</button>
      </div>
      {meta && <p className="small muted apitest-meta">{meta}</p>}
      <pre className="codeblock apitest-out" aria-live="polite">{out || "Press Send request to see the response here."}</pre>
    </div>
  );
}
