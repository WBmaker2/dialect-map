import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { expect, test, type Page } from "@playwright/test";

const EXAMPLE_PACK_PATH = resolve(process.cwd(), "public/examples/custom-pack-example.json");

type StoredSession = {
  questions: { entryId: string; mode: "map" | "meaning" | "example"; correctIds: string[] }[];
  index: number;
  answers: unknown[];
};

async function session(page: Page): Promise<StoredSession> {
  return page.evaluate(() => JSON.parse(sessionStorage.getItem("dialect-map:v1:session") ?? "null"));
}

async function collection(page: Page): Promise<string[]> {
  return page.evaluate(() => JSON.parse(localStorage.getItem("dialect-map:v1:collection") ?? "[]"));
}

async function gotoHome(page: Page): Promise<void> {
  await page.goto("/#/home");
  await expect(page.locator(".hero__title")).toBeVisible();
}

async function startQuiz(page: Page, mode: "map" | "meaning" | "example" | "mixed", region = "all"): Promise<void> {
  await page.goto(`/#/quiz?mode=${mode}&region=${region}`);
  await expect(page.locator(".quiz-setup")).toBeVisible();
  await page.getByRole("button", { name: "5문제 시작" }).click();
  await expect(page.locator(".quiz-page")).toBeVisible();
}

async function answerCurrent(page: Page, correct: boolean): Promise<void> {
  const current = await session(page);
  const question = current.questions[current.index]!;
  if (question.mode === "map") {
    const allRegions = ["capital", "gangwon", "chungcheong", "jeolla", "gyeongsang", "jeju"];
    const region = correct
      ? question.correctIds[0]!
      : allRegions.find((id) => !question.correctIds.includes(id))!;
    await page.locator(`.region-btn--${region}`).click();
  } else {
    let picked = question.correctIds[0]!;
    if (!correct) {
      const card = page.locator(".choice-card").filter({ hasNot: page.locator(`input[value="${picked}"]`) }).first();
      await card.click();
      await expect(page.locator(".explanation-card")).toBeVisible();
      return;
    }
    await page.locator(".choice-card").filter({ has: page.locator(`input[value="${picked}"]`) }).click();
  }
  await expect(page.locator(".explanation-card")).toBeVisible();
}

async function nextQuestion(page: Page): Promise<void> {
  await page.locator(".explanation-footer .btn-primary").click();
}

