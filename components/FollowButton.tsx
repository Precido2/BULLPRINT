"use client";
import { motion, useReducedMotion } from "framer-motion";
import { useState } from "react";
import { useGame } from "./GameProvider";

export default function FollowButton({ traderId, initiallyFollowing, size }: { traderId: number; initiallyFollowing: boolean; size?: "sm" }) {
  const reduce = useReducedMotion();
  const { apply, toast } = useGame();
  const [following, setFollowing] = useState(initiallyFollowing);
  const [busy, setBusy] = useState(false);
  const [burst, setBurst] = useState(0);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setBusy(true); setError(null);
    const next = !following;
    try {
      const res = await fetch("/api/follow", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ traderId, action: next ? "follow" : "unfollow" }) });
      if (!res.ok) throw new Error();
      const j = await res.json();
      setFollowing(next);
      if (next) { setBurst((b) => b + 1); toast({ icon: "🐂", title: "Following", text: "You'll get Telegram alerts if Telegram is linked." }); apply(j); }
    } catch { setError("Couldn't update. Try again."); } finally { setBusy(false); }
  }

  return (
    <span className="follow-wrap" style={{ position: "relative" }}>
      <motion.button className={`btn ${size === "sm" ? "btn-sm " : ""}${following ? "" : "btn-solid"}`} onClick={toggle} disabled={busy} whileTap={reduce ? undefined : { scale: 0.93 }} aria-pressed={following}>
        {busy ? "…" : following ? "✓ Following" : "Follow"}
      </motion.button>
      {!reduce && burst > 0 && Array.from({ length: 8 }).map((_, i) => (
        <motion.i key={`${burst}-${i}`} className="sparkle" style={{ left: "50%", top: "50%" }} initial={{ opacity: 1, x: 0, y: 0 }}
          animate={{ opacity: 0, x: Math.cos((i / 8) * 6.283) * 34, y: Math.sin((i / 8) * 6.283) * 26 }} transition={{ duration: 0.6, ease: "easeOut" }} />
      ))}
      {error && <span className="inline-error">{error}</span>}
    </span>
  );
}
