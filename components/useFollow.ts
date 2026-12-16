"use client";
import { useEffect, useState } from "react";
import { useGame } from "./GameProvider";

/** Follow state for a set of traders, saved through /api/follow. */
export function useFollow(initial: number[]) {
  const { apply, toast } = useGame();
  const [following, setFollowing] = useState(() => new Set(initial));
  const [busy, setBusy] = useState<number | null>(null);

  // Every post and button on the page hears about a change, whichever one made it.
  useEffect(() => {
    const on = (e: Event) => {
      const { id, follow } = (e as CustomEvent<{ id: number; follow: boolean }>).detail;
      setFollowing((s) => { if (s.has(id) === follow) return s; const n = new Set(s); if (follow) n.add(id); else n.delete(id); return n; });
    };
    window.addEventListener("bp:follow", on);
    return () => window.removeEventListener("bp:follow", on);
  }, []);

  async function toggle(traderId: number) {
    const next = !following.has(traderId);
    setBusy(traderId);
    try {
      const res = await fetch("/api/follow", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ traderId, action: next ? "follow" : "unfollow" }) });
      if (!res.ok) throw new Error();
      const j = await res.json();
      window.dispatchEvent(new CustomEvent("bp:follow", { detail: { id: traderId, follow: next } }));
      if (next) { toast({ icon: "🐂", title: "Following", text: "You'll get Telegram alerts if Telegram is linked." }); apply(j); }
    } catch { toast({ icon: "⚠️", title: "Couldn't update. Try again." }); } finally { setBusy(null); }
  }

  return { following, setFollowing, busy, toggle };
}
