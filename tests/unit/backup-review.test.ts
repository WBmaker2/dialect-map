// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from "vitest";
import { AppStore } from "../../src/app/store";
import {
  BACKUP_FORMAT,
  BACKUP_VERSION,
  MAX_BACKUP_FILE_BYTES,
  createBackup,
  parseBackupText,
  validateBackup,
  type BackupInput,
} from "../../src/domain/backup";
import { buildQuizSession, isQuizSession } from "../../src/domain/quiz";
import {
  STORAGE_KEYS,
  loadCollection,
  loadCustomPacks,
  loadReviewList,
  loadSettings,
  saveReviewList,
} from "../../src/storage/local";
import {
  builtinPack,
  clone,
  exampleCustomPack,
  makeAudioMeta,
  makeCustomEntry,
  makeCustomPack,
} from "./helpers";

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  delete document.documentElement.dataset.theme;
  delete document.documentElement.dataset.fontSize;
  delete document.documentElement.dataset.reducedMotion;
});

function validInput(): BackupInput {
  return {
    collection: ["jeju-01", "jeju-01", "capital-01"],
    reviewList: ["gangwon-02"],
    settings: { fontSize: "lg", theme: "dark", reducedMotion: true, showReviewInfo: false },
    customPacks: [clone(exampleCustomPack)],
  };
}

function audioPack() {
  const base64 = Buffer.alloc(1024, 2).toString("base64");
  return makeCustomPack(
    [
      makeCustomEntry({
        id: "custom-audio-01",
        audio: makeAudioMeta({
          src: `data:audio/ogg;base64,${base64}`,
          durationSec: 2,
          speakerCredit: "동의한 화자",
          license: "written-consent",
        }),
      }),
    ],
    { packId: "custom-audio-pack", title: "음원 시험 팩" },
  );
}

