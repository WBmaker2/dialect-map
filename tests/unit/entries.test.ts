import { describe, expect, it } from "vitest";
import {
  validateDialectPack,
  todayEntry,
  localDateString,
  isValidDateString,
  fnv1a,
} from "../../src/domain/entries";
import { buildExplanation } from "../../src/domain/quiz";
import { REGION_IDS } from "../../src/domain/types";
import { builtinPack, clone, makeAudioMeta, makeCustomPack, makeCustomEntry, makeEntry } from "./helpers";

describe("validateDialectPack — 내장 팩", () => {
  it("내장 예시 팩 60개를 통과시킨다", () => {
    const result = validateDialectPack(clone(builtinPack));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.pack.entries).toHaveLength(60);
    expect(result.pack.isSample).toBe(true);
    const counts = Object.fromEntries(REGION_IDS.map((id) => [id, 0]));
    for (const entry of result.pack.entries) counts[entry.acceptedRegions[0]] += 1;
    expect(counts).toEqual({
      capital: 10,
      gangwon: 10,
      chungcheong: 10,
      jeolla: 10,
      gyeongsang: 10,
      jeju: 10,
    });
  });

  it("표현이 59개이거나 권역별 수가 맞지 않으면 거부한다", () => {
    const short = clone(builtinPack);
    short.entries = short.entries.slice(0, 59);
    const shortResult = validateDialectPack(short);
    expect(shortResult.ok).toBe(false);
    if (!shortResult.ok) {
      expect(shortResult.errors.some((error) => error.includes("60개"))).toBe(true);
    }

    const shifted = clone(builtinPack);
    shifted.entries[1]!.acceptedRegions = ["capital"];
    const shiftedResult = validateDialectPack(shifted);
    expect(shiftedResult.ok).toBe(false);
    if (!shiftedResult.ok) {
      expect(shiftedResult.errors.some((error) => error.includes("수도권 권역 표현이 10개"))).toBe(true);
      expect(shiftedResult.errors.some((error) => error.includes("경상 권역 표현이 10개"))).toBe(true);
    }
  });

  it("reviewStatus가 draft인 표현은 배포 팩에서 거부한다", () => {
    const pack = clone(builtinPack);
    pack.entries[0]!.reviewStatus = "draft";
    const result = validateDialectPack(pack);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.some((error) => error.includes("draft"))).toBe(true);
  });

  it("출처가 없거나 sources 목록에 없는 출처를 가리키면 거부한다", () => {
    const noSources = clone(builtinPack);
    noSources.entries[0]!.sources = [];
    const r1 = validateDialectPack(noSources);
    expect(r1.ok).toBe(false);
    if (!r1.ok) expect(r1.errors.some((error) => error.includes("출처를 1개 이상"))).toBe(true);

    const unknownSource = clone(builtinPack);
    unknownSource.entries[0]!.sources = ["src-missing"];
    const r2 = validateDialectPack(unknownSource);
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.errors.some((error) => error.includes("출처 목록에 없어요"))).toBe(true);
  });

  it("검수자나 검수일이 없으면 거부한다", () => {
    const noReviewer = clone(builtinPack);
    noReviewer.entries[0]!.review.reviewers = [];
    const r1 = validateDialectPack(noReviewer);
    expect(r1.ok).toBe(false);
    if (!r1.ok) expect(r1.errors.some((error) => error.includes("검토자"))).toBe(true);

    const badDate = clone(builtinPack);
    badDate.entries[0]!.review.reviewedAt = "2026-02-31";
    const r2 = validateDialectPack(badDate);
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.errors.some((error) => error.includes("실제 날짜"))).toBe(true);
  });

  it("문자열 길이 제한을 지킨다", () => {
    const pack = clone(builtinPack);
    pack.entries[0]!.word = "가".repeat(21);
    pack.entries[0]!.cultureNote = "나".repeat(101);
    const result = validateDialectPack(pack);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((error) => error.includes("word: 20자 이하"))).toBe(true);
      expect(result.errors.some((error) => error.includes("cultureNote: 100자 이하"))).toBe(true);
    }
  });

  it("허용 밖 권역·분류, 빈 acceptedRegions, 중복 권역을 거부한다", () => {
    const pack = clone(builtinPack);
    pack.entries[0]!.acceptedRegions = ["seoul" as never];
    pack.entries[1]!.acceptedRegions = [];
    pack.entries[2]!.acceptedRegions = ["gyeongsang", "gyeongsang"];
    pack.entries[3]!.category = "slang" as never;
    const result = validateDialectPack(pack);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((error) => error.includes("알 수 없는 권역"))).toBe(true);
      expect(result.errors.some((error) => error.includes("1개 이상"))).toBe(true);
      expect(result.errors.some((error) => error.includes("같은 권역이 겹쳐요"))).toBe(true);
      expect(result.errors.some((error) => error.includes("category"))).toBe(true);
    }
  });

  it("같은 권역 안의 중복 표현은 거부하지만 다른 권역의 같은 표현은 허용한다", () => {
    const sameRegion = clone(builtinPack);
    sameRegion.entries[1]!.word = sameRegion.entries[0]!.word;
    const r1 = validateDialectPack(sameRegion);
    expect(r1.ok).toBe(false);
    if (!r1.ok) expect(r1.errors.some((error) => error.includes("같은 권역에 같은 표현"))).toBe(true);

    // 내장 팩에는 실제로 다른 권역에서 같은 표기를 쓰는 '삼춘'이 있다.
    const capitalSamchun = builtinPack.entries.find((entry) => entry.id === "capital-05")!;
    const jejuSamchun = builtinPack.entries.find((entry) => entry.id === "jeju-05")!;
    expect(capitalSamchun.word).toBe("삼춘");
    expect(jejuSamchun.word).toBe("삼춘");
    expect(capitalSamchun.acceptedRegions[0]).not.toBe(jejuSamchun.acceptedRegions[0]);
    expect(validateDialectPack(clone(builtinPack)).ok).toBe(true);
  });

  it("금칙어와 비하 프레이밍을 검출한다", () => {
    const bannedPhrases = [
      "이 말은 사투리예요.",
      "틀린 말이라고 생각하기 쉬워요.",
      "이상한 말처럼 들릴 수 있어요.",
      "촌놈들이 쓰는 표현이에요.",
      "정치인을 비방하는 말이에요.",
    ];
    for (const phrase of bannedPhrases) {
      const pack = clone(builtinPack);
      pack.entries[0]!.cultureNote = phrase;
      const result = validateDialectPack(pack);
      expect(result.ok, phrase).toBe(false);
      if (!result.ok) expect(result.errors.some((error) => error.includes("쓸 수 없는 표현"))).toBe(true);
    }
  });

  it("예문 빈칸 문제를 만들 수 없는 표준어 예문을 거부한다", () => {
    const pack = clone(builtinPack);
    pack.entries[0]!.exampleStandard = "전혀 다른 문장이에요.";
    const result = validateDialectPack(pack);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.some((error) => error.includes("표준어 예문"))).toBe(true);
  });

  it("음원 메타데이터의 길이·경로·라이선스를 검사한다", () => {
    const okPack = clone(builtinPack);
    okPack.entries[0]!.audio = makeAudioMeta();
    expect(validateDialectPack(okPack).ok).toBe(true);

    const longAudio = clone(builtinPack);
    longAudio.entries[0]!.audio = makeAudioMeta({ durationSec: 3.5 });
    const r1 = validateDialectPack(longAudio);
    expect(r1.ok).toBe(false);
    if (!r1.ok) expect(r1.errors.some((error) => error.includes("0초보다 길고 3초 이하"))).toBe(true);

    const remoteAudio = clone(builtinPack);
    remoteAudio.entries[0]!.audio = makeAudioMeta({ src: "https://example.org/a.mp3" });
    const r2 = validateDialectPack(remoteAudio);
    expect(r2.ok).toBe(false);
    if (!r2.ok) expect(r2.errors.some((error) => error.includes("audio/dialect/"))).toBe(true);

    const noCredit = clone(builtinPack);
    noCredit.entries[0]!.audio = makeAudioMeta({ speakerCredit: "" });
    const r3 = validateDialectPack(noCredit);
    expect(r3.ok).toBe(false);
    if (!r3.ok) expect(r3.errors.some((error) => error.includes("화자 표기"))).toBe(true);

    const badLicense = clone(builtinPack);
    badLicense.entries[0]!.audio = makeAudioMeta({ license: "all-rights" as never });
    const r4 = validateDialectPack(badLicense);
    expect(r4.ok).toBe(false);
    if (!r4.ok) expect(r4.errors.some((error) => error.includes("라이선스"))).toBe(true);
  });
});

