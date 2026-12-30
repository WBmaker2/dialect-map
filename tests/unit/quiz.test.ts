import { describe, expect, it } from "vitest";
import {
  blankOutStandard,
  buildQuizSession,
  createRng,
  gradeAnswer,
  isQuizSession,
  pickDistractors,
  quizModeLabel,
} from "../../src/domain/quiz";
import { primaryRegion } from "../../src/domain/entries";
import { REGION_IDS } from "../../src/domain/types";
import type { QuizMode, QuizSession } from "../../src/domain/types";
import { builtinPack } from "./helpers";

const entries = builtinPack.entries;

function findEntry(id: string) {
  const entry = entries.find((item) => item.id === id);
  if (!entry) throw new Error(`missing fixture ${id}`);
  return entry;
}

describe("buildQuizSession", () => {
  it("전체 5문제를 권역 라운드로빈과 혼합 모드로 만든다", () => {
    const session = buildQuizSession(entries, { mode: "mixed", region: "all", count: 5, seed: 42, now: 1000 });
    expect(session.questions).toHaveLength(5);
    expect(session.questions.map((question) => question.entryId)).toHaveLength(new Set(session.questions.map((q) => q.entryId)).size);
    expect(session.questions.map((question) => question.mode)).toEqual(["map", "meaning", "example", "map", "meaning"]);
    expect(new Set(session.questions.map((question) => primaryRegion(findEntry(question.entryId)))).size).toBe(5);
    expect(session.index).toBe(0);
    expect(session.answers).toEqual([]);
  });

  it("같은 시드와 시각이면 같은 세션을 만든다", () => {
    const opts = { mode: "mixed" as const, region: "all" as const, count: 5, seed: 7, now: 123456 };
    const a = buildQuizSession(entries, opts);
    const b = buildQuizSession(entries, opts);
    expect(a).toEqual(b);
    expect(a.id).toBe(b.id);
  });

  it("권역을 고르면 그 권역 대표 표현에서만 중복 없이 뽑는다", () => {
    const session = buildQuizSession(entries, { mode: "map", region: "gangwon", count: 5, seed: 11, now: 1000 });
    expect(session.questions).toHaveLength(5);
    for (const question of session.questions) {
      expect(primaryRegion(findEntry(question.entryId))).toBe("gangwon");
    }
    expect(new Set(session.questions.map((q) => q.entryId)).size).toBe(5);
  });

  it("요청 개수가 권역 표현 수보다 많으면 있는 만큼만 만든다", () => {
    const session = buildQuizSession(entries, { mode: "map", region: "jeju", count: 20, seed: 1, now: 1 });
    expect(session.questions).toHaveLength(10);
  });
});

describe("문제 선택지", () => {
  it("지도 문제는 6개 권역이 선택지이고 acceptedRegions 전부가 정답이다", () => {
    const multi = findEntry("gyeongsang-10"); // 무시: 경상·전라
    expect(multi.acceptedRegions).toEqual(["gyeongsang", "jeolla"]);
    const session = buildQuizSession([multi], { mode: "map", region: "all", count: 1, seed: 1, now: 10 });
    const question = session.questions[0]!;
    expect(question.mode).toBe("map");
    expect(question.prompt).toBe("무시");
    expect(question.choices.map((choice) => choice.id)).toEqual([...REGION_IDS]);
    expect(question.choices).toHaveLength(6);
    expect(question.correctIds).toEqual(["gyeongsang", "jeolla"]);
    expect(question.hint).toBe(multi.hint);
  });

  it("뜻 문제는 보기 4개, 정답 1개, 중복 없는 표준어 뜻을 쓴다", () => {
    const session = buildQuizSession(entries, { mode: "meaning", region: "jeolla", count: 10, seed: 3, now: 10 });
    const question = session.questions.find((item) => item.entryId === "jeolla-08")!;
    expect(question.mode).toBe("meaning");
    expect(question.prompt).toBe("갱이");
    expect(question.choices).toHaveLength(4);
    expect(new Set(question.choices.map((choice) => choice.label)).size).toBe(4);
    expect(question.correctIds).toEqual(["jeolla-08"]);
    expect(question.choices.find((choice) => choice.id === "jeolla-08")?.label).toBe("장아찌");
    expect(question.hint).toBeUndefined();
  });

  it("예문 문제는 표준어 예문의 뜻 부분을 빈칸으로 바꾸고 지역 말 4개를 보여 준다", () => {
    const session = buildQuizSession(entries, { mode: "example", region: "jeju", count: 10, seed: 5, now: 10 });
    const question = session.questions.find((item) => item.entryId === "jeju-08")!;
    expect(question.mode).toBe("example");
    expect(question.prompt).toBe("_____를 쪄서 먹었다.");
    expect(question.prompt).not.toContain("감자");
    expect(question.choices).toHaveLength(4);
    expect(new Set(question.choices.map((choice) => choice.label)).size).toBe(4);
    expect(question.choices.map((choice) => choice.label)).toContain("지슬");
    expect(question.correctIds).toEqual(["jeju-08"]);
    expect(question.hint).toContain("감자");
    for (const choice of question.choices) {
      if (choice.id === "jeju-08") continue;
      expect(findEntry(choice.id).standard).not.toBe("감자");
    }
  });

  it("예문 보기에는 같은 표준어 뜻을 가진 다른 지역 말을 넣지 않는다", () => {
    // 그라제(전라)와 그러게(수도권)는 둘 다 '그렇지'라서 같은 빈칸에 들어갈 수 있다.
    expect(findEntry("jeolla-03").standard).toBe("그렇지");
    expect(findEntry("capital-01").standard).toBe("그렇지");
    const session = buildQuizSession(entries, { mode: "example", region: "jeolla", count: 10, seed: 5, now: 10 });
    const question = session.questions.find((item) => item.entryId === "jeolla-03")!;
    expect(question.choices.map((choice) => choice.label)).not.toContain("그러게");
    expect(question.choices).toHaveLength(4);
    expect(question.hint).toContain("그렇지");
  });

  it("같은 표기를 쓰는 다른 권역 표현이 있어도 예문 보기 글자가 겹치지 않는다", () => {
    const session = buildQuizSession(entries, { mode: "example", region: "jeju", count: 10, seed: 9, now: 10 });
    const question = session.questions.find((item) => item.entryId === "jeju-05")!;
    const labels = question.choices.map((choice) => choice.label);
    expect(labels.filter((label) => label === "삼춘")).toHaveLength(1);
    expect(new Set(labels).size).toBe(4);
    expect(question.choices.find((choice) => choice.id === "jeju-05")?.label).toBe("삼춘");
  });

  it("뜻 오답은 같은 분류·다른 권역을 우선하고 글자 길이가 비슷한 것을 고른다", () => {
    const target = findEntry("chungcheong-10"); // 아유 = 아이고, 감탄
    const picked = pickDistractors(target, entries, (entry) => entry.standard, createRng(1));
    expect(picked).toHaveLength(3);
    for (const entry of picked) {
      expect(entry.category).toBe("exclamation");
      expect(entry.acceptedRegions.some((region) => target.acceptedRegions.includes(region))).toBe(false);
      expect(entry.standard).not.toBe(target.standard);
    }
    expect(picked.map((entry) => entry.standard).sort()).toEqual(["매우", "아주", "어머"].sort());
  });

  it("같은 분류의 다른 권역 표현이 부족하면 다른 권역·분류에서 채운다", () => {
    const target = findEntry("jeolla-09"); // 왕 = 아주, 감탄
    const picked = pickDistractors(target, entries, (entry) => entry.standard, createRng(2));
    expect(picked).toHaveLength(3);
    expect(new Set(picked.map((entry) => entry.id)).size).toBe(3);
    expect(new Set(picked.map((entry) => entry.standard)).size).toBe(3);
    expect(picked.every((entry) => entry.standard !== target.standard)).toBe(true);
  });
});

