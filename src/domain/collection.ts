import type { DialectEntry, RegionId } from "./types";
import { REGION_IDS } from "./types";

export function collect(collection: string[], entryId: string): string[] {
  if (!entryId || collection.includes(entryId)) return [...collection];
  return [...collection, entryId];
}

export function normalizeCollection(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of raw) {
    if (typeof item === "string" && item.trim() && !seen.has(item)) {
      seen.add(item);
      out.push(item);
    }
  }
  return out;
}

/**
 * 대표 권역(acceptedRegions[0])을 기준으로 한 칸씩 센다.
 * 여러 지역에서 쓰는 표현도 도감에서는 대표 권역의 한 칸만 채운다.
 */
export function progressByRegion(
  collection: string[],
  entries: DialectEntry[],
): Record<RegionId, { seen: number; total: number }> {
  const progress = Object.fromEntries(
    REGION_IDS.map((id) => [id, { seen: 0, total: 0 }]),
  ) as Record<RegionId, { seen: number; total: number }>;
  const collected = new Set(collection);
  for (const entry of entries) {
    const region = entry.acceptedRegions[0];
    if (!region || !progress[region]) continue;
    progress[region].total += 1;
    if (collected.has(entry.id)) progress[region].seen += 1;
  }
  return progress;
}

export function totalProgress(
  collection: string[],
  entries: DialectEntry[],
): { seen: number; total: number } {
  const progress = progressByRegion(collection, entries);
  return REGION_IDS.reduce(
    (sum, id) => ({
      seen: sum.seen + progress[id].seen,
      total: sum.total + progress[id].total,
    }),
    { seen: 0, total: 0 },
  );
}

export function entriesByPrimaryRegion(entries: DialectEntry[], region: RegionId): DialectEntry[] {
  return entries.filter((entry) => entry.acceptedRegions[0] === region);
}