describe("validateDialectPack — 교사 팩", () => {
  it("정상 교사 팩을 통과시키고 빠진 메타데이터를 채운다", () => {
    const raw = {
      format: "dialect-pack",
      version: 1,
      title: "우리 반 팩",
      description: "교사가 만든 팩",
      sources: makeCustomPack().sources,
      entries: [makeCustomEntry()],
    };
    const result = validateDialectPack(raw, { kind: "custom", today: "2026-12-30" });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.pack.isSample).toBe(false);
    expect(result.pack.publishedAt).toBe("2026-12-30");
    expect(result.pack.packId).toMatch(/^custom-/);
  });

  it("표현이 30개를 넘으면 거부한다", () => {
    const entries = Array.from({ length: 31 }, (_, index) =>
      makeCustomEntry({
        id: `custom-${String(index + 1).padStart(2, "0")}`,
        word: `표현${index + 1}`,
        standard: `뜻${index + 1}`,
        exampleStandard: `뜻${index + 1}을 말해요.`,
      }),
    );
    const result = validateDialectPack(makeCustomPack(entries), { kind: "custom" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.some((error) => error.includes("30개까지"))).toBe(true);
  });

  it("기존 내장 표현·다른 팩과 id가 겹치면 거부한다", () => {
    const entry = makeCustomEntry({ id: "jeju-01" });
    const result = validateDialectPack(makeCustomPack([entry]), {
      kind: "custom",
      existingIds: builtinPack.entries.map((item) => item.id),
    });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.some((error) => error.includes("이미 있는 표현 id"))).toBe(true);
  });

  it("잘못된 항목이 하나라도 있으면 오류 목록과 함께 거부한다", () => {
    const good = makeCustomEntry();
    const bad = makeCustomEntry({ id: "custom-02", sources: [] });
    const result = validateDialectPack(makeCustomPack([good, bad]), { kind: "custom" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.some((error) => error.includes("custom-02"))).toBe(true);
  });
});

