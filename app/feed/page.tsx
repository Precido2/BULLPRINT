import { loadFeed, followedSet, readFollowerKey } from "@/lib/feed";
import FeedClient from "@/components/FeedClient";
import { Reveal } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function FeedPage() {
  let items: Awaited<ReturnType<typeof loadFeed>> = [];
  let error: string | null = null;
  try { items = await loadFeed({ limit: 60 }); } catch (e) { console.error("feed load failed:", e instanceof Error ? e.message : e); error = "The live feed is unavailable right now. Please refresh in a minute."; }
  const following = [...(await followedSet(readFollowerKey()))];
  return (
    <Reveal>
      {error ? <div className="state error">{error}</div> : <FeedClient initial={items} following={following} serverTime={new Date().toISOString()} />}
    </Reveal>
  );
}
