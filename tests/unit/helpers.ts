import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import type { AudioMeta, DialectEntry, DialectPack, Source } from "../../src/domain/types";

export const builtinPack = JSON.parse(
  readFileSync(resolve(process.cwd(), "src/data/dialect-pack.json"), "utf8"),
) as DialectPack;

export const exampleCustomPack = JSON.parse(
  readFileSync(resolve(process.cwd(), "public/examples/custom-pack-example.json"), "utf8"),
) as DialectPack;

export function clone<T>(value: T): T {
  return structuredClone(value);
}

export function makeEntry(overrides: Partial<DialectEntry> = {}): DialectEntry {
  return {
    ...clone(builtinPack.entries[0]!),
    ...overrides,
  };
}

export function makeAudioMeta(overrides: Partial<AudioMeta> = {}): AudioMeta {
  return {
    src: "audio/dialect/test-01.mp3",
    durationSec: 2,
    speakerCredit: "테스트 화자",
    license: "written-consent",
    ...overrides,
  };
}

export const customSource: Source = {
  id: "src-custom",
  title: "테스트 지역어 자료",
  publisher: "테스트 기관",
  url: "https://example.org/dialect",
  retrievedAt: "2026-12-30",
};

export function makeCustomEntry(overrides: Partial<DialectEntry> = {}): DialectEntry {
  return {
    id: "custom-01",
    word: "그래이",
    standard: "그래",
    exampleDialect: "그래이, 함께 가자.",
    exampleStandard: "그래, 함께 가자.",
    acceptedRegions: ["gangwon"],
    category: "daily",
    cultureNote: "상대의 말을 받아들이며 대답할 때 쓰는 강원 지역 표현이에요.",
    hint: "상대의 말을 받아들일 때 쓰는 짧은 대답이에요.",
    sources: ["src-custom"],
    review: {
      reviewers: ["강원 지역 화자", "국어 교사"],
      reviewedAt: "2026-12-30",
      note: "테스트용 검토 메모",
    },
    reviewStatus: "reviewed",
    ...overrides,
  };
}

export function makeCustomPack(
  entries: DialectEntry[] = [makeCustomEntry()],
  overrides: Partial<DialectPack> = {},
): DialectPack {
  return {
    format: "dialect-pack",
    version: 1,
    packId: "custom-test-pack",
    title: "테스트 교사 팩",
    description: "테스트를 위해 만든 검수된 교사 팩입니다.",
    isSample: false,
    publishedAt: "2026-12-30",
    sources: [clone(customSource)],
    entries,
    ...overrides,
  };
}
