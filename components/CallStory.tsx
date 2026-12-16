"use client";
// "Bull explains": a marker writes one call out on a whiteboard. What plays on the canvas is what downloads.
// A step only ends once its drawing is done AND the voice has finished its sentence.
import "@fontsource/permanent-marker";
import { useEffect, useRef, useState } from "react";
import { explainEvent } from "./CallExplain";
import { fmtPct, fmtPrice } from "@/lib/text";
import { LOCAL_COINS } from "@/lib/coins";
import type { FeedItem } from "@/lib/feed";

const W = 720, H = 900, FONT = '"Permanent Marker", "Comic Sans MS", cursive';
const INK = "#16181d", BLUE = "#1d4ed8", GREEN = "#0a8f4f", RED = "#d12b45";
type Pt = [number, number];
type Op =
  | { s: string; x: number; y: number; size: number; color?: string; max?: number }
  | { pts: Pt[]; color?: string; width?: number; dash?: boolean }
  | { img: HTMLImageElement; x: number; y: number; d: number };
type Step = { say: string; ops: Op[] };

const loadImg = (src: string) => new Promise<HTMLImageElement | null>((done) => {
  const i = new Image();
  i.crossOrigin = "anonymous"; // a blocked remote logo fails to load instead of tainting the canvas
  i.onload = () => done(i);
  i.onerror = () => done(null);
  i.src = src;
});
// Slightly wobbly strokes so they look hand drawn.
const stroke = (a: Pt, b: Pt): Pt[] => Array.from({ length: 25 }, (_, i) => {
  const t = i / 24;
  return [a[0] + (b[0] - a[0]) * t + Math.sin(t * 9) * 1.2, a[1] + (b[1] - a[1]) * t + Math.sin(t * 7 + a[0]) * 2];
});
const ring = (x: number, y: number, rx: number, ry: number): Pt[] => Array.from({ length: 60 }, (_, i) => {
  const a = -2.6 + (i / 59) * 6.9, k = 1 + i / 900;
  return [x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k];
});

type Assets = { coin: HTMLImageElement | null; bull: HTMLImageElement | null; closes: number[] };

function script(g: FeedItem, a: Assets): Step[] {
  const ev = g.events[0], mk = g.market[ev.id], sym = ev.asset.symbol.toUpperCase();
  const long = ev.direction === "long", move = mk?.changePct ?? null;
  const good = move === null ? null : long ? move >= 0 : move <= 0;
  const side = long ? GREEN : RED, result = good === false ? RED : GREEN;

  const chart: Op[] = [{ pts: stroke([60, 390], [60, 575]) }, { pts: stroke([60, 575], [660, 575]) }];
  if (a.closes.length > 1) {
    const all = ev.price === null ? a.closes : [...a.closes, ev.price];
    const lo = Math.min(...all), span = Math.max(...all) - lo || 1;
    const y = (v: number) => 560 - ((v - lo) / span) * 150;
    chart.push({ pts: a.closes.map((v, i): Pt => [66 + (i / (a.closes.length - 1)) * 580, y(v)]), color: BLUE });
    if (ev.price !== null) chart.push({ pts: stroke([60, y(ev.price)], [660, y(ev.price)]), color: side, width: 3, dash: true },
      { s: "the call", x: 560, y: y(ev.price) - 10, size: 24, color: side });
  } else chart.push({ s: "no chart data for this one", x: 130, y: 490, size: 30 });

  return [
    { say: `${g.trader.name} just made a call. Let me break it down.`, ops: [
      { s: `${g.trader.name}'s call`, x: 44, y: 90, size: 46, max: 560 }, { pts: stroke([44, 112], [500, 108]), color: BLUE },
      ...(a.bull ? [{ img: a.bull, x: 628, y: 38, d: 62 }] : [])] },
    { say: `They went ${ev.direction} on ${sym}.`, ops: [
      { pts: ring(104, 195, 62, 62) }, ...(a.coin ? [{ img: a.coin, x: 58, y: 149, d: 92 }] : []),
      { s: `$${sym}`, x: 195, y: 215, size: 58, max: 230 }, { s: long ? "LONG" : "SHORT", x: 455, y: 215, size: 54, color: side },
      { pts: stroke([650, long ? 225 : 165], [650, long ? 165 : 225]), color: side },
      { pts: [...stroke([630, long ? 190 : 200], [650, long ? 165 : 225]), ...stroke([650, long ? 165 : 225], [670, long ? 190 : 200])], color: side }] },
    { say: explainEvent(ev, null), ops: [
      { s: ev.price === null ? "Entry: not recorded" : `Entry: ${fmtPrice(ev.price)}`, x: 50, y: 305, size: 38, max: 620 },
      { s: `${long ? "long" : "short"} = betting price goes ${long ? "UP" : "DOWN"}`, x: 50, y: 355, size: 30, color: BLUE, max: 620 }] },
    { say: a.closes.length > 1 ? `This is ${sym} over the last seven days, and the dotted line is the call.` : `I have no price chart for ${sym}.`, ops: chart },
    { say: move === null ? "There is no live price to compare yet." : `The market is now ${fmtPct(move, 2)} from the call, which is ${good ? "in favour of" : "against"} this ${ev.direction}.`, ops: move === null
      ? [{ s: "no live price yet", x: 60, y: 645, size: 40 }]
      : [{ s: fmtPct(move, 2), x: 80, y: 648, size: 50, color: result, max: 190 }, { pts: ring(172, 630, 125, 42), color: result },
         { s: good ? "going their way" : "going against them", x: 330, y: 645, size: 34, color: result, max: 340 }] },
    { say: "Check it yourself before you trade.", ops: [
      { s: "Check it before you trade!", x: 90, y: 705, size: 34, max: 540 }, { pts: stroke([90, 724], [590, 718]), color: RED }] },
  ];
}

