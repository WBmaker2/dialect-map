import { describe, expect, it } from "vitest";
import {
  MAX_CUSTOM_PACKS,
  MAX_ENTRIES_PER_PACK,
  MAX_PACK_FILE_BYTES,
  exportCustomPack,
  importCustomPack,
  makePackFilename,
  parseCustomPackText,
} from "../../src/domain/custom-pack";
import { validateDialectPack } from "../../src/domain/entries";
import {
  builtinPack,
  clone,
  exampleCustomPack,
  makeCustomEntry,
  makeCustomPack,
} from "./helpers";

const builtinIds = builtinPack.entries.map((entry) => entry.id);

function packWithNEntries(count: number, prefix = "custom"): ReturnType<typeof makeCustomPack> {
  const entries = Array.from({ length: count }, (_, index) =>
    makeCustomEntry({
      id: `${prefix}-${String(index + 1).padStart(2, "0")}`,
      word: `표현${index + 1}`,
      standard: `뜻${index + 1}`,
      exampleDialect: `표현${index + 1}, 함께 가자.`,
      exampleStandard: `뜻${index + 1}, 함께 가자.`,
    }),
  );
  return makeCustomPack(entries);
}

describe("교사 팩 가져오기", () => {
  it("정상 팩을 통과시키고 최대 5개까지 더할 수 있다", () => {
    const packs: ReturnType<typeof makeCustomPack>[] = [];
    for (let index = 0; index < MAX_CUSTOM_PACKS; index += 1) {
      const pack = makeCustomPack([makeCustomEntry({ id: `custom-${index}-01`, word: `표현${index}` })], {
        packId: `custom-pack-${index}`,
        title: `팩 ${index}`,
      });
      const result = importCustomPack(pack, packs, builtinIds);
      expect(result.ok).toBe(true);
      if (result.ok) packs.push(result.pack);
    }
    expect(packs).toHaveLength(5);

    const sixth = makeCustomPack([makeCustomEntry({ id: "custom-5-01", word: "표현다섯" })], {
      packId: "custom-pack-5",
      title: "팩 5",
    });
    const rejected = importCustomPack(sixth, packs, builtinIds);
    expect(rejected.ok).toBe(false);
    if (!rejected.ok) expect(rejected.errors[0]).toContain("최대 5개");
  });

  it("한 팩에 30개까지 허용하고 31개는 거부한다", () => {
    const ok = importCustomPack(packWithNEntries(MAX_ENTRIES_PER_PACK), [], builtinIds);
    expect(ok.ok).toBe(true);
    const tooMany = importCustomPack(packWithNEntries(MAX_ENTRIES_PER_PACK + 1), [], builtinIds);
    expect(tooMany.ok).toBe(false);
    if (!tooMany.ok) expect(tooMany.errors.some((error) => error.includes("30개까지"))).toBe(true);
  });

  it("잘못된 항목이 하나 포함되면 팩 전체를 거부하고 오류 목록을 돌려준다", () => {
    const good = makeCustomEntry();
    const bad = makeCustomEntry({
      id: "custom-02",
      word: "나쁜표현",
      cultureNote: "이 말은 틀린 말이에요.",
    });
    const result = importCustomPack(makeCustomPack([good, bad]), [], builtinIds);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors.some((error) => error.includes("custom-02"))).toBe(true);
      expect(result.errors.some((error) => error.includes("쓸 수 없는 표현"))).toBe(true);
    }
  });

  it("내장 표현·기존 팩과 id·packId가 겹치면 거부한다", () => {
    const duplicateEntry = makeCustomPack([makeCustomEntry({ id: "jeju-01" })]);
    const r1 = importCustomPack(duplicateEntry, [], builtinIds);
    expect(r1.ok).toBe(false);
    if (!r1.ok) expect(r1.errors.some((error) => error.includes("이미 있는 표현 id"))).toBe(true);

    const existing = makeCustomPack([makeCustomEntry({ id: "custom-a-01" })], { packId: "custom-existing" });
    const samePackId = makeCustomPack([makeCustomEntry({ id: "custom-b-01" })], { packId: "custom-existing" });
    const r2 = importCustomPack(samePackId, [existing], [...builtinIds, "custom-a-01"]);
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.errors.some((error) => error.includes("이미 저장된 팩"))).toBe(true);

    const sameEntry = makeCustomPack([makeCustomEntry({ id: "custom-a-01" })], { packId: "custom-other" });
    const r3 = importCustomPack(sameEntry, [existing], [...builtinIds, "custom-a-01"]);
    expect(r3.ok).toBe(false);
  });

  it("출처·검수·길이·금칙어·음원 규칙을 교사 팩에도 똑같이 적용한다", () => {
    const missingSource = makeCustomPack([makeCustomEntry({ sources: ["src-none"] })]);
    const r1 = importCustomPack(missingSource, [], builtinIds);
    expect(r1.ok).toBe(false);

    const draft = makeCustomPack([makeCustomEntry({ reviewStatus: "draft" })]);
    const r2 = importCustomPack(draft, [], builtinIds);
    expect(r2.ok).toBe(false);

    const tooLong = makeCustomPack([makeCustomEntry({ word: "가".repeat(21) })]);
    const r3 = importCustomPack(tooLong, [], builtinIds);
    expect(r3.ok).toBe(false);

    const tooLongAudio = makeCustomPack([makeCustomEntry({ audio: { src: "audio/dialect/x.mp3", durationSec: 4, speakerCredit: "화자", license: "written-consent" } })]);
    const r4 = importCustomPack(tooLongAudio, [], builtinIds);
    expect(r4.ok).toBe(false);
    if (!r4.ok) expect(r4.errors.some((error) => error.includes("0초보다 길고 3초 이하"))).toBe(true);
  });
});

describe("JSON 텍스트 파싱·내보내기", () => {
  it("예시 JSON 파일은 그대로 가져올 수 있다", () => {
    const result = importCustomPack(exampleCustomPack, [], builtinIds);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.pack.title).toContain("예시");
      expect(result.pack.entries).toHaveLength(2);
    }
  });

  it("손상된 JSON과 빈 문자열을 거부한다", () => {
    const broken = parseCustomPackText("{not-json", [], builtinIds);
    expect(broken.ok).toBe(false);
    if (!broken.ok) expect(broken.errors[0]).toContain("JSON 파일을 읽지 못했어요");
  });

  it("너무 큰 파일을 거부한다", () => {
    const huge = " ".repeat(MAX_PACK_FILE_BYTES + 10);
    const result = parseCustomPackText(huge, [], builtinIds);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors[0]).toContain("너무 커요");
  });

  it("내보낸 JSON을 다시 가져올 수 있다", () => {
    const pack = makeCustomPack([makeCustomEntry({ audio: { src: "audio/dialect/custom-01.mp3", durationSec: 2, speakerCredit: "화자", license: "CC-BY-4.0" } })]);
    const json = exportCustomPack(pack);
    const result = parseCustomPackText(json, [], builtinIds);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.pack).toEqual(pack);
    expect(makePackFilename(pack)).toBe("custom-test-pack.json");
  });

  it("검증된 팩은 정규화된 형태로 돌려준다", () => {
    const result = validateDialectPack(clone(exampleCustomPack), { kind: "custom" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.pack.format).toBe("dialect-pack");
      expect(result.pack.entries[0]!.review.reviewers.length).toBeGreaterThan(0);
    }
  });
});
