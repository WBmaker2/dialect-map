import type { DialectEntry } from "./types";

/** 제작 마법사에서 입력하는 출처 한 줄. id는 저장할 때 순서대로 붙인다. */
export type PackSourceInput = {
  title: string;
  publisher: string;
  url?: string;
  retrievedAt: string;
};

export type BuildCustomPackInput = {
  /** 팩·표현 id에 쓰는 영문 소문자·숫자 난수 조각 */
  nonce: string;
  today: string;
  title: string;
  description: string;
  sources: PackSourceInput[];
  entries: DialectEntry[];
  existingPackIds?: Iterable<string>;
};

function sanitizeNonce(nonce: string): string {
  const clean = nonce.toLowerCase().replace(/[^a-z0-9]/g, "");
  return (clean || "pack").slice(0, 12);
}

/** crypto가 있으면 crypto로, 없으면 주입한 난수 함수로 6자리 nonce를 만든다. */
export function makePackNonce(random: () => number = Math.random): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  for (let index = 0; index < 6; index += 1) {
    const value = random();
    const safe = Number.isFinite(value) ? Math.min(0.999999, Math.max(0, value)) : 0;
    out += alphabet[Math.floor(safe * alphabet.length)];
  }
  return out;
}

/** 브라우저에서는 crypto.getRandomValues를 우선 사용한다. */
export function createPackNonce(): string {
  try {
    const bytes = new Uint8Array(8);
    if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
      crypto.getRandomValues(bytes);
      const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
      return Array.from(bytes, (byte) => alphabet[byte % alphabet.length]).join("").slice(0, 6);
    }
  } catch {
    // 아래 난수 함수로 대체한다.
  }
  return makePackNonce();
}

export function packSourceId(index: number): string {
  return `src-${index + 1}`;
}

/** 기존 팩 id와 겹치지 않는 `custom-<nonce>` 꼴 팩 id를 만든다. */
export function makeUniquePackId(nonce: string, existingPackIds: Iterable<string> = []): string {
  const base = `custom-${sanitizeNonce(nonce)}`.slice(0, 54);
  const used = new Set(existingPackIds);
  let candidate = base;
  let suffix = 2;
  while (used.has(candidate)) {
    candidate = `${base}-${suffix}`;
    suffix += 1;
  }
  return candidate;
}

/** 기존 표현 id와 겹치지 않는 `custom-<nonce>-NN` 꼴 표현 id를 만든다. */
export function makeUniqueEntryId(
  nonce: string,
  ordinal: number,
  existingIds: Iterable<string> = [],
): string {
  const used = new Set(existingIds);
  const stem = `custom-${sanitizeNonce(nonce)}`.slice(0, 52);
  let value = Math.max(1, Math.floor(ordinal));
  let candidate = `${stem}-${String(value).padStart(2, "0")}`;
  while (used.has(candidate)) {
    value += 1;
    candidate = `${stem}-${String(value).padStart(2, "0")}`;
  }
  return candidate;
}

/**
 * 마법사 입력을 `dialect-pack` JSON 객체로 묶는다.
 * 실제 저장 가능 여부는 반드시 validateDialectPack / store.importCustomPack으로 다시 검증한다.
 */
export function buildCustomPackDraft(input: BuildCustomPackInput): unknown {
  const sources = input.sources.map((source, index) => {
    const url = source.url?.trim();
    return {
      id: packSourceId(index),
      title: source.title.trim(),
      publisher: source.publisher.trim(),
      ...(url ? { url } : {}),
      retrievedAt: source.retrievedAt.trim(),
    };
  });
  const sourceIds = sources.map((source) => source.id);
  return {
    format: "dialect-pack",
    version: 1,
    packId: makeUniquePackId(input.nonce, input.existingPackIds),
    title: input.title.trim(),
    description: input.description.trim(),
    isSample: false,
    publishedAt: input.today,
    sources,
    entries: input.entries.map((entry) => ({
      ...entry,
      sources: [...sourceIds],
    })),
  };
}
