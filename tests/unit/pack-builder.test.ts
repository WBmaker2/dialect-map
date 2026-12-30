import { describe, expect, it } from "vitest";
import {
  buildCustomPackDraft,
  makePackNonce,
  makeUniqueEntryId,
  makeUniquePackId,
  packSourceId,
} from "../../src/domain/pack-builder";
import {
  BUILTIN_PACK_SIZES,
  MAX_AUDIO_BYTES,
  humanizePackError,
  validateDialectPack,
} from "../../src/domain/entries";
import { MAX_PACK_FILE_BYTES, exportCustomPack, parseCustomPackText } from "../../src/domain/custom-pack";
import { REGION_IDS, type DialectPack } from "../../src/domain/types";
import {
  builtinPack,
  clone,
  makeAudioMeta,
  makeCustomEntry,
  makeCustomPack,
} from "./helpers";

const DATA_AUDIO_PREFIX = "data:audio/mpeg;base64,";
const tinyBase64 = Buffer.from(new Uint8Array(1024).fill(1)).toString("base64");

function builtinPackOfSize(size: number): DialectPack {
  const pack = clone(builtinPack);
  if (size === 120) {
    const additions = builtinPack.entries.map((entry, index) => ({
      ...clone(entry),
      id: `${entry.id}-b`,
      word: `확장${index + 1}`,
      exampleDialect: `확장${index + 1}, 함께 가자.`,
    }));
    pack.entries = [...pack.entries, ...additions];
  }
  return pack;
}

describe("제작 마법사 도우미", () => {
  it("nonce는 영문 소문자·숫자 6자리이고 주입한 난수로 재현된다", () => {
    expect(makePackNonce(() => 0)).toBe("aaaaaa");
    expect(makePackNonce(() => 0.999)).toMatch(/^[a-z0-9]{6}$/);
    expect(makePackNonce(() => 0.5)).toHaveLength(6);
  });

  it("팩 id와 표현 id는 기존 id와 겹치지 않게 만든다", () => {
    expect(makeUniquePackId("abc123", [])).toBe("custom-abc123");
    expect(makeUniquePackId("abc123", ["custom-abc123"])).toBe("custom-abc123-2");
    expect(makeUniquePackId("abc123", ["custom-abc123", "custom-abc123-2"])).toBe("custom-abc123-3");
    expect(makeUniquePackId("한글 !@", [])).toBe("custom-pack");
    expect(makeUniqueEntryId("abc123", 1, [])).toBe("custom-abc123-01");
    expect(makeUniqueEntryId("abc123", 1, ["custom-abc123-01"])).toBe("custom-abc123-02");
    expect(packSourceId(0)).toBe("src-1");
  });

  it("출처 id를 다시 매기고 모든 표현의 sources를 현재 출처 목록에 연결한다", () => {
    const raw = buildCustomPackDraft({
      nonce: "abc123",
      today: "2026-12-30",
      title: "  우리 반 팩  ",
      description: " 설명 ",
      sources: [
        { title: "자료 하나", publisher: "기관", url: "", retrievedAt: "2026-12-30" },
        { title: "자료 둘", publisher: "기관", url: "https://example.org/data", retrievedAt: "2026-12-29" },
      ],
      entries: [makeCustomEntry({ sources: ["old-source"] })],
    }) as Record<string, unknown>;
    expect(raw.title).toBe("우리 반 팩");
    expect(raw.isSample).toBe(false);
    expect(raw.sources).toEqual([
      { id: "src-1", title: "자료 하나", publisher: "기관", retrievedAt: "2026-12-30" },
      { id: "src-2", title: "자료 둘", publisher: "기관", url: "https://example.org/data", retrievedAt: "2026-12-29" },
    ]);
    const entries = raw.entries as { sources: string[] }[];
    expect(entries[0]!.sources).toEqual(["src-1", "src-2"]);
    const result = validateDialectPack(raw, { kind: "custom", today: "2026-12-30" });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.pack.packId).toBe("custom-abc123");
  });

  it("기존 팩 id와 겹치면 다음 번호를 붙여 검증을 통과한다", () => {
    const raw = buildCustomPackDraft({
      nonce: "dup123",
      today: "2026-12-30",
      title: "겹침 시험",
      description: "설명",
      sources: [{ title: "자료", publisher: "기관", retrievedAt: "2026-12-30" }],
      entries: [makeCustomEntry({ id: "custom-dup123-02" })],
      existingPackIds: ["custom-dup123"],
    });
    const result = validateDialectPack(raw, {
      kind: "custom",
      existingPackIds: ["custom-dup123"],
      existingIds: ["custom-dup123-01"],
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.pack.packId).toBe("custom-dup123-2");
  });
});