describe("기기 백업 만들기와 검증", () => {
  it("도감·다시 볼 말·설정·교사 팩을 담고 결과·세션은 담지 않는다", () => {
    const text = createBackup(validInput(), "2026-12-30");
    const raw = JSON.parse(text) as Record<string, unknown>;
    expect(raw.format).toBe(BACKUP_FORMAT);
    expect(raw.version).toBe(BACKUP_VERSION);
    expect(raw.exportedAt).toBe("2026-12-30");
    expect(raw.collection).toEqual(["jeju-01", "capital-01"]);
    expect(raw.reviewList).toEqual(["gangwon-02"]);
    expect(raw.settings).toEqual(validInput().settings);
    expect((raw.customPacks as unknown[]).length).toBe(1);
    expect(text).not.toContain("correctCount");
    expect(text).not.toContain("quizResult");
    expect(text).not.toContain("quizSession");
  });

  it("정상 백업을 다시 읽고 교사 팩을 같은 규칙으로 검증한다", () => {
    const text = createBackup(validInput(), "2026-12-30");
    const result = parseBackupText(text, {
      today: "2026-12-30",
      existingIds: builtinPack.entries.map((entry) => entry.id),
      existingPackIds: [builtinPack.packId],
    });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.backup.collection).toEqual(["jeju-01", "capital-01"]);
      expect(result.backup.reviewList).toEqual(["gangwon-02"]);
      expect(result.backup.customPacks[0]!.packId).toBe(exampleCustomPack.packId);
    }
  });

  it("손상된 JSON·형식·버전·목록 형식이 틀린 백업을 거부한다", () => {
    expect(parseBackupText("{broken").ok).toBe(false);
    const badFormat = { ...JSON.parse(createBackup(validInput(), "2026-12-30")), format: "other" };
    expect(validateBackup(badFormat).ok).toBe(false);
    const badVersion = { ...JSON.parse(createBackup(validInput(), "2026-12-30")), version: 2 };
    expect(validateBackup(badVersion).ok).toBe(false);
    const badCollection = { ...JSON.parse(createBackup(validInput(), "2026-12-30")), collection: "nope" };
    expect(validateBackup(badCollection).ok).toBe(false);
    const badReview = { ...JSON.parse(createBackup(validInput(), "2026-12-30")), reviewList: [1, 2] };
    expect(validateBackup(badReview).ok).toBe(false);
    const badPacks = { ...JSON.parse(createBackup(validInput(), "2026-12-30")), customPacks: "nope" };
    expect(validateBackup(badPacks).ok).toBe(false);
    const badDate = { ...JSON.parse(createBackup(validInput(), "2026-12-30")), exportedAt: "2026-02-31" };
    expect(validateBackup(badDate).ok).toBe(false);
  });

  it("5MB가 넘는 파일과 5개를 넘는 교사 팩, 잘못된 교사 팩을 거부한다", () => {
    const tooBig = parseBackupText(" ".repeat(MAX_BACKUP_FILE_BYTES + 10));
    expect(tooBig.ok).toBe(false);
    if (!tooBig.ok) expect(tooBig.errors[0]).toContain("너무 커요");

    const raw = JSON.parse(createBackup(validInput(), "2026-12-30"));
    raw.customPacks = Array.from({ length: 6 }, (_, index) => ({
      ...clone(exampleCustomPack),
      packId: `custom-many-${index}`,
    }));
    const tooMany = validateBackup(raw);
    expect(tooMany.ok).toBe(false);
    if (!tooMany.ok) expect(tooMany.errors[0]).toContain("최대 5개");

    const invalidPack = JSON.parse(createBackup(validInput(), "2026-12-30"));
    invalidPack.customPacks[0].entries[0].cultureNote = "이 말은 사투리예요.";
    const invalid = validateBackup(invalidPack);
    expect(invalid.ok).toBe(false);
    if (!invalid.ok) expect(invalid.errors.some((error) => error.includes("교사 팩 1"))).toBe(true);
  });

  it("data URL 음원을 품은 교사 팩도 백업에 담고 검증한다", () => {
    const input = validInput();
    input.customPacks = [audioPack()];
    const text = createBackup(input, "2026-12-30");
    const result = parseBackupText(text, { today: "2026-12-30" });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.backup.customPacks[0]!.entries[0]!.audio?.src.startsWith("data:audio/ogg;base64,")).toBe(true);
    }
  });
});