describe("todayEntry", () => {
  const entries = builtinPack.entries;

  it("같은 날짜에는 같은 표현을 고른다", () => {
    const a = todayEntry(entries, "2026-12-30");
    const b = todayEntry(entries, "2026-12-30");
    expect(a.id).toBe(b.id);
  });

  it("날짜가 바뀌면 여러 표현이 고르게 나온다", () => {
    const ids = new Set<string>();
    for (let day = 1; day <= 28; day += 1) {
      const date = `2027-01-${String(day).padStart(2, "0")}`;
      ids.add(todayEntry(entries, date).id);
    }
    expect(ids.size).toBeGreaterThan(5);
  });

  it("항목이 하나면 그 항목을 고르고, 비어 있으면 오류를 낸다", () => {
    const only = entries[0]!;
    expect(todayEntry([only], "2026-12-30").id).toBe(only.id);
    expect(() => todayEntry([], "2026-12-30")).toThrow();
  });

  it("날짜 문자열과 FNV-1a 해시가 안정적이다", () => {
    expect(fnv1a("hello")).toBe(0x4f9f2cab);
    expect(localDateString(new Date(2026, 11, 30))).toBe("2026-12-30");
    expect(isValidDateString("2026-12-30")).toBe(true);
    expect(isValidDateString("2026-02-29")).toBe(false);
  });
});

describe("buildExplanation", () => {
  it("복수 지역 라벨과 출처·검수 문장을 조합한다", () => {
    const entry = makeEntry({ acceptedRegions: ["gyeongsang", "jeolla"] });
    const explanation = buildExplanation(entry, builtinPack.sources);
    expect(explanation.regionsLabel).toBe("경상·전라");
    expect(explanation.cultureNote).toBe(entry.cultureNote);
    expect(explanation.sourceLines).toHaveLength(entry.sources.length);
    expect(explanation.sourceLines[0]).toContain("조회");
    expect(explanation.reviewLine).toContain("2026-12-30");
  });

  it("음원이 없는 항목도 안전하게 설명을 만든다", () => {
    const entry = makeEntry();
    delete entry.audio;
    const explanation = buildExplanation(entry, builtinPack.sources);
    expect(explanation.sourceLines.length).toBeGreaterThan(0);
    expect(explanation).not.toHaveProperty("audio");
  });
});