export default function CallStory({ g: latest, onClose }: { g: FeedItem; onClose: () => void }) {
  const [g] = useState(latest); // frozen at open, so a feed refresh cannot restart the video mid-sentence
  const canvas = useRef<HTMLCanvasElement>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const utter = useRef<SpeechSynthesisUtterance | null>(null); // held so the browser cannot drop its end event
  const voiceRef = useRef(true);
  const [voice, setVoice] = useState(true);
  const [run, setRun] = useState(0);
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState("");
  const [assets, setAssets] = useState<Assets | null>(null);
  const ev = g.events[0];
  const sym = ev ? ev.asset.symbol.toUpperCase() : "";

  // Everything loads before the first stroke, so nothing restarts playback later.
  useEffect(() => {
    if (!ev) return;
    let live = true;
    const mk = g.market[ev.id];
    const candles = mk
      ? fetch(`/api/market/candles?coin=${encodeURIComponent(mk.coin)}&range=7D`, { signal: AbortSignal.timeout(5000) })
        .then((r) => r.json()).then((d) => (d.ok ? d.candles.map((c: { c: number | null }) => c.c).filter((n: number | null) => n !== null) : []))
        .catch(() => [])
      : Promise.resolve([]);
    (async () => {
      const local = LOCAL_COINS.has(sym) ? await loadImg(`/coins/${sym}.svg`) : null;
      const coin = local ?? (ev.asset.logoUrl ? await loadImg(ev.asset.logoUrl) : null);
      const [bull, closes] = await Promise.all([loadImg("/logo.svg"), candles, document.fonts.load(`40px ${FONT}`).catch(() => [])]);
      if (live) setAssets({ coin, bull, closes });
    })();
    return () => { live = false; };
  }, [g, ev, sym]);

  useEffect(() => {
    const esc = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", esc);
    return () => window.removeEventListener("keydown", esc);
  }, [onClose]);

  useEffect(() => () => {
    const r = rec.current;
    if (r) { r.onstop = null; if (r.state !== "inactive") r.stop(); }
  }, []);

  useEffect(() => {
    const c = canvas.current?.getContext("2d");
    if (!c || !assets) return;
    const steps = script(g, assets);
    const synth = window.speechSynthesis;
    let id = 0, n = -1, began = 0, drawMs = 0, spoken = true, doneAt = 0;

    const weight = (o: Op) => ("s" in o ? o.s.length * 2 : "pts" in o ? 14 : 6);
    const pen = (x: number, y: number, color: string) => {
      c.save(); c.translate(x, y); c.rotate(0.65);
      c.fillStyle = color; c.beginPath(); c.moveTo(0, 0); c.lineTo(-8, -18); c.lineTo(8, -18); c.fill();
      c.fillStyle = "#2b2f38"; c.beginPath(); c.roundRect(-14, -112, 28, 94, 9); c.fill();
      c.fillStyle = color; c.fillRect(-14, -66, 28, 26); c.restore();
    };
    const paint = (o: Op, p: number): [number, number, string] => {
      const color = ("color" in o && o.color) || INK;
      if ("img" in o) { c.globalAlpha = p; c.drawImage(o.img, o.x, o.y, o.d, o.d); c.globalAlpha = 1; return [o.x + o.d * p, o.y + o.d / 2, INK]; }
      if ("s" in o) {
        c.font = `${o.size}px ${FONT}`;
        const full = c.measureText(o.s).width, w = Math.min(full, o.max ?? W - o.x - 30);
        c.save(); c.beginPath(); c.rect(o.x - 4, o.y - o.size * 1.2, w * p + 4, o.size * 1.7); c.clip();
        c.fillStyle = color; c.textAlign = "left"; c.fillText(o.s, o.x, o.y, w); c.restore();
        return [o.x + w * p, o.y - o.size * 0.3 + Math.sin(p * o.s.length * 6) * o.size * 0.22, color];
      }
      const upto = Math.max(1, Math.ceil((o.pts.length - 1) * p));
      c.strokeStyle = color; c.lineWidth = o.width ?? 5; c.lineCap = "round"; c.lineJoin = "round";
      c.setLineDash(o.dash ? [12, 11] : []); c.beginPath();
      o.pts.slice(0, upto + 1).forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
      c.stroke(); c.setLineDash([]);
      return [o.pts[upto][0], o.pts[upto][1], color];
    };

    const next = (now: number) => {
      n += 1; began = now;
      const step = steps[n];
      drawMs = Math.min(4200, Math.max(1600, step.ops.reduce((t, o) => t + weight(o), 0) * 45));
      spoken = true;
      if (voiceRef.current && synth) {
        spoken = false;
        const u = new SpeechSynthesisUtterance(step.say.replace(/\$(?=[A-Z])/g, ""));
        u.rate = 0.95;
        u.onend = u.onerror = () => { if (utter.current === u) spoken = true; };
        utter.current = u; synth.speak(u);
      }
    };

    const frame = (now: number) => {
      if (n < 0) next(now);
      const step = steps[n], t = now - began;
      const words = step.say.split(" ").length;
      // Fallback for browsers that never report the end: only once nothing is being spoken.
      if (!spoken && synth && !synth.speaking && !synth.pending && t > words * 450 + 1500) spoken = true;
      const readMs = voiceRef.current ? 0 : words * 300 + 600;
      const finished = t > Math.max(drawMs, readMs) + 350 && spoken;

      c.fillStyle = "#05070b"; c.fillRect(0, 0, W, H);
      c.fillStyle = "#fbfbf7"; c.beginPath(); c.roundRect(14, 14, W - 28, 725, 22); c.fill();
      for (let i = 0; i < n; i++) steps[i].ops.forEach((o) => paint(o, 1));
      const total = step.ops.reduce((s, o) => s + weight(o), 0);
      let at = Math.min(1, t / drawMs) * total, tip: [number, number, string] | null = null;
      for (const o of step.ops) {
        if (at <= 0) break;
        const p = Math.min(1, at / weight(o));
        const pos = paint(o, p);
        if (p < 1) tip = pos;
        at -= weight(o);
      }
      if (tip) pen(...tip);

      c.fillStyle = "#ffffff14"; c.beginPath(); c.roundRect(14, 752, W - 28, 134, 22); c.fill();
      c.font = "500 24px system-ui, sans-serif"; c.fillStyle = "#eef1f6"; c.textAlign = "center";
      const lines = [""];
      for (const w of step.say.split(" ")) {
        const joined = `${lines[lines.length - 1]} ${w}`.trim();
        if (c.measureText(joined).width > W - 90) lines.push(w); else lines[lines.length - 1] = joined;
      }
      lines.slice(0, 4).forEach((l, i) => c.fillText(l, W / 2, 784 + i * 30));

      if (finished && n < steps.length - 1) next(now);
      else if (finished) {
        doneAt ||= now;
        if (now - doneAt > 1500) { if (rec.current?.state === "recording") rec.current.stop(); return; }
      }
      id = requestAnimationFrame(frame);
    };
    synth?.cancel();
    id = requestAnimationFrame(frame);
    return () => { cancelAnimationFrame(id); utter.current = null; synth?.cancel(); };
  }, [run, assets, g]);

  const speakOn = (on: boolean) => {
    voiceRef.current = on; setVoice(on);
    if (on) window.speechSynthesis?.speak(new SpeechSynthesisUtterance("")); // unlocks speech on iOS from a tap
  };

  function save() {
    const el = canvas.current;
    const type = typeof MediaRecorder === "undefined" ? undefined : ["video/mp4", "video/webm;codecs=vp9", "video/webm"].find((m) => MediaRecorder.isTypeSupported(m));
    if (!el?.captureStream || !type) return setNote("This browser cannot record video. Screen-record instead.");
    const chunks: Blob[] = [];
    const r = new MediaRecorder(el.captureStream(30), { mimeType: type, videoBitsPerSecond: 5_000_000 });
    r.ondataavailable = (e) => chunks.push(e.data);
    r.onstop = () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob(chunks, { type }));
      a.download = `bullprint-${sym}-${ev.direction}.${type.includes("mp4") ? "mp4" : "webm"}`;
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      setSaving(false); setNote("Video saved without voice. For voice, screen-record with device audio on.");
    };
    speakOn(false);
    rec.current = r; setSaving(true); setNote("Recording. Keep this tab open until it downloads.");
    r.start(); setRun((n) => n + 1);
  }

  if (!ev) return null;
  return (
    <div className="modal-back story-back" onClick={onClose} role="dialog" aria-modal aria-label={`Bull explains the ${sym} call`}>
      <div className="story" onClick={(e) => e.stopPropagation()}>
        <canvas ref={canvas} width={W} height={H} className="story-video" aria-label={explainEvent(ev, g.market[ev.id]?.changePct)} />
        <div className="story-ctrl">
          <button className="btn" disabled={saving || !assets} onClick={() => { if (voice) speakOn(true); setRun((n) => n + 1); }}>Replay</button>
          <button className="btn" disabled={saving || !assets} aria-pressed={voice} onClick={() => { speakOn(!voice); setRun((n) => n + 1); }}>{voice ? "Voice on" : "Voice off"}</button>
          <button className="btn" disabled={saving || !assets} onClick={save}>{saving ? "Recording…" : "Save video"}</button>
          <button className="btn" onClick={onClose}>Close</button>
        </div>
        {note && <p className="small" role="status">{note}</p>}
      </div>
    </div>
  );
}
