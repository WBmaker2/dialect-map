// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { AppStore } from "../../src/app/store";
import {
  STORAGE_KEYS,
  clearAllLocal,
  clearSession,
  loadCollection,
  loadCustomPacks,
  loadSession,
  loadSettings,
  saveCollection,
  saveCustomPacks,
  saveSession,
  saveSettings,
  sanitizeSettings,
} from "../../src/storage/local";
import { buildQuizSession } from "../../src/domain/quiz";
import { builtinPack, exampleCustomPack, makeCustomPack, makeCustomEntry } from "./helpers";

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.fontSize;
  delete document.documentElement.dataset.reducedMotion;
});

describe("설정 저장과 복원", () => {
  it("기본 설정을 돌려주고 저장한 설정을 복원한다", () => {
    expect(loadSettings()).toEqual({ fontSize: "md", theme: "light", reducedMotion: false, showReviewInfo: true });
    saveSettings({ fontSize: "lg", theme: "dark", reducedMotion: true, showReviewInfo: false });
    expect(loadSettings()).toEqual({ fontSize: "lg", theme: "dark", reducedMotion: true, showReviewInfo: false });
  });

  it("손상된 JSON과 잘못된 값은 기본값으로 복구한다", () => {
    window.localStorage.setItem(STORAGE_KEYS.settings, "{broken-json");
    expect(loadSettings()).toEqual({ fontSize: "md", theme: "light", reducedMotion: false, showReviewInfo: true });
    expect(sanitizeSettings({ fontSize: "huge", theme: "purple", reducedMotion: "yes", showReviewInfo: 0 })).toEqual({
      fontSize: "md",
      theme: "light",
      reducedMotion: false,
      showReviewInfo: true,
    });
    expect(sanitizeSettings(null)).toEqual({ fontSize: "md", theme: "light", reducedMotion: false, showReviewInfo: true });
  });
});

describe("도감·교사 팩 저장", () => {
  it("손상된 도감 JSON은 빈 배열로, 중복·빈 값은 걸러 복원한다", () => {
    window.localStorage.setItem(STORAGE_KEYS.collection, "not json");
    expect(loadCollection()).toEqual([]);
    window.localStorage.setItem(STORAGE_KEYS.collection, JSON.stringify(["jeju-01", "jeju-01", "", 42, "jeju-03"]));
    expect(loadCollection()).toEqual(["jeju-01", "jeju-03"]);
    saveCollection(["a", "b", "a"]);
    expect(loadCollection()).toEqual(["a", "b"]);
  });

  it("저장된 교사 팩을 다시 검증하고 최대 5개만 읽는다", () => {
    const packs = Array.from({ length: 6 }, (_, index) =>
      makeCustomPack([makeCustomEntry({ id: `custom-${index}-01`, word: `표현${index}` })], {
        packId: `custom-pack-${index}`,
        title: `팩 ${index}`,
      }),
    );
    saveCustomPacks(packs);
    const loaded = loadCustomPacks();
    expect(loaded).toHaveLength(5);
    expect(loaded.map((pack) => pack.packId)).toEqual(["custom-pack-0", "custom-pack-1", "custom-pack-2", "custom-pack-3", "custom-pack-4"]);
  });

  it("손상되었거나 다른 팩과 id가 겹치는 교사 팩은 버린다", () => {
    const bad = { ...makeCustomPack([makeCustomEntry()]), format: "wrong" };
    const first = makeCustomPack([makeCustomEntry({ id: "custom-a-01" })], { packId: "custom-a" });
    const duplicateEntry = makeCustomPack([makeCustomEntry({ id: "custom-a-01" })], { packId: "custom-b" });
    window.localStorage.setItem(STORAGE_KEYS.customPacks, JSON.stringify([bad, first, duplicateEntry]));
    const loaded = loadCustomPacks();
    expect(loaded).toHaveLength(1);
    expect(loaded[0]!.packId).toBe("custom-a");
  });
});