describe("gradeAnswer", () => {
  const mapQuestion = buildQuizSession([findEntry("gyeongsang-10")], {
    mode: "map",
    region: "all",
    count: 1,
    seed: 1,
    now: 1,
  }).questions[0]!;
  const meaningQuestion = buildQuizSession([findEntry("jeolla-03")], {
    mode: "meaning",
    region: "all",
    count: 1,
    seed: 1,
    now: 1,
  }).questions[0]!;

  it("지도 문제는 복수 정답 권역을 모두 인정한다", () => {
    expect(gradeAnswer(mapQuestion, "gyeongsang")).toBe(true);
    expect(gradeAnswer(mapQuestion, "jeolla")).toBe(true);
    expect(gradeAnswer(mapQuestion, "capital")).toBe(false);
  });

  it("뜻·예문 문제는 정답 1개만 인정하고 모르는 선택지는 오답 처리한다", () => {
    expect(meaningQuestion.mode).toBe("meaning");
    expect(gradeAnswer(meaningQuestion, "jeolla-03")).toBe(true);
    expect(gradeAnswer(meaningQuestion, "jeolla-04")).toBe(false);
    expect(gradeAnswer(meaningQuestion, "no-such-choice")).toBe(false);
  });
});

describe("보조 함수와 세션 검증", () => {
  it("blankOutStandard는 표준어 뜻을 빈칸으로 바꾼다", () => {
    const entry = findEntry("jeju-03");
    expect(blankOutStandard(entry)).toBe("_____께서 마당을 거니신다.");
    expect(blankOutStandard(entry, "（　　）")).toContain("（　　）");
  });

  it("모드 라벨을 한국어로 돌려준다", () => {
    expect(quizModeLabel("map")).toBe("지도에서 찾기");
    expect(quizModeLabel("mixed")).toBe("섞어서");
  });

  it("정상 세션을 통과시키고 손상된 세션은 거부한다", () => {
    const session = buildQuizSession(entries, { mode: "mixed", region: "all", count: 5, seed: 1, now: 2 });
    expect(isQuizSession(session)).toBe(true);
    expect(isQuizSession({ ...session, index: 99 })).toBe(false);
    expect(isQuizSession({ ...session, questions: [] })).toBe(false);
    expect(isQuizSession({ ...session, mode: "unknown" })).toBe(false);
    expect(isQuizSession({ ...session, answers: [{ entryId: "x", picked: [], correct: "yes" }] })).toBe(false);
    expect(isQuizSession({ ...session, answers: new Array(3).fill({ entryId: session.questions[0]!.entryId, picked: ["x"], correct: false }) })).toBe(false);

    const modes: QuizMode[] = session.questions.map((question) => question.mode);
    expect(modes).toContain("map");
    const copy = JSON.parse(JSON.stringify(session)) as QuizSession;
    expect(isQuizSession(copy)).toBe(true);
  });
});
