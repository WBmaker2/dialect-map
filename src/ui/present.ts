import type { AppStore } from "../app/store";
import { REGION_LIST, regionLabelList, regionName } from "../domain/regions";
import type { QuizQuestion, RegionId } from "../domain/types";
import { todayEntry } from "../domain/entries";
import { buildQuizSession, createRng, seedFor, shuffle } from "../domain/quiz";
import { DISCUSSION_QUESTIONS, RESPECT_PROMISES } from "./guide";
import { h, icon, iconSpan } from "./dom";
import { registerCleanup } from "./lifecycle";
import { isOverlayOpen, showToast } from "./overlay";

type SlideKind = "today" | "map" | "talk" | "promises";

type PresentationSlide = {
  kind: SlideKind;
  question?: QuizQuestion;
  questionIndex?: number;
};

/**
 * 수업 발표 모드.
 * 오늘의 방언 → 날짜 시드 지도 문제 3개 → 토론 질문 → 존중 약속 순서로 넘긴다.
 * 점수·타이머를 저장하지 않고, 교사가 ←/→ 키나 버튼으로 직접 장을 넘긴다.
 */
export function renderPresent(root: HTMLElement, store: AppStore): void {
  const today = todayEntry(store.builtinPack.entries, store.localDate());
  const seed = seedFor(`${store.localDate()}-present`);
  const session = buildQuizSession(store.builtinPack.entries, {
    mode: "map",
    region: "all",
    count: 3,
    seed,
    now: 0,
  });

  const questions = session.questions.filter((question) => question.mode === "map").slice(0, 3);
  const slides: PresentationSlide[] = [
    { kind: "today" },
    ...questions.map((question, index) => ({ kind: "map" as const, question, questionIndex: index })),
    { kind: "talk" },
    { kind: "promises" },
  ];
  const talkQuestions = shuffle(DISCUSSION_QUESTIONS, createRng((seed ^ 0x9e3779b9) >>> 0)).slice(0, 2);

  let index = 0;
  const mapAnswers = new Map<number, RegionId>();

  const page = h("div", { class: "page present-page" });
  const slideHost = h("div", { class: "present-stage" });
  const counterEl = h("span", { class: "present-counter", "aria-live": "polite" });
  const progressEl = h("div", { class: "present-progress", "aria-hidden": "true" });
  const dotsEl = h("div", { class: "present-dots", role: "group", "aria-label": "발표 장 바로 가기" });

  const prevButton = h(
    "button",
    { type: "button", class: "btn btn-secondary btn-lg", onClick: () => go(index - 1) },
    icon("arrowLeft", "icon-sm"),
    "이전",
  );
  const nextButton = h(
    "button",
    { type: "button", class: "btn btn-primary btn-lg btn-pulse", onClick: () => go(index + 1) },
    "다음",
    icon("arrowRight", "icon-sm"),
  );
  const fullscreenButton = h(
    "button",
    { type: "button", class: "btn btn-secondary", onClick: () => void toggleFullscreen() },
    iconSpan("present", "btn-icon"),
    h("span", { class: "present-fullscreen-label" }, "전체 화면"),
  );

  function syncFullscreen(): void {
    const active = document.fullscreenElement === page;
    fullscreenButton.setAttribute("aria-pressed", String(active));
    const label = fullscreenButton.querySelector(".present-fullscreen-label");
    if (label) label.textContent = active ? "전체 화면 끄기" : "전체 화면";
  }

  async function toggleFullscreen(): Promise<void> {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (typeof page.requestFullscreen === "function") {
        await page.requestFullscreen();
      } else {
        showToast("이 브라우저에서는 전체 화면을 켤 수 없어요.", "info");
      }
    } catch {
      showToast("이 브라우저에서는 전체 화면을 켤 수 없어요.", "info");
    }
    syncFullscreen();
  }

  function buildTodaySlide(): HTMLElement {
    const revealPanel = h(
      "div",
      { class: "present-reveal", hidden: true },
      h(
        "p",
        { class: "present-answer" },
        h("span", { class: "present-answer__label" }, "뜻"),
        h("strong", {}, today.standard),
      ),
      h(
        "p",
        { class: "present-region-line" },
        h("span", { class: "present-answer__label" }, "주로 쓰는 지역"),
        h("strong", {}, regionLabelList(today.acceptedRegions)),
      ),
      h("p", { class: "present-example" }, `“${today.exampleDialect}”`),
      h("p", { class: "present-example present-example--standard" }, `표준어로는 “${today.exampleStandard}”`),
    );
    const revealButton = h(
      "button",
      {
        type: "button",
        class: "btn btn-primary btn-lg",
        "aria-expanded": "false",
        "aria-controls": "present-today-reveal",
        onClick: () => {
          const opening = revealPanel.hidden;
          revealPanel.hidden = !opening;
          revealButton.setAttribute("aria-expanded", String(opening));
          revealButton.textContent = opening ? "뜻·지역 숨기기" : "뜻·지역 보기";
        },
      },
      "뜻·지역 보기",
    );
    revealPanel.id = "present-today-reveal";

    return h(
      "section",
      { class: "present-slide present-slide--today", "aria-labelledby": "present-slide-title" },
      h("p", { class: "eyebrow" }, "오늘의 방언 · 함께 살펴보기"),
      h(
        "h2",
        { id: "present-slide-title", class: "present-word", tabindex: "-1", "data-present-focus": true },
        `“${today.word}”`,
      ),
      h("p", { class: "present-lead" }, "이 말이 무슨 뜻일지, 어느 지역에서 주로 쓰는지 함께 짐작해 보세요."),
      today.hint ? h("p", { class: "present-hint" }, iconSpan("help", "present-hint__icon"), `힌트: ${today.hint}`) : null,
      h("div", { class: "present-reveal-actions" }, revealButton),
      revealPanel,
    );
  }

  function buildMapSlide(slide: PresentationSlide): HTMLElement {
    const question = slide.question;
    const questionIndex = slide.questionIndex ?? 0;
    if (!question) return h("div");
    const resolved = store.getResolvedEntry(question.entryId);
    const picked = mapAnswers.get(questionIndex) ?? null;
    const correctIds = question.correctIds as RegionId[];
    const answered = picked !== null;
    const isCorrect = picked !== null && correctIds.includes(picked);
    const correctNames = regionLabelList(correctIds);

    const regionButtons = REGION_LIST.map((region) => {
      const isPicked = picked === region.id;
      const isCorrectRegion = answered && correctIds.includes(region.id);
      const isWrongPick = answered && isPicked && !isCorrectRegion;
      const stateLabel = isCorrectRegion && isPicked
        ? "정답 · 내가 고른 지역"
        : isCorrectRegion
          ? "정답"
          : isWrongPick
            ? "내가 고른 지역"
            : "";
      return h(
        "button",
        {
          type: "button",
          class: `present-region region-accent--${region.id} present-region--${region.id}${isCorrectRegion ? " is-correct" : ""}${isWrongPick ? " is-wrong" : ""}${isPicked ? " is-picked" : ""}`.trim(),
          disabled: answered,
          "aria-label": `${region.name}${stateLabel ? `, ${stateLabel}` : " 선택"}`,
          onClick: () => {
            if (mapAnswers.has(questionIndex)) return;
            mapAnswers.set(questionIndex, region.id);
            renderSlide(true);
          },
        },
        h("span", { class: `pattern-dot pattern-dot--${region.pattern}`, "aria-hidden": "true" }),
        h("span", { class: "present-region__name" }, region.name),
        stateLabel
          ? h(
              "span",
              { class: "present-region__state" },
              iconSpan(isCorrectRegion ? "check" : "close"),
              stateLabel,
            )
          : null,
      );
    });

    const feedback = answered
      ? h(
          "div",
          {
            class: `present-feedback ${isCorrect ? "is-correct" : "is-wrong"}`,
            role: "status",
            tabindex: "-1",
            "data-present-focus": true,
          },
          h(
            "p",
            { class: "present-feedback__title" },
            isCorrect
              ? "정답이에요!"
              : `아쉬워요. 고른 지역은 ${picked ? regionName(picked) : ""}이에요.`,
          ),
          h(
            "p",
            { class: "present-feedback__answer" },
            h("strong", {}, `주로 ${correctNames}에서 쓰는 말이에요.`),
            resolved ? ` 뜻은 ‘${resolved.entry.standard}’예요.` : "",
          ),
          resolved
            ? h("p", { class: "present-feedback__example" }, `“${resolved.entry.exampleDialect}”`)
            : null,
        )
      : null;

    return h(
      "section",
      {
        class: "present-slide present-slide--map",
        "aria-labelledby": "present-slide-title",
      },
      h("p", { class: "eyebrow" }, `지도 문제 ${questionIndex + 1} / ${questions.length} · 이 말을 주로 쓰는 지역은?`),
      h(
        "h2",
        { id: "present-slide-title", class: "present-word", tabindex: "-1", "data-present-focus": true },
        `“${question.prompt}”`,
      ),
      question.hint ? h("p", { class: "present-hint" }, iconSpan("help", "present-hint__icon"), `힌트: ${question.hint}`) : null,
      h(
        "div",
        { class: "present-region-grid", role: "group", "aria-label": "6권역 가운데 고르기" },
        ...regionButtons,
      ),
      feedback,
    );
  }

  function buildTalkSlide(): HTMLElement {
    return h(
      "section",
      { class: "present-slide present-slide--talk", "aria-labelledby": "present-slide-title" },
      h("p", { class: "eyebrow" }, "함께 이야기해요"),
      h(
        "h2",
        { id: "present-slide-title", class: "present-heading", tabindex: "-1", "data-present-focus": true },
        "오늘 배운 말에 대해 이야기해 봐요",
      ),
      h(
        "ol",
        { class: "present-talk-list" },
        ...talkQuestions.map((question) =>
          h("li", { class: "present-talk-card" }, question),
        ),
      ),
      h(
        "p",
        { class: "present-small-note" },
        "정답 하나를 정하기보다, 왜 그렇게 생각했는지 서로의 말을 끝까지 들어 보세요.",
      ),
    );
  }

  function buildPromisesSlide(): HTMLElement {
    return h(
      "section",
      { class: "present-slide present-slide--promises", "aria-labelledby": "present-slide-title" },
      h("p", { class: "eyebrow" }, "존중 수업 약속"),
      h(
        "h2",
        { id: "present-slide-title", class: "present-heading", tabindex: "-1", "data-present-focus": true },
        "지역 말을 대하는 우리의 약속",
      ),
      h(
        "ul",
        { class: "present-promise-list" },
        ...RESPECT_PROMISES.map((promise, promiseIndex) =>
          h(
            "li",
            { class: "present-promise" },
            h("span", { class: "present-promise__num", "aria-hidden": "true" }, String(promiseIndex + 1)),
            h("span", {}, promise),
          ),
        ),
      ),
      h(
        "p",
        { class: "present-small-note" },
        "표준어와 지역 말은 어느 쪽이 더 낫거나 틀린 관계가 아니에요. 같은 뜻을 담은 서로 다른 말로 존중해요.",
      ),
    );
  }

  function buildSlide(slide: PresentationSlide): HTMLElement {
    if (slide.kind === "today") return buildTodaySlide();
    if (slide.kind === "map") return buildMapSlide(slide);
    if (slide.kind === "talk") return buildTalkSlide();
    return buildPromisesSlide();
  }

  function renderDots(): void {
    dotsEl.replaceChildren(
      ...slides.map((_, dotIndex) =>
        h(
          "button",
          {
            type: "button",
            class: `present-dot${dotIndex === index ? " is-active" : ""}`,
            "aria-label": `${dotIndex + 1}번째 장으로 이동`,
            "aria-current": dotIndex === index ? "step" : null,
            onClick: () => go(dotIndex),
          },
        ),
      ),
    );
  }

  function renderSlide(focusContent: boolean): void {
    const slide = slides[index]!;
    slideHost.replaceChildren(buildSlide(slide));
    counterEl.textContent = `${index + 1} / ${slides.length}`;
    progressEl.style.setProperty("--present-progress", String(((index + 1) / slides.length) * 100));
    prevButton.disabled = index === 0;
    const isLast = index === slides.length - 1;
    nextButton.disabled = isLast;
    nextButton.classList.toggle("btn-pulse", !isLast);
    nextButton.replaceChildren(
      isLast ? "마지막 장" : "다음",
      ...(isLast ? [] : [icon("arrowRight", "icon-sm")]),
    );
    renderDots();

    if (focusContent) {
      requestAnimationFrame(() => {
        const target =
          slideHost.querySelector<HTMLElement>(".present-feedback") ??
          slideHost.querySelector<HTMLElement>("[data-present-focus]");
        target?.focus({ preventScroll: true });
      });
    }
  }

  function go(target: number): void {
    const clamped = Math.max(0, Math.min(slides.length - 1, target));
    if (clamped === index) return;
    index = clamped;
    renderSlide(true);
    window.scrollTo(0, 0);
  }

  function onKeyDown(event: KeyboardEvent): void {
    if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return;
    if (isOverlayOpen()) return;
    const target = event.target as HTMLElement | null;
    if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return;
    if (event.key === "ArrowRight" || event.key === "PageDown") {
      event.preventDefault();
      go(index + 1);
    } else if (event.key === "ArrowLeft" || event.key === "PageUp") {
      event.preventDefault();
      go(index - 1);
    } else if (event.key === "Home") {
      event.preventDefault();
      go(0);
    } else if (event.key === "End") {
      event.preventDefault();
      go(slides.length - 1);
    }
  }

  page.append(
    h(
      "header",
      { class: "page-head page-head--split present-head" },
      h(
        "div",
        {},
        h("p", { class: "eyebrow" }, "수업 발표 모드"),
        h("h1", { tabindex: "-1" }, "함께 보며 이야기하는 방언 수업"),
        h(
          "p",
          { class: "page-lead" },
          "오늘의 방언으로 시작해 지도 문제 3개를 함께 풀고, 토론 질문과 존중 약속으로 마무리해요. ←/→ 키로도 장을 넘길 수 있어요.",
        ),
      ),
      h(
        "div",
        { class: "page-head__actions" },
        fullscreenButton,
        h("a", { class: "btn btn-secondary", href: "#/teacher?tab=guide" }, "수업 가이드"),
      ),
    ),
    h(
      "section",
      { class: "present-frame card", "aria-label": "발표 화면" },
      h(
        "div",
        { class: "present-topbar" },
        h("span", { class: "present-badge" }, iconSpan("present", "present-badge__icon"), "발표 모드"),
        progressEl,
        h("span", { class: "present-topbar__spacer" }),
        counterEl,
      ),
      slideHost,
      h(
        "div",
        { class: "present-controls" },
        prevButton,
        dotsEl,
        nextButton,
      ),
    ),
    h(
      "p",
      { class: "sample-footnote" },
      iconSpan("info", "sample-footnote__icon"),
      "발표 모드의 문제와 점수는 저장하지 않아요. 날짜가 바뀌면 같은 날짜의 모둠이 같은 문제를 만나요.",
    ),
  );

  root.appendChild(page);

  renderSlide(false);
  window.addEventListener("keydown", onKeyDown);
  document.addEventListener("fullscreenchange", syncFullscreen);
  registerCleanup(() => {
    window.removeEventListener("keydown", onKeyDown);
    document.removeEventListener("fullscreenchange", syncFullscreen);
    if (document.fullscreenElement === page) {
      void document.exitFullscreen().catch(() => {});
    }
  });
}
