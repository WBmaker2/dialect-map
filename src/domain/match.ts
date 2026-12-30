import { REGION_IDS, type DialectEntry, type RegionId } from "./types";
import { primaryRegion } from "./entries";
import { createRng, shuffle } from "./quiz";

export type MatchCard = {
  id: string;
  pairId: string;
  kind: "dialect" | "standard";
  label: string;
  entryId: string;
  region: RegionId;
};

export type MatchDeck = {
  entries: DialectEntry[];
  cards: MatchCard[];
};

export const MATCH_PAIRS = 12;

function normalized(value: string): string {
  return value.trim().replace(/\s+/g, " ").toLowerCase();
}

/**
 * 표준어–지역 말 짝짓기 덱.
 * 같은 표기·같은 표준어 뜻이 두 번 나오지 않게 골라 짝이 헷갈리지 않게 한다.
 * 6개 권역에서 번갈아 뽑아 권역이 한쪽으로 쏠리지 않게 한다.
 */
export function buildMatchDeck(
  entries: DialectEntry[],
  options: { pairs?: number; seed?: number } = {},
): MatchDeck {
  const target = Math.max(2, Math.min(options.pairs ?? MATCH_PAIRS, Math.floor(entries.length)));
  const seed = (options.seed ?? Date.now()) >>> 0;
  const rng = createRng(seed);

  const groups = REGION_IDS.map((region) =>
    shuffle(
      entries.filter((entry) => primaryRegion(entry) === region),
      rng,
    ),
  );
  const selected: DialectEntry[] = [];
  const usedWords = new Set<string>();
  const usedStandards = new Set<string>();

  while (selected.length < target) {
    let added = false;
    for (const group of groups) {
      if (selected.length >= target) break;
      while (group.length > 0) {
        const entry = group.shift()!;
        const wordKey = normalized(entry.word);
        const standardKey = normalized(entry.standard);
        if (usedWords.has(wordKey) || usedStandards.has(standardKey)) continue;
        usedWords.add(wordKey);
        usedStandards.add(standardKey);
        selected.push(entry);
        added = true;
        break;
      }
    }
    if (!added) break;
  }

  const cards: MatchCard[] = [];
  for (const entry of selected) {
    cards.push({
      id: `${entry.id}-dialect`,
      pairId: entry.id,
      kind: "dialect",
      label: entry.word,
      entryId: entry.id,
      region: primaryRegion(entry),
    });
    cards.push({
      id: `${entry.id}-standard`,
      pairId: entry.id,
      kind: "standard",
      label: entry.standard,
      entryId: entry.id,
      region: primaryRegion(entry),
    });
  }

  return { entries: selected, cards: shuffle(cards, rng) };
}
