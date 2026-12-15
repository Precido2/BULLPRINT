"use client";
import { useState } from "react";

export default function FollowButton({ traderId, initiallyFollowing }: { traderId: number; initiallyFollowing: boolean }) {
  const [following, setFollowing] = useState(initiallyFollowing);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function toggle() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/follow", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ traderId, action: following ? "unfollow" : "follow" }),
      });
      if (!res.ok) throw new Error();
      setFollowing(!following);
    } catch {
      setError("Couldn't update. Try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="follow-wrap">
      <button className={following ? "btn btn-ghost" : "btn btn-solid"} onClick={toggle} disabled={busy}>
        {busy ? "…" : following ? "Following" : "Follow"}
      </button>
      {error && <span className="inline-error">{error}</span>}
    </span>
  );
}