test.describe("방언 지도 — 말의 고향 찾기", () => {
  test("홈 오늘의 방언 → 이 말로 퀴즈 보기 → 단일 문제와 보기 표시", async ({ page }) => {
    await gotoHome(page);
    await expect(page.locator(".today-card")).toBeVisible();
    const word = (await page.locator(".today-card__word").innerText()).trim();
    expect(word.length).toBeGreaterThan(2);

    await page.getByRole("button", { name: "이 말로 퀴즈 보기" }).click();
    await expect(page.locator(".quiz-page")).toBeVisible();
    await expect(page.locator(".quiz-count")).toHaveText("1 / 1");
    await expect(page.locator(".question-word")).toHaveText(word);
    await expect(page.locator(".dialect-map")).toBeVisible();
    await expect(page.locator(".region-picker .region-btn")).toHaveCount(6);
    expect(await collection(page)).toHaveLength(1);
  });

  test("전체 지도 퀴즈: 권역 버튼으로 답하면 해설 카드와 말 조각이 나타난다", async ({ page }) => {
    await startQuiz(page, "map", "all");
    const current = await session(page);
    expect(current.questions).toHaveLength(5);
    await expect(page.locator(".quiz-count")).toHaveText("1 / 5");
    await expect(page.locator(".region-picker .region-btn")).toHaveCount(6);
    await expect(page.locator(".dialect-map [data-region]")).toHaveCount(6);

    const question = current.questions[0]!;
    await answerCurrent(page, true);
    await expect(page.locator(".explanation-card__title")).toHaveText("정답이에요");
    await expect(page.locator(".explanation-card__title")).toBeFocused();
    await expect(page.locator(".explanation-card")).toContainText("출처");
    await expect(page.locator(".explanation-card")).toContainText("예시 데이터");
    expect(await collection(page)).toContain(question.entryId);

    await nextQuestion(page);
    await expect(page.locator(".quiz-count")).toHaveText("2 / 5");
    await expect(page.locator(".quiz-title")).toBeFocused();
    expect(await page.evaluate(() => window.scrollY < 40)).toBe(true);
  });

  test("뜻 고르기·예문 채우기 한 세션씩 완료하고 결과에 사실만 표시한다", async ({ page }) => {
    await startQuiz(page, "meaning", "jeolla");
    for (let i = 0; i < 5; i += 1) {
      await answerCurrent(page, i < 3);
      await expect(page.locator(".explanation-card__title")).toBeVisible();
      await nextQuestion(page);
      if (i < 4) await expect(page.locator(".explanation-card")).toHaveCount(0);
    }
    await expect(page.locator(".quiz-result-page")).toBeVisible();
    await expect(page.locator(".result-line").first()).toContainText("5문제 중 3개");
    await expect(page.locator(".result-line").nth(1)).toContainText("말 조각 5개");
    await expect(page.getByRole("button", { name: /틀린 표현 다시 보기/ })).toBeVisible();
    await page.getByRole("button", { name: /틀린 표현 다시 보기/ }).click();
    await expect(page.locator("#wrong-review-panel")).toBeVisible();
    await expect(page.locator("#wrong-review-panel .wrong-review")).toHaveCount(2);

    // 결과는 저장하지 않는다.
    expect(await page.evaluate(() => sessionStorage.getItem("dialect-map:v1:session"))).toBeNull();
    const stored = await page.evaluate(() => Object.keys(localStorage).map((key) => `${key}:${localStorage.getItem(key)}`).join("\n"));
    expect(stored).not.toContain("correctCount");
    await expect(page.locator("body")).not.toContainText("합격");
    await expect(page.locator("body")).not.toContainText("등급");

    await page.getByRole("button", { name: "새 퀴즈 시작" }).click();
    await expect(page.locator(".quiz-setup")).toBeVisible();

    await startQuiz(page, "example", "all");
    await expect(page.locator(".question-sentence .blank-word")).toBeVisible();
    await expect(page.locator(".question-hint")).toContainText("이 지역 말의 뜻은");
    for (let i = 0; i < 5; i += 1) {
      await answerCurrent(page, true);
      await nextQuestion(page);
    }
    await expect(page.locator(".quiz-result-page")).toBeVisible();
    await expect(page.locator(".result-line").first()).toContainText("5문제 중 5개");
  });

  test("복수 지역 표현은 어느 권역을 골라도 정답이고 안내 문구를 보여 준다", async ({ page }) => {
    await page.goto("/#/dictionary");
    await expect(page.locator(".dictionary-page")).toBeVisible();
    await page.fill("#dict-search", "무시");
    await expect(page.locator(".result-count")).toHaveText("표현 1개");
    await page.locator(".entry-row").first().click();
    await expect(page.locator("dialog.dialog--entry[open]")).toBeVisible();
    await page.locator("dialog.dialog--entry[open]").getByRole("button", { name: "이 말로 문제 풀기" }).click();

    await expect(page.locator(".quiz-count")).toHaveText("1 / 1");
    await page.locator(".region-btn--jeolla").click();
    await expect(page.locator(".explanation-card__title")).toHaveText("정답이에요");
    await expect(page.locator(".explanation-card__summary")).toContainText("주로 경상·전라");
    await expect(page.locator(".multi-region-note")).toContainText("다른 지역에서도 쓸 수 있어요");
  });

  test("오디오: 듣기 전 재생 없음, 클릭 시 재생·정지, 음원 없는 항목은 버튼 없음", async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as Record<string, unknown>;
      w.__audioPlayCalls = 0;
      w.__audioPauseCalls = 0;
      class FakeAudio extends EventTarget {
        src = "";
        preload = "";
        currentTime = 0;
        paused = true;
        load(): void {}
        play(): Promise<void> {
          w.__audioPlayCalls = (w.__audioPlayCalls as number) + 1;
          this.paused = false;
          this.dispatchEvent(new Event("playing"));
          return Promise.resolve();
        }
        pause(): void {
          w.__audioPauseCalls = (w.__audioPauseCalls as number) + 1;
          this.paused = true;
        }
      }
      w.Audio = FakeAudio;
    });

    // 내장 예시 팩에는 음원이 없으므로 버튼 대신 텍스트 안내만 보인다.
    await gotoHome(page);
    await page.getByRole("button", { name: "카드 보기" }).click();
    await expect(page.locator("dialog.dialog--entry[open]")).toBeVisible();
    await expect(page.locator("dialog.dialog--entry[open] .btn-audio")).toHaveCount(0);
    await expect(page.locator("dialog.dialog--entry[open] .text-mode-note")).toContainText("예문으로 확인해 주세요");
    expect(await page.evaluate(() => (window as unknown as Record<string, number>).__audioPlayCalls)).toBe(0);
    await page.keyboard.press("Escape");

    // 음원 메타가 있는 교사 팩을 불러온다.
    const audioPack = {
      format: "dialect-pack",
      version: 1,
      packId: "custom-audio-e2e",
      title: "오디오 시험 팩",
      description: "오디오 버튼 동작을 시험하기 위한 팩입니다.",
      isSample: false,
      publishedAt: "2026-12-30",
      sources: [
        { id: "src-e2e", title: "시험 자료", publisher: "시험 기관", retrievedAt: "2026-12-30" },
      ],
      entries: [
        {
          id: "audio-e2e-01",
          word: "소리말",
          standard: "소리",
          exampleDialect: "소리말, 함께 가자.",
          exampleStandard: "소리, 함께 가자.",
          acceptedRegions: ["jeju"],
          category: "daily",
          cultureNote: "오디오 버튼을 시험하기 위한 표현이에요.",
          sources: ["src-e2e"],
          review: { reviewers: ["시험 검토"], reviewedAt: "2026-12-30" },
          reviewStatus: "reviewed",
          audio: {
            src: "audio/dialect/audio-e2e-01.mp3",
            durationSec: 1,
            speakerCredit: "시험 화자",
            license: "CC0-1.0",
          },
        },
      ],
    };
    await page.goto("/#/teacher?tab=pack");
    await expect(page.locator(".pack-panel")).toBeVisible();
    await page.setInputFiles("#pack-file", {
      name: "audio-pack.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(audioPack)),
    });
    await expect(page.locator(".pack-card__head h4")).toContainText("오디오 시험 팩");

    await page.goto("/#/dictionary");
    await page.fill("#dict-search", "소리말");
    await expect(page.locator(".result-count")).toHaveText("표현 1개");
    await page.locator(".entry-row").first().click();
    const dialog = page.locator("dialog.dialog--entry[open]");
    const audioButton = dialog.locator(".btn-audio");
    await expect(audioButton).toBeVisible();
    await expect(audioButton).toHaveAttribute("aria-pressed", "false");
    await expect(audioButton).toContainText("듣기");
    await expect(dialog.locator(".audio-control__meta")).toContainText("시험 화자");
    expect(await page.evaluate(() => (window as unknown as Record<string, number>).__audioPlayCalls)).toBe(0);

    await audioButton.click();
    await expect(audioButton).toHaveAttribute("aria-pressed", "true");
    await expect(audioButton).toContainText("정지");
    expect(await page.evaluate(() => (window as unknown as Record<string, number>).__audioPlayCalls)).toBe(1);

    await audioButton.click();
    await expect(audioButton).toHaveAttribute("aria-pressed", "false");
    await expect(audioButton).toContainText("듣기");
    expect(await page.evaluate(() => (window as unknown as Record<string, number>).__audioPauseCalls)).toBeGreaterThanOrEqual(1);
  });

  test("말 사전 검색·권역 필터·카드 열기, 사전 열람은 도감에 담기지 않는다", async ({ page }) => {
    await gotoHome(page);
    expect(await collection(page)).toHaveLength(1);
    await page.getByRole("link", { name: "말 사전" }).click();
    await expect(page.locator(".dictionary-page")).toBeVisible();
    await expect(page.locator(".result-count")).toHaveText("표현 60개");

    await page.fill("#dict-search", "정구지");
    await expect(page.locator(".result-count")).toHaveText("표현 1개");
    await expect(page.locator(".entry-row__word")).toHaveText("정구지");
    await page.fill("#dict-search", "");
    await page.selectOption("#dict-region", "jeju");
    await page.selectOption("#dict-category", "food");
    await expect(page.locator(".entry-row__word")).toHaveText(["지슬", "감저"]);

    await page.locator(".entry-row").first().click();
    const dialog = page.locator("dialog.dialog--entry[open]");
    await expect(dialog.locator(".dialog__title")).toHaveText("지슬");
    await expect(dialog).toContainText("우리말샘");
    await expect(dialog).toContainText("예시 검토");
    await expect(dialog).toContainText("예시 데이터");
    await expect(dialog.locator(".inline-note")).toContainText("도감에 담기지 않아요");
    expect(await collection(page)).toHaveLength(1);
  });

  test("도감 진행은 새로고침 후에도 유지되고 초기화는 2차 확인을 거친다", async ({ page }) => {
    await gotoHome(page);
    expect(await collection(page)).toHaveLength(1);
    await page.getByRole("link", { name: "말 조각 도감" }).click();
    await expect(page.locator(".collection-page")).toBeVisible();
    await expect(page.locator(".collection-summary__count")).toHaveText("1 / 60");
    await expect(page.locator(".piece-card.is-seen")).toHaveCount(1);
    await expect(page.locator(".piece-card.is-locked")).toHaveCount(59);
    await expect(page.locator(".piece-card.is-locked .piece-card__locked-label").first()).toHaveText("아직 만나지 못한 말");

    await page.reload();
    await expect(page.locator(".collection-summary__count")).toHaveText("1 / 60");
    await expect(page.locator(".piece-card.is-seen")).toHaveCount(1);

    await page.getByRole("button", { name: "도감 초기화" }).click();
    await expect(page.locator("dialog.dialog--confirm[open]")).toBeVisible();
    await page.getByRole("button", { name: "그대로 두기" }).click();
    await expect(page.locator("dialog.dialog--confirm[open]")).toHaveCount(0);
    expect(await collection(page)).toHaveLength(1);

    await page.getByRole("button", { name: "도감 초기화" }).click();
    await page.getByRole("button", { name: "도감 비우기" }).click();
    await expect(page.locator(".collection-summary__count")).toHaveText("0 / 60");
    expect(await collection(page)).toEqual([]);
  });

  test("교사 팩: 정상 JSON은 배지와 함께 추가되고 잘못된 JSON은 전체 거부된다", async ({ page }) => {
    await page.goto("/#/teacher?tab=pack");
    await expect(page.locator(".pack-panel")).toBeVisible();
    await expect(page.locator(".count-pill")).toHaveText("0 / 5");

    await page.setInputFiles("#pack-file", EXAMPLE_PACK_PATH);
    await expect(page.locator(".count-pill")).toHaveText("1 / 5");
    await expect(page.locator(".pack-card__head h4")).toContainText("우리 반 지역 말 팩");
    await expect(page.locator(".pack-card .badge-custom")).toContainText("교사 추가 팩");
    await expect(page.locator(".pack-card__meta")).toContainText("표현 2개");

    const invalid = JSON.parse(readFileSync(EXAMPLE_PACK_PATH, "utf8")) as {
      packId: string;
      title: string;
      sources: { id: string }[];
      entries: Record<string, unknown>[];
    };
    invalid.packId = "custom-bad-e2e";
    invalid.title = "잘못된 팩";
    invalid.entries = [
      {
        ...invalid.entries[0],
        id: "bad-e2e-01",
        sources: [],
        review: { reviewers: [], reviewedAt: "2026-02-31" },
        reviewStatus: "draft",
      },
    ];
    await page.setInputFiles("#pack-file", {
      name: "bad-pack.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(invalid)),
    });
    await expect(page.locator(".error-panel")).toBeVisible();
    expect(await page.locator(".error-panel li").count()).toBeGreaterThanOrEqual(3);
    await expect(page.locator(".count-pill")).toHaveText("1 / 5");
    await expect(page.locator(".pack-card")).toHaveCount(1);

    await page.goto("/#/dictionary");
    await page.fill("#dict-search", "그래이");
    await expect(page.locator(".result-count")).toHaveText("표현 1개");
    await expect(page.locator(".entry-row .badge-custom")).toContainText("교사 추가 팩");
  });

  test("말 카드 인쇄: A4 4장/페이지 미리보기와 인쇄 전용 화면", async ({ page }) => {
    await page.goto("/#/teacher?tab=print");
    await expect(page.locator(".print-panel")).toBeVisible();
    await expect(page.locator(".print-summary")).toContainText("말 카드 60장");
    await expect(page.locator(".print-summary")).toContainText("A4 15쪽");
    await expect(page.locator(".print-preview .print-sheet")).toHaveCount(15);
    await expect(page.locator(".print-preview .print-sheet").first().locator(".print-card")).toHaveCount(4);
    await expect(page.locator(".print-preview .print-card").first()).toContainText("정답");
    await expect(page.locator(".print-preview .print-card").first()).toContainText("출처");

    await page.selectOption("#print-region", "jeju");
    await expect(page.locator(".print-summary")).toContainText("말 카드 10장");
    await expect(page.locator(".print-summary")).toContainText("A4 3쪽");
    await page.locator("#print-answers").uncheck();
    await expect(page.locator(".print-preview .print-card").first()).not.toContainText("정답");
    await expect(page.locator(".print-preview .print-card").first()).toContainText("출처");

    await page.emulateMedia({ media: "print" });
    await expect(page.locator("#app")).toBeHidden();
    await expect(page.locator("#print-root")).toBeVisible();
    await expect(page.locator("#print-root .print-sheet")).toHaveCount(3);
    await expect(page.locator("#print-root .print-sheet").first().locator(".print-card")).toHaveCount(4);
    await page.emulateMedia({ media: "screen" });
  });

  test("오프라인 새로고침 후 텍스트 기능이 동작하고 외부 요청이 0건이다", async ({ page, context, baseURL }) => {
    const origin = new URL(baseURL ?? "http://127.0.0.1:4173").origin;
    const externalRequests: string[] = [];
    page.on("request", (request) => {
      const url = request.url();
      if (/^https?:/i.test(url) && new URL(url).origin !== origin) externalRequests.push(url);
    });

    await gotoHome(page);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    await page.waitForFunction(() => Boolean(navigator.serviceWorker.controller));
    expect(externalRequests).toEqual([]);

    await context.setOffline(true);
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.locator(".hero__title")).toBeVisible();
    await expect(page.locator(".today-card")).toBeVisible();

    await page.getByRole("link", { name: "말 사전" }).click();
    await expect(page.locator(".dictionary-page")).toBeVisible();
    await page.fill("#dict-search", "혼저");
    await expect(page.locator(".result-count")).toHaveText("표현 1개");
    await page.locator(".entry-row").first().click();
    await expect(page.locator("dialog.dialog--entry[open] .dialog__title")).toHaveText("혼저 옵서예");
    await page.keyboard.press("Escape");
    expect(externalRequests).toEqual([]);
    await context.setOffline(false);
  });

  test("키보드만으로 지도 선택과 5문제 퀴즈를 끝낼 수 있다", async ({ page }) => {
    await page.goto("/#/quiz?mode=map&region=jeju");
    await expect(page.locator(".quiz-setup")).toBeVisible();
    // 라디오 그룹 → 권역 선택 → 도전 모드 체크 → 시작 버튼 순서로 이동한다.
    for (let i = 0; i < 4; i += 1) await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "5문제 시작" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.locator(".quiz-page")).toBeVisible();
    await expect(page.locator(".quiz-title")).toBeFocused();

    for (let questionIndex = 0; questionIndex < 5; questionIndex += 1) {
      await page.keyboard.press("Tab");
      await expect(page.locator(".dialect-map [data-region]").first()).toBeFocused();
      await page.keyboard.press("Enter");
      await expect(page.locator(".explanation-card__title")).toBeFocused();
      await expect(page.locator(".explanation-card__title")).toHaveText(/정답이에요|아쉬워요/);

      let moved = false;
      for (let tab = 0; tab < 16; tab += 1) {
        await page.keyboard.press("Tab");
        const isNext = await page.evaluate(() => {
          const active = document.activeElement as HTMLElement | null;
          return Boolean(active?.classList.contains("btn-primary") && /다음 문제|결과 보기/.test(active.textContent ?? ""));
        });
        if (isNext) {
          await page.keyboard.press("Enter");
          moved = true;
          break;
        }
      }
      expect(moved).toBe(true);
      if (questionIndex < 4) await expect(page.locator(".quiz-title")).toBeFocused();
    }
    await expect(page.locator(".quiz-result-page")).toBeVisible();
    await expect(page.locator(".result-line").first()).toContainText("5문제 중");
  });

  test("320px 폭과 모션 줄이기 설정에서 가로 넘침이 없고 애니메이션이 꺼진다", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    await page.emulateMedia({ reducedMotion: "reduce" });
    await gotoHome(page);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await expect(page.locator(".tabbar")).toBeVisible();

    await page.getByRole("button", { name: "설정 열기" }).click();
    const settings = page.locator("dialog.dialog--settings[open]");
    await expect(settings).toBeVisible();
    await settings.locator('label[for="setting-motion"]').click();
    await expect(settings.locator("#setting-motion")).toBeChecked();
    await page.getByRole("button", { name: "설정 닫기" }).click();
    await expect(page.locator("dialog.dialog--settings[open]")).toHaveCount(0);
    expect(await page.evaluate(() => document.documentElement.dataset.reducedMotion)).toBe("true");
    expect(await page.locator(".btn-pulse").first().evaluate((el) => getComputedStyle(el).animationName)).toBe("none");

    // 대화상자를 연 채로 320px에서도 넘치지 않는다.
    await page.getByRole("button", { name: "설정 열기" }).click();
    await expect(page.locator("dialog.dialog--settings[open]")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  });

  test("같은 뜻 비교: 8개 카드 묶음과 4문제 비교 퀴즈를 제공한다", async ({ page }) => {
    await page.goto("/#/compare");
    await expect(page.locator(".compare-page")).toBeVisible();
    await expect(page.locator(".compare-group")).toHaveCount(8);
    await expect(page.locator(".compare-page .sample-note-line")).toContainText("예시 데이터");
    await page.getByRole("button", { name: "비교 퀴즈 시작" }).click();
    await expect(page.locator(".compare-quiz .compare-choice")).toHaveCount(4);
    await page.locator(".compare-choice").filter({ hasText: "그래이" }).click();
    await page.locator(".compare-choice").filter({ hasText: "그려" }).click();
    await expect(page.locator(".compare-quiz__hint")).toContainText("두 개를 골랐어요");
    await page.locator(".compare-quiz__footer .btn-primary").click();
    await expect(page.locator(".compare-feedback__title")).toHaveText("정답이에요");
    await page.locator(".compare-quiz__footer .btn-primary").click();
    await expect(page.locator(".compare-quiz__top .quiz-count")).toHaveText("2 / 4");
  });

  test("힌트 없이 도전하기와 다시 볼 말 자동 모음", async ({ page }) => {
    await page.goto("/#/quiz?mode=map&region=jeju");
    await expect(page.locator(".quiz-setup")).toBeVisible();
    await page.locator("#quiz-challenge").check();
    await page.getByRole("button", { name: "5문제 시작" }).click();
    await expect(page.locator(".quiz-page")).toBeVisible();
    await expect(page.locator(".hint-toggle")).toBeVisible();
    await expect(page.locator("#question-hint-0")).toBeHidden();
    await page.locator(".hint-toggle").click();
    await expect(page.locator("#question-hint-0")).toBeVisible();
    await expect(page.locator(".hint-toggle")).toHaveAttribute("aria-expanded", "true");

    const current = await session(page);
    const question = current.questions[0]!;
    const wrongRegion = ["capital", "gangwon", "chungcheong", "jeolla", "gyeongsang", "jeju"].find(
      (region) => !question.correctIds.includes(region),
    )!;
    await page.locator(`.region-btn--${wrongRegion}`).click();
    await expect(page.locator(".explanation-card")).toBeVisible();
    const review = await page.evaluate(() => JSON.parse(localStorage.getItem("dialect-map:v1:review") ?? "[]"));
    expect(review).toContain(question.entryId);

    await page.goto("/#/review");
    await expect(page.locator(".review-page")).toBeVisible();
    await expect(page.locator(".review-card")).toHaveCount(1);
    await page.locator(".review-card .btn-secondary").click();
    await expect(page.locator(".review-empty")).toBeVisible();
  });

  test("짝짓기 퍼즐: 카드 24장을 뒤집어 짝을 맞히고 횟수만 보여 준다", async ({ page }) => {
    await page.goto("/#/match");
    await expect(page.locator(".match-page")).toBeVisible();
    await expect(page.locator(".match-card")).toHaveCount(24);
    const dialect = page.locator('.match-card[data-kind="dialect"]').first();
    const cardId = await dialect.getAttribute("data-card-id");
    const pairId = cardId!.slice(0, -"-dialect".length);
    await dialect.click();
    await page.locator(`.match-card[data-card-id="${pairId}-standard"]`).click();
    await expect(page.locator(".match-card.is-matched")).toHaveCount(2);
    await expect(page.locator(".match-toolbar__stats")).toContainText("뒤집은 횟수 1번");
    await expect(page.locator(".match-toolbar__stats")).toContainText("찾은 짝 1 / 12");
    await page.getByRole("button", { name: "새로 섞기" }).first().click();
    await expect(page.locator(".match-toolbar__stats")).toContainText("찾은 짝 0 / 12");
  });

  test("수업 발표 모드: 뜻·지역 보기, 지도 문제, 토론·존중 약속을 키보드로 넘긴다", async ({ page }) => {
    await page.goto("/#/present");
    await expect(page.locator(".present-page")).toBeVisible();
    await expect(page.locator(".present-counter")).toHaveText("1 / 6");
    await page.locator(".present-reveal-actions .btn").click();
    await expect(page.locator(".present-reveal")).toBeVisible();
    await page.keyboard.press("ArrowRight");
    await expect(page.locator(".present-counter")).toHaveText("2 / 6");
    await expect(page.locator(".present-region")).toHaveCount(6);
    await page.locator(".present-region--jeju").click();
    await expect(page.locator(".present-feedback")).toBeVisible();
    await page.keyboard.press("End");
    await expect(page.locator(".present-slide--promises")).toBeVisible();
    await expect(page.locator(".present-promise")).toHaveCount(3);
    await page.keyboard.press("Home");
    await expect(page.locator(".present-counter")).toHaveText("1 / 6");
  });

  test("모둠 활동지 인쇄: A4 2쪽 진행표·토론 기록과 인쇄 전용 화면", async ({ page }) => {
    await page.goto("/#/teacher?tab=print");
    await expect(page.locator(".print-panel")).toBeVisible();
    await page.locator('label.seg-option:has-text("모둠 활동지")').click();
    await expect(page.locator(".print-summary")).toContainText("모둠 활동지 2쪽");
    await expect(page.locator(".print-preview .print-sheet--worksheet")).toHaveCount(2);
    await expect(page.locator(".print-preview .ws-table tbody tr")).toHaveCount(6);
    await expect(page.locator(".print-preview .ws-promises li")).toHaveCount(3);
    await page.emulateMedia({ media: "print" });
    await expect(page.locator("#app")).toBeHidden();
    await expect(page.locator("#print-root .print-sheet--worksheet")).toHaveCount(2);
    await page.emulateMedia({ media: "screen" });
  });

  test("교사 팩 제작 마법사: 쉬운 오류 문구, 표현 넣기, 저장 후 목록 이동", async ({ page }) => {
    await page.goto("/#/teacher?tab=make");
    await expect(page.locator(".maker-panel")).toBeVisible();
    await page.locator(".maker-entry-form button[type=submit]").click();
    await expect(page.locator(".maker-panel > .error-panel")).toBeVisible();
    await expect(page.locator(".maker-panel > .error-panel")).toContainText("지역 말");
    await expect(page.locator(".maker-panel > .error-panel")).not.toContainText("review.reviewers");
    await expect(page.locator(".maker-panel > .error-panel")).not.toContainText("acceptedRegions");

    await page.fill("#maker-title", "우리 반 말 시험 팩");
    await page.fill("#maker-description", "수업 전에 확인한 표현을 담은 시험용 팩입니다.");
    await page.fill("#maker-source-1-title", "우리말샘");
    await page.fill("#maker-source-1-publisher", "국립국어원");
    await page.fill("#maker-word", "그랑께");
    await page.fill("#maker-standard", "그러니까");
    await page.fill("#maker-example-dialect", "그랑께 내일 다시 오소.");
    await page.fill("#maker-example-standard", "그러니까 내일 다시 오세요.");
    await page.fill("#maker-culture-note", "전라 지역에서 앞말을 이어 설명할 때 쓰는 말이에요.");
    await page.fill("#maker-reviewers", "전라 지역 화자, 국어 교사");
    await page.locator(".maker-entry-form button[type=submit]").click();
    await expect(page.locator(".maker-draft-item")).toHaveCount(1);
    await expect(page.locator(".maker-save-count")).toHaveText("저장할 표현 1개");
    await page.locator(".maker-save-bar .btn-primary").click();
    await expect(page.locator(".pack-panel")).toBeVisible();
    await expect(page.locator(".pack-card__head h4")).toContainText("우리 반 말 시험 팩");
    await expect(page.locator(".pack-card .badge-custom")).toContainText("교사 추가 팩");
  });

  test("지도 자세히 보기: 행정구역 안내와 권역 확대·전체 보기", async ({ page }) => {
    await gotoHome(page);
    await page.locator(".atlas-plate .map-details-button").click();
    const dialog = page.locator("dialog.dialog--map-details[open]");
    await expect(dialog).toBeVisible();
    await expect(dialog.locator(".map-details__item")).toHaveCount(6);
    await expect(dialog).toContainText("서울특별시 · 인천광역시 · 경기도");
    const before = await dialog.locator("svg.dialect-map").getAttribute("viewBox");
    await dialog.locator('.map-details__zoom-btn[aria-label="제주 권역 크게 보기"]').click();
    expect(await dialog.locator("svg.dialect-map").getAttribute("viewBox")).not.toBe(before);
    await dialog.locator(".map-details__toolbar .btn").click();
    expect(await dialog.locator("svg.dialect-map").getAttribute("viewBox")).toBe(before);
    await page.keyboard.press("Escape");
    await expect(page.locator("dialog.dialog--map-details[open]")).toHaveCount(0);
  });
});
