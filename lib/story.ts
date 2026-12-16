// Turns live signal data into sentences. The situation picks the angle; the day and asset pick the wording.
type Dir = string;
type Duel = { assetId: number; gap: number | null; smart: { direction: Dir; longs: number; shorts: number }; crowd: { direction: Dir; longs: number; shorts: number } };

const day = () => Math.floor(Date.now() / 86_400_000);
export const pick = <T,>(options: T[], seed: number): T => options[(day() + seed) % options.length];

const sided = (d: Dir) => d === "long" || d === "short";
const bet = (d: Dir) => (d === "long" ? "a rise" : "a fall");

export type Scene = "clash" | "proSit" | "crowdSit" | "wide" | "agree" | "undecided";
export function sceneOf(r: Duel): Scene {
  const s = r.smart.direction, c = r.crowd.direction;
  if (sided(s) && sided(c) && s !== c) return "clash";
  if (!sided(s) && !sided(c)) return "undecided";
  if (!sided(s)) return "proSit";
  if (!sided(c)) return "crowdSit";
  return (r.gap ?? 0) >= 25 ? "wide" : "agree";
}
const DRAMA: Record<Scene, number> = { clash: 5, proSit: 4, crowdSit: 3, wide: 2, agree: 1, undecided: 0 };
export const byDrama = <T extends Duel>(rows: T[]) => [...rows].sort((a, b) => DRAMA[sceneOf(b)] - DRAMA[sceneOf(a)] || (b.gap ?? 0) - (a.gap ?? 0));

export function headline(r: Duel | undefined, sym: string): string {
  if (!r) return pick(["A quiet day on the trading floor", "Not much stirring today"], 0);
  const h: Record<Scene, string[]> = {
    clash: [`The pros and the crowd are at war over ${sym}`, `${sym}: somebody here is going to be wrong`, `Top traders break from the pack on ${sym}`],
    proSit: [`The crowd has picked a side on ${sym}. The pros haven’t`, `${sym} has the crowd excited and the pros waiting`],
    crowdSit: [`The pros have made up their minds on ${sym}`, `While the crowd argues, top traders move on ${sym}`],
    wide: [`Everyone agrees on ${sym}, but the pros mean it more`, `${sym}: same direction, very different conviction`],
    agree: [`A rare truce: pros and crowd line up on ${sym}`, `No fight today, ${sym} has everyone nodding`],
    undecided: [`${sym} has the whole room scratching its head`, `Nobody can make up their mind about ${sym}`],
  };
  return pick(h[sceneOf(r)], r.assetId);
}

export function duelLine(r: Duel): string {
  const s = r.smart, c = r.crowd;
  const count = `Pros: ${s.longs} long, ${s.shorts} short. Crowd: ${c.longs} long, ${c.shorts} short.`;
  const lines: Record<Scene, string[]> = {
    clash: [`The pros expect ${bet(s.direction)} while the crowd expects ${bet(c.direction)}.`, `Head-on collision: top traders are ${s.direction}, everyone else is ${c.direction}.`],
    proSit: [`The crowd is ${c.direction}, but top traders are not convinced either way.`, `Lots of crowd confidence here. The pros are still on the fence.`],
    crowdSit: [`Top traders lean ${s.direction} while the crowd dithers.`, `The pros expect ${bet(s.direction)}. The crowd can’t decide.`],
    wide: [`Both sides are ${s.direction}, but by very different margins.`, `They agree on ${s.direction}, not on how strongly.`],
    agree: [`Pros and crowd are both ${s.direction}. Comfortable, maybe too comfortable.`, `Everyone is on the ${s.direction} side here.`],
    undecided: [`Neither camp has a clear view.`, `A coin toss for both camps right now.`],
  };
  return `${pick(lines[sceneOf(r)], r.assetId)} ${count}`;
}

export function birdLine(n: number, dir: Dir, move: number | null, seed: number): string {
  const who = n === 1 ? "A lone trader" : `Just ${n} traders`;
  const size = move === null ? null : Math.abs(move);
  if (size === null) return `${who} got in ${dir}. The price change isn’t available.`;
  if (size >= 30) return pick([`${who} went ${dir}, and it has run a long way since.`, `This one took off: ${who.toLowerCase()} caught it ${dir}.`], seed);
  return pick([`${who} went ${dir} and the price is starting to agree.`, `Quietly working: ${who.toLowerCase()} on the ${dir} side.`], seed);
}

export function crowdLine(n: number, dir: Dir, ret: number | null, fade: Dir, seed: number): string {
  const who = `${n} trader${n === 1 ? "" : "s"}`;
  if (ret === null) return `${who} share the ${dir} side. Their return isn’t available.`;
  if (ret > 0) return pick([`${who} are ${dir} and smiling. A ${fade} here means standing in front of a winning crowd.`, `The ${dir} party of ${who} is in profit, so far.`], seed);
  if (ret < 0) return pick([`${who} are ${dir} and hurting. Faders are watching for them to give up.`, `A packed ${dir} trade that is under water: ${who} are waiting it out.`], seed);
  return `${who} are ${dir} and exactly flat.`;
}
