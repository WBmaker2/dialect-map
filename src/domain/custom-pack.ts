import type { DialectPack } from "./types";
import { localDateString, validateDialectPack } from "./entries";

export const MAX_CUSTOM_PACKS = 5;
export const MAX_ENTRIES_PER_PACK = 30;
/** 음원을 data URL로 품은 교사 팩(30표현 × 30KB)도 들어올 수 있는 크기. */
export const MAX_PACK_FILE_BYTES = 2 * 1024 * 1024;

export type ImportPackResult =
  | { ok: true; pack: DialectPack }
  | { ok: false; errors: string[] };

/**
 * 교사 추가 팩을 검증한다. 한 항목이라도 문제가 있으면 전체를 거부한다.
 * 기존 내장 표현·다른 교사 팩과 id가 겹치면 거부한다.
 */
export function importCustomPack(
  raw: unknown,
  existingPacks: DialectPack[],
  existingEntryIds: Iterable<string>,
  today: string = localDateString(),
  existingPackIds: Iterable<string> = [],
): ImportPackResult {
  if (existingPacks.length >= MAX_CUSTOM_PACKS) {
    return {
      ok: false,
      errors: [`교사 추가 팩은 최대 ${MAX_CUSTOM_PACKS}개까지 저장할 수 있어요. 먼저 쓰지 않는 팩을 지워 주세요.`],
    };
  }

  const result = validateDialectPack(raw, {
    kind: "custom",
    today,
    existingIds: existingEntryIds,
    existingPackIds: [...existingPackIds, ...existingPacks.map((pack) => pack.packId)],
  });
  if (!result.ok) return result;

  if (result.pack.entries.length > MAX_ENTRIES_PER_PACK) {
    return {
      ok: false,
      errors: [`교사 팩에는 표현을 ${MAX_ENTRIES_PER_PACK}개까지 넣을 수 있어요.`],
    };
  }
  return { ok: true, pack: result.pack };
}

export function parseCustomPackText(
  text: string,
  existingPacks: DialectPack[],
  existingEntryIds: Iterable<string>,
  today: string = localDateString(),
  existingPackIds: Iterable<string> = [],
): ImportPackResult {
  if (new TextEncoder().encode(text).length > MAX_PACK_FILE_BYTES) {
    return { ok: false, errors: ["JSON 파일이 너무 커요. 2MB 이하의 교사 팩 파일을 올려 주세요."] };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, errors: ["JSON 파일을 읽지 못했어요. 파일이 손상되지 않았는지 확인해 주세요."] };
  }
  return importCustomPack(raw, existingPacks, existingEntryIds, today, existingPackIds);
}

export function exportCustomPack(pack: DialectPack): string {
  return JSON.stringify(pack, null, 2) + "\n";
}

export function makePackFilename(pack: DialectPack): string {
  const safeId = pack.packId.replace(/[^a-z0-9-_]/gi, "-").slice(0, 48) || "dialect-pack";
  return `${safeId}.json`;
}
