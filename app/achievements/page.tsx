import { CHALLENGES } from "@/lib/challenges";
import { Reveal } from "@/components/ui";
import { AchievementGrid, MissionsList, XpPanel } from "@/components/GamePanels";
import Challenges from "@/components/Challenges";
import { LEVELS } from "@/lib/game-defs";

export const dynamic = "force-dynamic";

export default function AchievementsPage() {
  const items = CHALLENGES.map((c) => ({ id: c.id, title: c.title, blurb: c.blurb, questions: c.questions.map((q) => ({ q: q.q, options: q.options })) }));
  return (
    <div className="stack">
      <Reveal>
        <h1>Achievements</h1>
        <p className="sub">Progress for exploring BULLPRINT. XP rewards curiosity (following, exploring traders and assets, learning), never trades or returns.</p>
        <div className="card hero"><XpPanel /><div className="row" style={{ marginTop: 14, gap: 8 }}>{LEVELS.map((l) => <span key={l.name} className="pill outline" title={`${l.min} XP`}>{l.name} · {l.min}</span>)}</div></div>
      </Reveal>
      <Reveal delay={0.05}><h2>Daily missions</h2><MissionsList /></Reveal>
      <Reveal delay={0.1}><h2>Achievements</h2><AchievementGrid /></Reveal>
      <Reveal delay={0.15}><h2>Intelligence challenges</h2><Challenges items={items} /></Reveal>
      <p className="small muted">Your progress is tied to this browser (or your linked Telegram chat) and stored on BULLPRINT&apos;s server.</p>
    </div>
  );
}