describe("교사 팩 음원과 파일 크기", () => {
  it("내장 팩 음원은 번들 경로만 허용하고 data URL은 거부한다", () => {
    const pack = clone(builtinPack);
    pack.entries[0]!.audio = makeAudioMeta({ src: `${DATA_AUDIO_PREFIX}${tinyBase64}` });
    const result = validateDialectPack(pack);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.some((error) => error.includes("audio/dialect/"))).toBe(true);
  });

  it("교사 팩은 30KB 이하의 data:audio/mpeg·ogg 음원을 허용한다", () => {
    for (const mime of ["mpeg", "ogg"]) {
      const entry = makeCustomEntry({
        audio: makeAudioMeta({ src: `data:audio/${mime};base64,${tinyBase64}`, durationSec: 2 }),
      });
      const result = validateDialectPack(makeCustomPack([entry]), { kind: "custom", today: "2026-12-30" });
      expect(result.ok, mime).toBe(true);
      if (result.ok) expect(result.pack.entries[0]!.audio?.src.startsWith("data:audio/")).toBe(true);
    }
  });

  it("30KB를 넘거나 base64가 깨진 음원, 지원하지 않는 MIME은 거부한다", () => {
    const tooBigBase64 = Buffer.alloc(MAX_AUDIO_BYTES + 1, 1).toString("base64");
    const tooBig = validateDialectPack(
      makeCustomPack([makeCustomEntry({ audio: makeAudioMeta({ src: `${DATA_AUDIO_PREFIX}${tooBigBase64}` }) })]),
      { kind: "custom", today: "2026-12-30" },
    );
    expect(tooBig.ok).toBe(false);
    if (!tooBig.ok) expect(tooBig.errors.some((error) => error.includes("30KB 이하"))).toBe(true);

    const broken = validateDialectPack(
      makeCustomPack([makeCustomEntry({ audio: makeAudioMeta({ src: "data:audio/mpeg;base64,@@@" }) })]),
      { kind: "custom", today: "2026-12-30" },
    );
    expect(broken.ok).toBe(false);

    const wav = validateDialectPack(
      makeCustomPack([makeCustomEntry({ audio: makeAudioMeta({ src: "data:audio/wav;base64,AAAA" }) })]),
      { kind: "custom", today: "2026-12-30" },
    );
    expect(wav.ok).toBe(false);
  });

  it("음원을 품은 교사 팩을 JSON으로 내보내고 다시 가져올 수 있다", () => {
    const pack = makeCustomPack([
      makeCustomEntry({
        audio: makeAudioMeta({
          src: `${DATA_AUDIO_PREFIX}${tinyBase64}`,
          durationSec: 1.5,
          speakerCredit: "동의한 화자",
          license: "written-consent",
        }),
      }),
    ]);
    const json = exportCustomPack(pack);
    const parsed = parseCustomPackText(json, [], builtinPack.entries.map((entry) => entry.id));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.pack.entries[0]!.audio?.src).toBe(`${DATA_AUDIO_PREFIX}${tinyBase64}`);
      expect(parsed.pack.entries[0]!.audio?.license).toBe("written-consent");
    }
  });

  it("교사 팩 파일 최대 크기는 2MB다", () => {
    expect(MAX_PACK_FILE_BYTES).toBe(2 * 1024 * 1024);
  });
});

describe("내장 팩 60개·120개 지원", () => {
  it("허용 크기는 60개와 120개 두 가지다", () => {
    expect([...BUILTIN_PACK_SIZES]).toEqual([60, 120]);
  });

  it("120개(권역별 20개) 내장 팩을 검증한다", () => {
    const pack = builtinPackOfSize(120);
    expect(pack.entries).toHaveLength(120);
    const result = validateDialectPack(pack);
    expect(result.ok, JSON.stringify(!result.ok ? result.errors.slice(0, 5) : [])).toBe(true);
    if (result.ok) {
      const counts = Object.fromEntries(REGION_IDS.map((id) => [id, 0]));
      for (const entry of result.pack.entries) counts[entry.acceptedRegions[0]] += 1;
      expect(counts).toEqual({ capital: 20, gangwon: 20, chungcheong: 20, jeolla: 20, gyeongsang: 20, jeju: 20 });
    }
  });

  it("120개에서 권역별 수가 맞지 않으면 거부한다", () => {
    const pack = builtinPackOfSize(120);
    pack.entries[0]!.acceptedRegions = ["capital"];
    const result = validateDialectPack(pack);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.errors.some((error) => error.includes("수도권 권역 표현이 20개"))).toBe(true);
      expect(result.errors.some((error) => error.includes("경상 권역 표현이 20개"))).toBe(true);
    }
  });

  it("60·120이 아닌 개수(예: 90개)는 거부한다", () => {
    const pack = clone(builtinPack);
    pack.entries = builtinPackOfSize(120).entries.slice(0, 90);
    const result = validateDialectPack(pack);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.some((error) => error.includes("60개 또는 120개"))).toBe(true);
  });
});

describe("교사용 쉬운 오류 문구", () => {
  it("필드 이름을 교사가 읽는 말로 바꾼다", () => {
    expect(humanizePackError("custom-01 word: 20자 이하로 써 주세요.")).toBe("custom-01 지역 말: 20자 이하로 써 주세요.");
    expect(humanizePackError("review.reviewers: 검토자 역할을 1명 이상 적어 주세요.")).toContain("검토자:");
    expect(humanizePackError("review.reviewers[1]: 60자 이하로 써 주세요.")).toBe("검토자 1: 60자 이하로 써 주세요.");
    expect(humanizePackError("acceptedRegions[0]에 알 수 없는 권역이 있어요.")).toBe("주로 쓰는 지역 0에 알 수 없는 권역이 있어요.");
    expect(humanizePackError("sources[1]가 팩의 출처 목록에 없어요.")).toBe("출처 1가 팩의 출처 목록에 없어요.");
    expect(humanizePackError("custom-01 audio: 음원 길이는 0초보다 길고 3초 이하여야 해요.")).toBe("custom-01 음원: 음원 길이는 0초보다 길고 3초 이하여야 해요.");
    expect(humanizePackError("custom-01 audio 화자 표기: 80자 이하로 써 주세요.")).toBe("custom-01 음원 화자 표기: 80자 이하로 써 주세요.");
    expect(humanizePackError("custom-01 exampleStandard: 표준어 예문")).toContain("표준어 예문");
    expect(humanizePackError("custom-01 reviewStatus는 reviewed여야 해요.")).toContain("검토 상태");
  });
});