describe("AppStore 백업 내보내기·복원", () => {
  it("내보낸 백업을 새 저장소에서 복원하면 도감·다시 볼 말·설정·팩이 돌아오고 세션은 비워진다", () => {
    const store = new AppStore();
    store.ensureTodayCollected();
    store.updateSettings({ theme: "dark", fontSize: "lg", reducedMotion: true, showReviewInfo: false });
    store.importCustomPack(exampleCustomPack);
    store.startQuiz({ mode: "map", region: "jeju", count: 5, seed: 4 });
    const question = store.quizSession!.questions[0]!;
    const wrongRegion = ["capital", "gangwon", "chungcheong", "jeolla", "gyeongsang", "jeju"].find(
      (region) => !question.correctIds.includes(region),
    )!;
    store.answerQuestion(wrongRegion);
    const backupText = store.exportBackupText();
    expect(store.reviewList).toEqual([question.entryId]);

    window.localStorage.clear();
    window.sessionStorage.clear();
    const fresh = new AppStore();
    // 복원하기 전 데이터와 섞이지 않도록 새 저장소에는 다른 값을 넣어 둔다.
    fresh.ensureTodayCollected();
    const parsed = parseBackupText(backupText, { today: fresh.localDate() });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    fresh.startQuiz({ mode: "map", region: "all", count: 5, seed: 99 });
    const result = fresh.importBackup(parsed.backup);
    expect(result.ok).toBe(true);
    expect(fresh.collection).toEqual(store.collection);
    expect(fresh.reviewList).toEqual([question.entryId]);
    expect(fresh.settings).toEqual({ fontSize: "lg", theme: "dark", reducedMotion: true, showReviewInfo: false });
    expect(fresh.customPacks).toHaveLength(1);
    expect(fresh.quizSession).toBeNull();
    expect(fresh.quizResult).toBeNull();
    expect(window.sessionStorage.getItem(STORAGE_KEYS.session)).toBeNull();
    expect(document.documentElement.dataset.theme).toBe("dark");
    expect(loadCollection()).toEqual(store.collection);
    expect(loadReviewList()).toEqual([question.entryId]);
    expect(loadSettings().theme).toBe("dark");
    expect(loadCustomPacks()).toHaveLength(1);

    // 다시 만든 저장소에서도 같은 상태가 복원된다.
    const reloaded = new AppStore();
    expect(reloaded.reviewList).toEqual([question.entryId]);
    expect(reloaded.customPacks).toHaveLength(1);
  });

  it("잘못된 백업은 거부하고 기존 데이터를 그대로 둔다", () => {
    const store = new AppStore();
    store.ensureTodayCollected();
    store.updateSettings({ theme: "dark" });
    store.importCustomPack(exampleCustomPack);
    const before = {
      collection: [...store.collection],
      settings: { ...store.settings },
      packs: store.customPacks.length,
    };
    const result = store.importBackup({
      format: "dialect-map-backup",
      version: 1,
      exportedAt: "2026-12-30",
      collection: ["jeju-01"],
      reviewList: [],
      settings: { theme: "light" },
      customPacks: [{ ...exampleCustomPack, packId: "bad pack id!" }],
    });
    expect(result.ok).toBe(false);
    expect(store.collection).toEqual(before.collection);
    expect(store.settings).toEqual(before.settings);
    expect(store.customPacks).toHaveLength(before.packs);
    expect(loadSettings().theme).toBe("dark");
  });

  it("백업에 없는 표현 id는 복원할 때 걸러 낸다", () => {
    const store = new AppStore();
    const raw = {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: "2026-12-30",
      collection: ["jeju-01", "no-such-entry"],
      reviewList: ["no-such-entry", "capital-01"],
      settings: { fontSize: "md", theme: "light", reducedMotion: false, showReviewInfo: true },
      customPacks: [],
    };
    expect(store.importBackup(raw).ok).toBe(true);
    expect(store.collection).toEqual(["jeju-01"]);
    expect(store.reviewList).toEqual(["capital-01"]);
  });

  it("data URL 음원이 담긴 교사 팩 백업도 복원 후 재생 가능한 형태로 남는다", () => {
    const store = new AppStore();
    expect(store.importCustomPack(audioPack()).ok).toBe(true);
    const text = store.exportBackupText();
    window.localStorage.clear();
    const fresh = new AppStore();
    const parsed = parseBackupText(text, { today: fresh.localDate() });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(fresh.importBackup(parsed.backup).ok).toBe(true);
    expect(fresh.getEntry("custom-audio-01")?.audio?.src.startsWith("data:audio/ogg;base64,")).toBe(true);
    expect(loadCustomPacks()[0]!.entries[0]!.audio?.license).toBe("written-consent");
  });
});

