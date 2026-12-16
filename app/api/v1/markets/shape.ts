import type { Market } from "@/lib/hyperliquid";

export const publicMarket = (m: Market) => ({
  symbol: m.coin,
  markPrice: m.markPx,
  change24hPct: m.change24hPct,
  fundingRatePerHour: m.funding,
  openInterestUsd: m.openInterestUsd,
  volume24hUsd: m.dayVolumeUsd,
  maxLeverage: m.maxLeverage,
});