describe("퀴즈 세션 저장", () => {
  const session = buildQuizSession(builtinPack.entries, { mode: "mixed", region: "all", count: 5, seed: 4, now: 100 });
  const answers = [
    { entryId: session.questions[0]!.entryId, picked: ["capital"], correct: false },
  ];
  const saved = { ...session, answers };

  it("sessionStorage에 저장하고 복원한다", () => {
    saveSession(saved);
    expect(window.sessionStorage.getItem(STORAGE_KEYS.session)).toBeTruthy();
    expect(window.localStorage.getItem(STORAGE_KEYS.session)).toBeNull();
    expect(loadSession()).toEqual(saved);
    clearSession();
    expect(loadSession()).toBeNull();
  });

  it("손상된 세션 JSON과 형식이 틀린 세션은 무시한다", () => {
    window.sessionStorage.setItem(STORAGE_KEYS.session, "{broken");
    expect(loadSession()).toBeNull();
    window.sessionStorage.setItem(STORAGE_KEYS.session, JSON.stringify({ id: "x", index: 999 }));
    expect(loadSession()).toBeNull();
  });
});

describe("AppStore", () => {
  it("설정을 문서와 저장소에 반영하고 새 저장소에서도 복원한다", () => {
    const store = new AppStore();
    store.updateSettings({ theme: "dark", fontSize: "lg", reducedMotion: true, showReviewInfo: false });
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(document.documentElement.dataset.fontSize).toBe("lg");
    expect(document.documentElement.dataset.reducedMotion).toBe("true");
    const next = new AppStore();
    expect(next.settings).toEqual({ fontSize: "lg", theme: "dark", reducedMotion: true, showReviewInfo: false });
  });

  it("오늘의 표현을 한 번만 도감에 담는다", () => {
    const store = new AppStore();
    const today = store.ensureTodayCollected();
    expect(store.collection).toEqual([today.entry.id]);
    store.ensureTodayCollected();
    expect(store.collection).toEqual([today.entry.id]);
    expect(loadCollection()).toEqual([today.entry.id]);
  });

  it("퀴즈를 풀면 해설에서 본 표현을 모으고 응답을 세션에 저장한다", () => {
    const store = new AppStore();
    const session = store.startQuiz({ mode: "map", region: "jeju", count: 5, seed: 5 });
    expect(session.questions).toHaveLength(5);
    expect(store.quizSession).not.toBeNull();

    const first = session.questions[0]!;
    const correctRegion = first.correctIds[0]!;
    store.answerQuestion(correctRegion);
    expect(store.quizSession?.answers).toHaveLength(1);
    expect(store.quizSession?.answers[0]?.correct).toBe(true);
    expect(store.collection).toContain(first.entryId);

    // 이미 답한 문제에 다시 응답해도 바뀌지 않는다.
    store.answerQuestion("capital");
    expect(store.quizSession?.answers).toHaveLength(1);
    expect(store.quizSession?.answers[0]?.correct).toBe(true);
  });

  it("새로고침을 가정해 새 Store를 만들면 진행 중인 퀴즈를 같은 문제로 복구한다", () => {
    const store = new AppStore();
    store.startQuiz({ mode: "mixed", region: "all", count: 5, seed: 12 });
    const question = store.quizSession!.questions[0]!;
    store.answerQuestion(question.correctIds[0]!);

    const resumed = new AppStore();
    expect(resumed.quizSession?.questions).toEqual(store.quizSession?.questions);
    expect(resumed.quizSession?.answers).toHaveLength(1);
    expect(resumed.quizSession?.index).toBe(0);
  });

  it("모든 문제를 마치면 사실만 담은 결과를 메모리에 두고 세션 저장을 지운다", () => {
    const store = new AppStore();
    store.startQuiz({ mode: "map", region: "all", count: 5, seed: 21 });
    store.answerQuestion(store.quizSession!.questions[0]!.correctIds[0]!);
    store.nextQuestion();

    for (let step = 1; step < 5; step += 1) {
      const current = store.quizSession!;
      const question = current.questions[current.index]!;
      const wrongRegion = ["capital", "gangwon", "chungcheong", "jeolla", "gyeongsang", "jeju"].find(
        (region) => !question.correctIds.includes(region),
      )!;
      const picked = step === 4 ? wrongRegion : question.correctIds[0]!;
      store.answerQuestion(picked);
      store.nextQuestion();
    }

    expect(store.quizSession).toBeNull();
    expect(store.quizResult).not.toBeNull();
    expect(store.quizResult?.total).toBe(5);
    expect(store.quizResult?.correctCount).toBe(4);
    expect(store.quizResult?.pieceCount).toBe(5);
    expect(store.quizResult?.wrongEntryIds).toHaveLength(1);
    expect(window.sessionStorage.getItem(STORAGE_KEYS.session)).toBeNull();

    // 결과(맞힌 개수)는 localStorage 어디에도 남지 않는다.
    for (let index = 0; index < window.localStorage.length; index += 1) {
      const key = window.localStorage.key(index)!;
      expect(window.localStorage.getItem(key)).not.toContain("correctCount");
    }
    expect(store.collection).toHaveLength(5);
  });

  it("단일 문제는 오늘의 표현·사전에서 고른 표현 하나만 낸다", () => {
    const store = new AppStore();
    const session = store.startSingleQuiz("jeju-01", "map");
    expect(session?.questions).toHaveLength(1);
    expect(session?.questions[0]?.entryId).toBe("jeju-01");
    store.answerQuestion("capital");
    store.nextQuestion();
    expect(store.quizResult?.total).toBe(1);
    expect(store.quizResult?.correctCount).toBe(0);
    expect(store.quizResult?.pieceCount).toBe(1);
    expect(store.collection).toContain("jeju-01");
  });

  it("교사 팩을 더하면 전체 표현과 퀴즈 풀에 반영하고, 지우면 관련 퀴즈를 정리한다", () => {
    const store = new AppStore();
    expect(store.allEntries).toHaveLength(60);
    const result = store.importCustomPack(exampleCustomPack);
    expect(result.ok).toBe(true);
    expect(store.allEntries).toHaveLength(62);
    expect(store.getEntry("custom-example-01")?.word).toBe("그래이");
    expect(loadCustomPacks()).toHaveLength(1);

    store.collectEntry("custom-example-01");
    expect(store.collection).toContain("custom-example-01");
    store.startSingleQuiz("custom-example-01", "map");
    expect(store.quizSession?.questions[0]?.entryId).toBe("custom-example-01");
    store.deleteCustomPack("custom-example-pack");
    expect(store.allEntries).toHaveLength(60);
    expect(store.quizSession).toBeNull();
    expect(store.collection).not.toContain("custom-example-01");
    expect(loadCustomPacks()).toHaveLength(0);
  });

  it("잘못된 교사 팩은 저장하지 않고 오류를 돌려준다", () => {
    const store = new AppStore();
    const result = store.importCustomPack({ format: "dialect-pack", version: 1, title: "x" });
    expect(result.ok).toBe(false);
    expect(store.customPacks).toHaveLength(0);
  });

  it("도감 초기화는 도감만 비우고 설정은 남긴다", () => {
    const store = new AppStore();
    store.ensureTodayCollected();
    store.updateSettings({ theme: "dark" });
    store.resetCollection();
    expect(store.collection).toEqual([]);
    expect(store.settings.theme).toBe("dark");
    expect(loadCollection()).toEqual([]);
  });

  it("데이터 초기화는 도감·설정·교사 팩·세션을 모두 지운다", () => {
    const store = new AppStore();
    store.ensureTodayCollected();
    store.updateSettings({ theme: "dark", fontSize: "lg" });
    store.importCustomPack(exampleCustomPack);
    store.startQuiz({ mode: "map", region: "all", count: 5, seed: 1 });

    store.resetAllData();
    expect(store.collection).toEqual([]);
    expect(store.customPacks).toEqual([]);
    expect(store.quizSession).toBeNull();
    expect(store.settings).toEqual({ fontSize: "md", theme: "light", reducedMotion: false, showReviewInfo: true });
    expect(document.documentElement.dataset.theme).toBe("light");
    expect(window.localStorage.getItem(STORAGE_KEYS.collection)).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEYS.customPacks)).toBeNull();
    expect(window.localStorage.getItem(STORAGE_KEYS.settings)).toBeNull();
    expect(window.sessionStorage.getItem(STORAGE_KEYS.session)).toBeNull();
  });

  it("clearAllLocal은 저장 키를 모두 지운다", () => {
    saveSettings({ fontSize: "lg", theme: "dark", reducedMotion: false, showReviewInfo: true });
    saveCollection(["jeju-01"]);
    saveCustomPacks([makeCustomPack()]);
    saveSession(buildQuizSession(builtinPack.entries, { mode: "map", region: "all", count: 5, seed: 1 }));
    clearAllLocal();
    expect(window.localStorage.length).toBe(0);
    expect(window.sessionStorage.length).toBe(0);
  });
});