describe("다시 볼 말과 도전 모드", () => {
  it("틀린 문제의 표현만 다시 볼 말에 한 번 담고 저장한다", () => {
    const store = new AppStore();
    const session = store.startQuiz({ mode: "map", region: "jeju", count: 2, seed: 21 });
    const first = session.questions[0]!;
    const wrongRegion = ["capital", "gangwon", "chungcheong", "jeolla", "gyeongsang", "jeju"].find(
      (region) => !first.correctIds.includes(region),
    )!;
    store.answerQuestion(wrongRegion);
    expect(store.reviewList).toEqual([first.entryId]);
    expect(loadReviewList()).toEqual([first.entryId]);

    // 다음 문제를 맞히면 다시 볼 말에 더하지 않는다.
    store.nextQuestion();
    const second = session.questions[1]!;
    store.answerQuestion(second.correctIds[0]!);
    expect(store.reviewList).toEqual([first.entryId]);

    // 같은 표현이 다시 틀려도 중복으로 담지 않는다.
    store.startSingleQuiz(first.entryId, "map");
    store.answerQuestion(wrongRegion);
    expect(store.reviewList).toEqual([first.entryId]);
  });

  it("다시 볼 말을 낱개로 빼거나 전체를 비우고, 잘못된 저장 값은 걸러 읽는다", () => {
    const store = new AppStore();
    store.startSingleQuiz("jeju-01", "map");
    store.answerQuestion("capital");
    expect(store.reviewList).toEqual(["jeju-01"]);
    store.removeFromReview("jeju-01");
    expect(store.reviewList).toEqual([]);
    expect(loadReviewList()).toEqual([]);

    saveReviewList(["jeju-01", "capital-02"]);
    expect(store.importBackup({
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: "2026-12-30",
      collection: [],
      reviewList: ["jeju-01", "capital-02"],
      settings: { fontSize: "md", theme: "light", reducedMotion: false, showReviewInfo: true },
      customPacks: [],
    }).ok).toBe(true);
    expect(store.reviewList).toEqual(["jeju-01", "capital-02"]);
    store.clearReviewList();
    expect(store.reviewList).toEqual([]);
    expect(loadReviewList()).toEqual([]);

    window.localStorage.setItem(STORAGE_KEYS.review, JSON.stringify(["jeju-01", "jeju-01", "", 3, null]));
    expect(loadReviewList()).toEqual(["jeju-01"]);
    window.localStorage.setItem(STORAGE_KEYS.review, "{broken");
    expect(loadReviewList()).toEqual([]);
  });

  it("교사 팩을 지우면 그 팩에서 담은 다시 볼 말도 함께 빠진다", () => {
    const store = new AppStore();
    const pack = makeCustomPack([makeCustomEntry({ id: "custom-review-01", acceptedRegions: ["gangwon"] })], {
      packId: "custom-review-pack",
    });
    expect(store.importCustomPack(pack).ok).toBe(true);
    store.collectEntry("custom-review-01");
    store.startSingleQuiz("custom-review-01", "map");
    store.answerQuestion("capital");
    expect(store.reviewList).toEqual(["custom-review-01"]);
    expect(store.collection).toContain("custom-review-01");
    store.deleteCustomPack("custom-review-pack");
    expect(store.reviewList).toEqual([]);
    expect(store.collection).not.toContain("custom-review-01");
    expect(loadReviewList()).toEqual([]);
  });

  it("데이터 초기화는 다시 볼 말도 지운다", () => {
    const store = new AppStore();
    store.startSingleQuiz("jeju-01", "map");
    store.answerQuestion("capital");
    expect(store.reviewList).toEqual(["jeju-01"]);
    store.resetAllData();
    expect(store.reviewList).toEqual([]);
    expect(window.localStorage.getItem(STORAGE_KEYS.review)).toBeNull();
  });

  it("도전 모드 세션은 challenge=true를 저장하고 새로고침 뒤에도 유지된다", () => {
    const session = buildQuizSession(builtinPack.entries, {
      mode: "example",
      region: "all",
      count: 5,
      seed: 8,
      now: 100,
      challenge: true,
    });
    expect(session.challenge).toBe(true);
    expect(isQuizSession(session)).toBe(true);
    expect(isQuizSession({ ...session, challenge: "yes" })).toBe(false);
    expect(isQuizSession({ ...session, challenge: false })).toBe(true);

    const store = new AppStore();
    store.startQuiz({ mode: "map", region: "jeju", count: 5, seed: 3, challenge: true });
    expect(store.quizSession?.challenge).toBe(true);
    const resumed = new AppStore();
    expect(resumed.quizSession?.challenge).toBe(true);

    store.startQuiz({ mode: "map", region: "jeju", count: 5, seed: 4 });
    expect(store.quizSession?.challenge).toBeUndefined();
    expect(new AppStore().quizSession?.challenge).toBeUndefined();
  });
});
