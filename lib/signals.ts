// Cached loaders for Centaur Position Intelligence and Theses. Each returns null when the key lacks the scope or
// the upstream is down, so the Signals page can hide a panel instead of failing. Cached 5 minutes in Supabase so
// page views never multiply requests against the key's hourly allowance; webhooks clear the `c:sig:` keys.
import * as C from "./centaur";
import { cachedOrNull } from "./data-cache";
import { assetDirectory, type AssetLite } from "./trader-intelligence";

const opts = { persist: true, provider: "centaur" } as const;
const TTL = 300;

export const cachedSmartMoney = () => cachedOrNull("c:sig:smart", TTL, () => C.fetchSmartMoney(20), opts);
export const cachedCrowdFade = () => cachedOrNull("c:sig:fade", TTL, () => C.fetchCrowdFade(20), opts);
export const cachedEarly = (d: 1 | 7 | 30 = 7) => cachedOrNull(`c:sig:early:${d}`, TTL, () => C.fetchEarlyOpportunities({ windowDays: d, limit: 20 }), opts);
export const cachedTheses = () => cachedOrNull("c:sig:theses", 600, () => C.fetchTheses({ limit: 20 }), opts);

export async function assetsFor(ids: number[]): Promise<Map<number, AssetLite>> {
  try {
    return await assetDirectory([...new Set(ids)]);
  } catch {
    return new Map();
  }
}
