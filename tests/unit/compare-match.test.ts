import { describe, expect, it } from "vitest";
import { COMPARE_GROUPS } from "../../src/data/compare-groups";
import {
  buildCompareQuestions,
  gradeCompareAnswer,
  resolveCompareGroups,
} from "../../src/domain/compare";
import { buildMatchDeck } from "../../src/domain/match";
import { createRng } from "../../src/domain/quiz";
import { primaryRegion } from "../../src/domain/entries";
import { builtinPack, clone, makeEntry } from "./helpers";

const entries = builtinPack.entries;

describe("같은 뜻 비교 묶음", () => {
  it("8개 묶음의 모든 표현 id가 내장 팩에 있고 묶음마다 2개 이상 표현이 있다", () => {
    expect(COMPARE_GROUPS).toHaveLength(8);
    const views = resolveCompareGroups(COMPARE_GROUPS, entries);
    expect(views).toHaveLength(8);
    for (const view of views) {
      expect(view.entries.length, view.group.id).toBeGreaterThanOrEqual(2);
      expect(view.entries.length).toBe(view.group.entryIds.length);
    }
  });

  it("비교 퀴즈는 quiz가 있는 4개 묶음으로 문제를 만들고 보기 4개·정답 2개를 준다", () => {
    const questions = buildCompareQuestions(COMPARE_GROUPS, entries, createRng(42));
    expect(questions).toHaveLength(4);
    expect(new Set(questions.map((question) => question.groupId)).size).toBe(4);
    for (const question of questions) {
      expect(question.mode).toBe("compare");
      expect(question.choices).toHaveLength(4);
      expect(question.correctIds).toHaveLength(2);
      expect(new Set(question.choices.map((choice) => choice.id)).size).toBe(4);
      expect(new Set(question.choices.map((choice) => choice.label)).size).toBe(4);
      for (const id of question.correctIds) {
        expect(question.choices.some((choice) => choice.id === id)).toBe(true);
        expect(entries.find((entry) => entry.id === id)?.word).toBe(
          question.choices.find((choice) => choice.id === id)?.label,
        );
      }
      const group = COMPARE_GROUPS.find((item) => item.id === question.groupId)!;
      for (const choice of question.choices) {
        if (question.correctIds.includes(choice.id)) continue;
        expect(group.entryIds).not.toContain(choice.id);
        expect(question.correctIds).not.toContain(choice.id);
      }
    }
  });

  it("같은 시드면 같은 비교 퀴즈가 나온다", () => {
    const a = buildCompareQuestions(COMPARE_GROUPS, entries, createRng(7));
    const b = buildCompareQuestions(COMPARE_GROUPS, entries, createRng(7));
    expect(a).toEqual(b);
  });

  it("표현이 2개보다 적게 남은 묶음은 비교 퀴즈 문제에서 빠진다", () => {
    const customGroups = clone(COMPARE_GROUPS).map((group) =>
      group.id === "geurae" ? { ...group, entryIds: [group.entryIds[0]!] } : group,
    );
    const questions = buildCompareQuestions(customGroups, entries, createRng(1));
    expect(questions).toHaveLength(3);
    expect(questions.some((question) => question.groupId === "geurae")).toBe(false);
  });

  it("비교 퀴즈 채점은 정확히 정답 2개를 골랐을 때만 맞다", () => {
    const question = buildCompareQuestions(COMPARE_GROUPS, entries, createRng(42))[0]!;
    const [first, second] = question.correctIds;
    const wrong = question.choices.find((choice) => !question.correctIds.includes(choice.id))!;
    expect(gradeCompareAnswer(question, [first!, second!])).toBe(true);
    expect(gradeCompareAnswer(question, [second!, first!])).toBe(true);
    expect(gradeCompareAnswer(question, [first!, wrong.id])).toBe(false);
    expect(gradeCompareAnswer(question, [first!])).toBe(false);
    expect(gradeCompareAnswer(question, [first!, second!, wrong.id])).toBe(false);
    expect(gradeCompareAnswer(question, [first!, first!])).toBe(false);
  });
});

describe("짝짓기 퍼즐 덱", () => {
  it("기본 12쌍(24장)을 만들고 각 쌍은 지역 말 카드와 표준어 카드 한 장씩이다", () => {
    const deck = buildMatchDeck(entries, { seed: 123 });
    expect(deck.entries).toHaveLength(12);
    expect(deck.cards).toHaveLength(24);
    expect(new Set(deck.cards.map((card) => card.id)).size).toBe(24);
    for (const entry of deck.entries) {
      const cards = deck.cards.filter((card) => card.pairId === entry.id);
      expect(cards).toHaveLength(2);
      expect(cards.map((card) => card.kind).sort()).toEqual(["dialect", "standard"]);
      expect(cards.find((card) => card.kind === "dialect")?.label).toBe(entry.word);
      expect(cards.find((card) => card.kind === "standard")?.label).toBe(entry.standard);
    }
  });

  it("같은 표기·같은 표준어 뜻이 두 번 나오지 않는다", () => {
    const deck = buildMatchDeck(entries, { seed: 9 });
    const words = deck.entries.map((entry) => entry.word);
    const standards = deck.entries.map((entry) => entry.standard);
    expect(new Set(words).size).toBe(words.length);
    expect(new Set(standards).size).toBe(standards.length);
  });

  it("6개 권역에서 두 쌍씩 고르게 뽑는다", () => {
    const deck = buildMatchDeck(entries, { seed: 5 });
    const counts = new Map<string, number>();
    for (const entry of deck.entries) {
      const region = primaryRegion(entry);
      counts.set(region, (counts.get(region) ?? 0) + 1);
    }
    expect([...counts.values()].sort()).toEqual([2, 2, 2, 2, 2, 2]);
  });

  it("같은 시드면 같은 덱이고, 다른 시드면 섞인 순서가 달라진다", () => {
    const a = buildMatchDeck(entries, { seed: 11 });
    const b = buildMatchDeck(entries, { seed: 11 });
    const c = buildMatchDeck(entries, { seed: 12 });
    expect(a.cards).toEqual(b.cards);
    expect(a.entries).toEqual(b.entries);
    expect(a.cards.map((card) => card.id)).not.toEqual(c.cards.map((card) => card.id));
  });

  it("표현이 적은 팩에서는 있는 만큼만 짝을 만든다", () => {
    const few = [makeEntry({ id: "few-01", word: "가", standard: "가다" }), makeEntry({ id: "few-02", word: "나", standard: "나다" })];
    const deck = buildMatchDeck(few, { pairs: 12, seed: 1 });
    expect(deck.entries).toHaveLength(2);
    expect(deck.cards).toHaveLength(4);
  });
});
