// Educational challenges about reading trading data responsibly. Answers stay server-side.
export type Challenge = { id: string; title: string; blurb: string; questions: { q: string; options: string[]; answer: number; why: string }[] };

export const CHALLENGES: Challenge[] = [
  {
    id: "ch_sample",
    title: "Sample sizes & win rates",
    blurb: "Learn why a high win rate on few trades proves very little.",
    questions: [
      { q: "A trader shows a 100% win rate over 3 scored positions. What is the most sensible reading?", options: ["They will keep winning", "The sample is too small to conclude much", "They are the best trader on the platform"], answer: 1, why: "Three results can easily be luck. Always read win rate next to the number of scored positions." },
      { q: "What does 'coverage' (scored / sampled positions) tell you?", options: ["How many of the trader's positions had a usable result", "How profitable the trader is", "How many followers the trader has"], answer: 0, why: "Low coverage means many positions could not be scored, so the statistic describes only part of the activity." },
    ],
  },
  {
    id: "ch_context",
    title: "Reading market context",
    blurb: "Separate what traders report from what markets did.",
    questions: [
      { q: "BULLPRINT shows 'market move since entry' next to a call. What is it?", options: ["The trader's verified profit or loss", "The change in the market price since the price Centaur recorded for the call", "A prediction of where price will go"], answer: 1, why: "It is a simple price comparison. It is not the trader's PnL and says nothing about the future." },
      { q: "Does Hyperliquid data verify that a Centaur trader holds a position?", options: ["Yes, if the asset matches", "No, they are separate datasets with no verified wallet mapping", "Only for BTC"], answer: 1, why: "Hyperliquid supplies market data (prices, funding, open interest). Centaur trader positions come from public posts." },
    ],
  },
  {
    id: "ch_crowd",
    title: "Crowd positioning",
    blurb: "What a long/short split does and does not mean.",
    questions: [
      { q: "If 80% of tracked traders are long an asset, what follows?", options: ["Price must rise", "Nothing certain; it only describes current positioning", "Price must fall"], answer: 1, why: "Crowd positioning describes who holds what. It does not predict future prices in either direction." },
    ],
  },
];
