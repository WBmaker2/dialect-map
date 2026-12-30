import type { AppStore } from "../app/store";
import { navigateTo } from "../app/router";
import type {
  QuizMode,
  QuizQuestion,
  QuizResult,
  QuizSession,
  RegionId,
  ResolvedEntry,
} from "../domain/types";
import { REGION_IDS } from "../domain/types";
import { REGION_LIST, MAP_NOTICE, regionLabelList, regionName } from "../domain/regions";
import { primaryRegion } from "../domain/entries";
import { quizModeLabel } from "../domain/quiz";
import { focusSoon, h, icon, iconSpan } from "./dom";
import { createDialectMap } from "./map";
import { mapDetailsButton } from "./map-dialog";
import { createExplanationCard } from "./explanation";
import { createAudioSection } from "./audio-control";
import { createEntryFacts, regionBadges } from "./entry-card";
import { openConfirmDialog } from "./overlay";
import { registerCleanup } from "./lifecycle";

const QUIZ_MODE_DESCRIPTIONS: Record<QuizMode | "mixed", string> = {
  map: "지역 말을 보고 주로 쓰는 지역을 6권역 지도에서 찾아요.",
  meaning: "지역 말의 표준어 뜻을 네 가지 보기에서 골라요.",
  example: "표준어 예문의 빈칸에 알맞은 지역 말을 골라요.",
  mixed: "지도·뜻·예문을 번갈아 풀어요.",
};

const QUIZ_MODE_ICONS: Record<QuizMode | "mixed", "map" | "help" | "book" | "grid"> = {
  map: "map",
  meaning: "help",
  example: "book",
  mixed: "grid",
};

let lastExplanationFocusKey: string | null = null;
let lastQuestionFocusKey: string | null = null;
let lastFocusedResult: QuizResult | null = null;
/** 도전 모드에서 사용자가 펼친 힌트. 같은 세션·문제 번호면 다시 그려도 펼친 상태를 유지한다. */
const revealedHintKeys = new Set<string>();

function isQuizModeOrMixed(value: string | null): value is QuizMode | "mixed" {
  return value === "map" || value === "meaning" || value === "example" || value === "mixed";
}

function isRegionOrAll(value: string | null): value is RegionId | "all" {
  return value === "all" || (value !== null && (REGION_IDS as readonly string[]).includes(value));
}

function questionTitle(mode: QuizMode): string {
  if (mode === "map") return "이 말을 주로 쓰는 지역은 어디일까요?";
  if (mode === "meaning") return "이 지역 말의 표준어 뜻은 무엇일까요?";
  return "빈칸에 알맞은 지역 말을 골라 봐요.";
}

function renderPromptSentence(prompt: string): HTMLElement {
  const parts = prompt.split("_____");
  const sentence = h("p", { class: "question-sentence" });
  parts.forEach((part, index) => {
    if (part) sentence.appendChild(document.createTextNode(part));
    if (index < parts.length - 1) {
      sentence.appendChild(
        h("span", { class: "blank-word", role: "img", "aria-label": "빈칸" }, "_____"),
      );
    }
  });
  return sentence;
}

export function renderQuiz(root: HTMLElement, store: AppStore): void {
  if (store.quizResult && !store.quizSession) {
    renderResult(root, store, store.quizResult);
    return;
  }
  if (store.quizSession) {
    renderSession(root, store, store.quizSession);
    return;
  }
  renderSetup(root, store);
}

function renderSetup(root: HTMLElement, store: AppStore): void {
  const params = store.route.params;
  const initialMode: QuizMode | "mixed" = isQuizModeOrMixed(params.get("mode")) ? (params.get("mode") as QuizMode | "mixed") : "mixed";
  const initialRegion: RegionId | "all" = isRegionOrAll(params.get("region")) ? (params.get("region") as RegionId | "all") : "all";
  const allEntries = store.getEntries();

  const modeOptions: { value: QuizMode | "mixed"; label: string }[] = [
    { value: "map", label: "지도에서 찾기" },
    { value: "meaning", label: "뜻 고르기" },
    { value: "example", label: "예문 채우기" },
    { value: "mixed", label: "섞어서" },
  ];

  const regionSelect = h(
    "select",
    { id: "quiz-region", name: "region", class: "select" },
    h(
      "option",
      { value: "all", selected: initialRegion === "all" },
      `전체 권역 (${allEntries.length}개 표현)`,
    ),
    ...REGION_LIST.map((region) => {
      const count = allEntries.filter((entry) => primaryRegion(entry) === region.id).length;
      return h(
        "option",
        { value: region.id, selected: initialRegion === region.id },
        `${region.name} (${count}개 표현)`,
      );
    }),
  );

  const challengeCheck = h("input", {
    type: "checkbox",
    id: "quiz-challenge",
    name: "challenge",
    value: "on",
  });

  const form = h(
    "form",
    {
      class: "quiz-setup card",
      novalidate: true,
      onSubmit: (event: Event) => {
        event.preventDefault();
        const data = new FormData(form);
        const modeValue = String(data.get("mode") ?? "mixed");
        const regionValue = String(data.get("region") ?? "all");
        const mode: QuizMode | "mixed" = isQuizModeOrMixed(modeValue) ? modeValue : "mixed";
        const region: RegionId | "all" = isRegionOrAll(regionValue) ? regionValue : "all";
        store.startQuiz({ mode, region, count: 5, challenge: data.get("challenge") === "on" });
        window.scrollTo(0, 0);
      },
    },
    h(
      "fieldset",
      { class: "fieldset" },
      h("legend", { class: "fieldset__legend" }, "어떤 놀이로 풀까요?"),
      h(
        "div",
        { class: "mode-grid" },
        ...modeOptions.map((option) =>
          h(
            "label",
            { class: "mode-option" },
            h("input", {
              type: "radio",
              name: "mode",
              value: option.value,
              class: "mode-option__input",
              checked: option.value === initialMode,
            }),
            h("span", { class: "mode-option__body" },
              h("span", { class: "mode-option__icon", "aria-hidden": "true" }, icon(QUIZ_MODE_ICONS[option.value])),
              h("span", { class: "mode-option__text" },
                h("strong", {}, option.label),
                h("span", {}, QUIZ_MODE_DESCRIPTIONS[option.value]),
              ),
            ),
          ),
        ),
      ),
    ),
    h(
      "div",
      { class: "form-row" },
      h("label", { class: "field-label", for: "quiz-region" }, "어느 권역을 풀까요?"),
      regionSelect,
    ),
    h(
      "label",
      { class: "check-row challenge-toggle", for: "quiz-challenge" },
      challengeCheck,
      h(
        "span",
        {},
        h("strong", {}, "힌트 없이 도전하기"),
        h("small", {}, "지도·예문 문제의 힌트를 처음에는 숨기고, 필요할 때 문제 카드의 ‘힌트 보기’로 열어요."),
      ),
    ),
    h(
      "div",
      { class: "quiz-setup__footer" },
      h(
        "p",
        { class: "quiz-setup__note" },
        iconSpan("info", "quiz-setup__note-icon"),
        "한 세션은 5문제예요. 타이머는 없고, 틀려도 해설을 먼저 본 뒤 말 조각을 받아요. 틀린 표현은 ‘다시 볼 말’에 모여요.",
      ),
      h(
        "button",
        { type: "submit", class: "btn btn-primary btn-lg btn-pulse" },
        "5문제 시작",
        icon("arrowRight", "icon-sm"),
      ),
    ),
  );

  root.append(
    h(
      "div",
      { class: "page quiz-setup-page" },
      h(
        "header",
        { class: "page-head" },
        h("p", { class: "eyebrow" }, "퀴즈"),
        h("h1", { tabindex: "-1" }, "어떻게 놀아 볼까요?"),
        h("p", { class: "page-lead" }, "지역 말을 지도에서 찾고, 뜻과 예문을 맞혀 보세요. 정답을 몰라도 괜찮아요. 해설에서 뜻과 쓰임을 함께 배워요."),
      ),
      form,
      h(
        "p",
        { class: "sample-footnote" },
        iconSpan("info", "sample-footnote__icon"),
        "지금 들어 있는 표현은 지역 화자·국어 교사 검수 전 예시 데이터예요.",
      ),
    ),
  );
}

function renderSession(root: HTMLElement, store: AppStore, session: QuizSession): void {
  const question = session.questions[session.index];
  const resolved = question ? store.getResolvedEntry(question.entryId) : undefined;
  if (!question || !resolved) {
    root.append(
      h(
        "div",
        { class: "page" },
        h("h1", { tabindex: "-1" }, "문제를 이어서 볼 수 없어요"),
        h("p", { class: "page-lead" }, "표현 팩이 바뀌어 이 문제를 찾을 수 없어요. 새 퀴즈를 시작해 주세요."),
        h(
          "button",
          {
            type: "button",
            class: "btn btn-primary",
            onClick: () => {
              store.abandonQuiz();
              navigateTo("#/quiz");
            },
          },
          "새 퀴즈 시작",
        ),
      ),
    );
    return;
  }

  const answer = session.answers[session.index];
  const answered = Boolean(answer);
  const total = session.questions.length;
  const pickedId = answer?.picked[0] ?? null;
  const explanationTitleId = `explanation-title-${session.id}-${session.index}`.replace(/[^a-zA-Z0-9_-]/g, "-");
  const modeName = quizModeLabel(question.mode);

  const page = h("div", { class: "page quiz-page" });

  const abandon = (): void => {
    void openConfirmDialog({
      title: "퀴즈를 그만둘까요?",
      message: "지금 나가면 풀던 문제와 응답은 사라져요. 모은 말 조각은 도감에 남아요.",
      confirmLabel: "그만두기",
      cancelLabel: "계속 풀기",
      tone: "danger",
    }).then((ok) => {
      if (!ok) return;
      store.abandonQuiz();
      navigateTo("#/home");
    });
  };

  page.append(
    h(
      "div",
      { class: "quiz-top" },
      h(
        "div",
        { class: "quiz-top__meta" },
        h("span", { class: "eyebrow" }, `퀴즈 · ${modeName}${session.challenge ? " · 도전 모드" : ""}`),
        h("span", { class: "quiz-count", "aria-label": `${total}문제 중 ${session.index + 1}번째` }, `${session.index + 1} / ${total}`),
      ),
      h(
        "button",
        { type: "button", class: "btn btn-ghost btn-sm", onClick: abandon },
        "그만두기",
      ),
    ),
  );
  page.appendChild(
    h("progress", {
      class: "quiz-progress",
      max: String(total),
      value: String(session.index + 1),
      "aria-label": `퀴즈 진행 ${session.index + 1}/${total}`,
    }),
  );
  page.appendChild(h("h1", { class: "quiz-title", tabindex: "-1" }, questionTitle(question.mode)));

  // 문제 카드
  const promptCard = h("section", { class: "question-card", "aria-label": "문제" });
  if (question.mode === "example") {
    promptCard.append(
      h("p", { class: "question-label" }, "표준어 예문"),
      renderPromptSentence(question.prompt),
    );
  } else {
    promptCard.append(
      h("p", { class: "question-label" }, "지역 말"),
      h("p", { class: "question-word" }, `“${question.prompt}”`),
    );
  }
  if (question.hint) {
    if (session.challenge && !answered) {
      const hintKey = `${session.id}:${session.index}`;
      let hintOpen = revealedHintKeys.has(hintKey);
      const hintId = `question-hint-${session.index}`;
      const hintText = h(
        "p",
        { id: hintId, class: "question-hint", hidden: !hintOpen },
        iconSpan("help", "question-hint__icon"),
        h("span", {}, h("strong", {}, "힌트 "), question.hint),
      );
      const hintLabel = h("span", {}, hintOpen ? "힌트 숨기기" : "힌트 보기");
      const hintToggle = h(
        "button",
        {
          type: "button",
          class: "btn btn-secondary btn-sm hint-toggle",
          "aria-expanded": String(hintOpen),
          "aria-controls": hintId,
          onClick: () => {
            hintOpen = !hintOpen;
            hintText.hidden = !hintOpen;
            hintToggle.setAttribute("aria-expanded", String(hintOpen));
            hintLabel.textContent = hintOpen ? "힌트 숨기기" : "힌트 보기";
            if (hintOpen) revealedHintKeys.add(hintKey);
            else revealedHintKeys.delete(hintKey);
          },
        },
        iconSpan("help", "btn-icon"),
        hintLabel,
      );
      promptCard.append(
        h(
          "div",
          { class: "challenge-hint" },
          h("p", { class: "challenge-hint__note" }, "도전 모드 · 먼저 스스로 생각해 보고, 필요할 때 힌트를 열어요."),
          hintToggle,
          hintText,
        ),
      );
    } else {
      promptCard.appendChild(
        h("p", { class: "question-hint" }, iconSpan("help", "question-hint__icon"), h("span", {}, h("strong", {}, "힌트 "), question.hint)),
      );
    }
  }
  page.appendChild(promptCard);

  // 선택 영역
  if (question.mode === "map") {
    page.appendChild(renderMapAnswer(store, question, answered, pickedId));
  } else {
    page.appendChild(renderChoiceAnswer(store, session, question, answered, pickedId));
  }

  // 해설
  if (answered && answer) {
    const summary = buildAnswerSummary(question, answer.correct, pickedId);
    const explanation = createExplanationCard({
      resolved,
      settings: store.settings,
      correct: answer.correct,
      answerSummary: summary,
      titleId: explanationTitleId,
      variant: "quiz",
      focusTitle: true,
    });
    page.appendChild(h("p", { class: "sr-only", role: "status", "aria-live": "polite" }, `${answer.correct ? "정답이에요." : "아쉬워요."} ${summary}`));
    page.appendChild(explanation);

    const isLast = session.index + 1 >= total;
    const nextLabel = isLast ? "결과 보기" : "다음 문제";
    page.appendChild(
      h(
        "div",
        { class: "explanation-footer" },
        h(
          "p",
          { class: "piece-note" },
          iconSpan("check", "piece-note__icon"),
          "말 조각 도감에 담았어요.",
        ),
        h(
          "button",
          {
            type: "button",
            class: "btn btn-primary btn-lg btn-pulse",
            onClick: () => {
              store.nextQuestion();
              window.scrollTo(0, 0);
            },
          },
          nextLabel,
          icon("arrowRight", "icon-sm"),
        ),
      ),
    );

    const focusKey = `${session.id}:${session.index}:${session.answers.length}`;
    if (lastExplanationFocusKey !== focusKey) {
      lastExplanationFocusKey = focusKey;
      // 해설 카드는 이 함수가 끝난 뒤 root에 붙으므로, 다음 프레임에 DOM에서 다시 찾는다.
      // 제목으로 포커스를 옮겨 스크린리더가 결과와 해설을 읽게 하고, 카드 윗부분이 화면에 오도록 맞춘다.
      requestAnimationFrame(() => {
        const title = document.getElementById(explanationTitleId);
        if (!title) return;
        title.focus({ preventScroll: true });
        title.closest(".explanation-card")?.scrollIntoView({ block: "start" });
      });
    }
  } else {
    // 새 문제로 넘어갈 때(또는 퀴즈를 막 시작했을 때) 질문 제목으로 포커스를 옮긴다.
    // 설정 변경처럼 같은 문제를 다시 그리는 경우에는 포커스를 건드리지 않는다.
    const questionKey = `${session.id}:${session.index}`;
    if (lastQuestionFocusKey !== questionKey) {
      lastQuestionFocusKey = questionKey;
      requestAnimationFrame(() => {
        if (document.querySelector(".explanation-card")) return;
        document.querySelector<HTMLElement>(".quiz-page .quiz-title")?.focus({ preventScroll: true });
      });
    }
  }

  root.appendChild(page);
}

function renderMapAnswer(
  store: AppStore,
  question: QuizQuestion,
  answered: boolean,
  pickedId: string | null,
): HTMLElement {
  const correctIds = question.correctIds as RegionId[];
  const map = createDialectMap({
    interactive: !answered,
    pickedId: answered && pickedId ? (pickedId as RegionId) : null,
    correctIds: answered ? correctIds : [],
    onSelect: (region) => {
      if (!answered) store.answerQuestion(region);
    },
    mode: "quiz",
  });

  const buttons = REGION_LIST.map((region) => {
    const isCorrect = answered && correctIds.includes(region.id);
    const isPicked = answered && pickedId === region.id;
    const isWrong = isPicked && !isCorrect;
    const state = isCorrect && isPicked ? "정답 · 내 선택" : isCorrect ? "정답" : isWrong ? "내 선택" : "";
    const button = h(
      "button",
      {
        type: "button",
        class: `region-btn region-btn--${region.id}${isCorrect ? " is-correct" : ""}${isWrong ? " is-wrong" : ""}${isPicked ? " is-picked" : ""}`.trim(),
        disabled: answered,
        "aria-label": `${region.name} 지역${state ? `, ${state}` : " 선택"}, ${region.colorName} ${region.patternName} 무늬`,
        onClick: () => {
          if (!answered) store.answerQuestion(region.id);
        },
      },
      h("span", { class: `pattern-dot pattern-dot--${region.pattern}`, "aria-hidden": "true" }),
      h(
        "span",
        { class: "region-btn__text" },
        h("strong", {}, region.name),
        h("span", {}, `${region.colorName} · ${region.patternName}`),
      ),
      state
        ? h(
            "span",
            { class: "region-btn__state" },
            iconSpan(isCorrect ? "check" : "close", "region-btn__state-icon"),
            state,
          )
        : null,
    );
    return button;
  });

  return h(
    "section",
    { class: "map-answer", "aria-label": "지역 선택" },
    map,
    h("p", { class: "map-caption" }, MAP_NOTICE),
    mapDetailsButton("지도 자세히 보기", "map-details-button--quiz"),
    h(
      "fieldset",
      { class: "region-picker" },
      h("legend", { class: "region-picker__legend" }, "권역 버튼으로도 선택할 수 있어요"),
      h("div", { class: "region-buttons" }, ...buttons),
    ),
  );
}

function renderChoiceAnswer(
  store: AppStore,
  session: QuizSession,
  question: QuizQuestion,
  answered: boolean,
  pickedId: string | null,
): HTMLElement {
  const legendId = `choice-legend-${session.index}`;
  const choices = question.choices.map((choice, index) => {
    const isCorrect = answered && question.correctIds.includes(choice.id);
    const isPicked = answered && pickedId === choice.id;
    const isWrong = isPicked && !isCorrect;
    const inputId = `choice-${session.index}-${index}`;
    const stateText = isCorrect && isPicked ? "정답 · 내가 고른 답" : isCorrect ? "정답" : isWrong ? "내가 고른 답" : "";
    const input = h("input", {
      type: "radio",
      name: `quiz-choice-${session.index}`,
      id: inputId,
      value: choice.id,
      class: "choice-card__input",
      checked: isPicked,
      disabled: answered,
      onChange: () => {
        if (!answered) store.answerQuestion(choice.id);
      },
    });

    return h(
      "label",
      {
        class: `choice-card${isCorrect ? " is-correct" : ""}${isWrong ? " is-wrong" : ""}${isPicked ? " is-picked" : ""}${answered ? " is-disabled" : ""}`.trim(),
        for: inputId,
      },
      input,
      h("span", { class: "choice-card__marker", "aria-hidden": "true" }),
      h("span", { class: "choice-card__label" }, choice.label),
      stateText
        ? h(
            "span",
            { class: "choice-card__state" },
            iconSpan(isCorrect ? "check" : "close", "choice-card__state-icon"),
            stateText,
          )
        : null,
    );
  });

  const promptHint =
    question.mode === "meaning"
      ? "뜻을 고르면 바로 해설을 보여 줘요."
      : "지역 말을 고르면 바로 해설을 보여 줘요.";

  return h(
    "fieldset",
    { class: "choice-fieldset", "aria-labelledby": legendId },
    h("legend", { id: legendId, class: "sr-only" }, question.mode === "meaning" ? "표준어 뜻 고르기" : "알맞은 지역 말 고르기"),
    answered ? null : h("p", { class: "choice-hint" }, promptHint),
    h("div", { class: "choice-list" }, ...choices),
  );
}

function buildAnswerSummary(question: QuizQuestion, correct: boolean, pickedId: string | null): string {
  if (question.mode === "map") {
    const regions = regionLabelList(question.correctIds as RegionId[]);
    const pickedRegion = pickedId && (REGION_IDS as readonly string[]).includes(pickedId) ? regionName(pickedId as RegionId) : "";
    if (correct) return `주로 ${regions}에서 쓰는 말이에요.`;
    return `고른 지역은 ${pickedRegion || "알 수 없음"}이에요. 주로 ${regions}에서 쓰는 말이에요.`;
  }
  const correctChoice = question.choices.find((choice) => question.correctIds.includes(choice.id));
  const pickedChoice = question.choices.find((choice) => choice.id === pickedId);
  if (correct) return `정답은 “${correctChoice?.label ?? ""}”이에요.`;
  return `고른 답은 “${pickedChoice?.label ?? ""}”이에요. 정답은 “${correctChoice?.label ?? ""}”이에요.`;
}

function regionSummary(region: RegionId | "all"): string {
  return region === "all" ? "전체 권역" : regionName(region);
}

function renderResult(root: HTMLElement, store: AppStore, result: QuizResult): void {
  const wrong = result.wrongEntryIds
    .map((entryId) => store.getResolvedEntry(entryId))
    .filter((resolved): resolved is ResolvedEntry => Boolean(resolved));

  const reviewPanelId = "wrong-review-panel";
  const reviewPanel = h("div", { id: reviewPanelId, class: "wrong-review-panel", hidden: true });

  if (wrong.length > 0) {
    wrong.forEach((resolved, index) => {
      const { entry, pack, isCustom } = resolved;
      const audio = createAudioSection(entry);
      registerCleanup(audio.destroy);
      const details = h(
        "details",
        { class: "wrong-review", open: index === 0 },
        h(
          "summary",
          { class: "wrong-review__summary" },
          h("span", { class: "wrong-review__word" }, `“${entry.word}”`),
          h("span", { class: "wrong-review__std" }, entry.standard),
          h("span", { class: "wrong-review__regions" }, regionLabelList(entry.acceptedRegions)),
        ),
        h(
          "div",
          { class: "wrong-review__body" },
          h("div", { class: "wrong-review__badges" }, regionBadges(entry.acceptedRegions), pack.isSample ? h("span", { class: "badge badge-sample" }, "예시 데이터") : null, isCustom ? h("span", { class: "badge badge-custom" }, "교사 추가 팩") : null),
          audio.el,
          createEntryFacts(entry, pack, store.settings),
        ),
      );
      reviewPanel.appendChild(details);
    });
  }

  const heading = h("h1", { tabindex: "-1" }, result.total === 1 ? "한 문제 탐구를 마쳤어요" : "탐구를 마쳤어요");

  const toggle = wrong.length > 0
    ? h(
        "button",
        {
          type: "button",
          class: "btn btn-secondary btn-block",
          "aria-expanded": "false",
          "aria-controls": reviewPanelId,
          onClick: (event: Event) => {
            const button = event.currentTarget as HTMLButtonElement;
            const expanded = button.getAttribute("aria-expanded") === "true";
            button.setAttribute("aria-expanded", String(!expanded));
            reviewPanel.hidden = expanded;
            button.classList.toggle("is-open", !expanded);
          },
        },
        iconSpan("book", "btn-icon"),
        h("span", {}, `틀린 표현 다시 보기 (${wrong.length})`),
        h("span", { class: "btn-toggle-mark", "aria-hidden": "true" }, icon("arrowRight")),
      )
    : null;

  const page = h(
    "div",
    { class: "page quiz-result-page" },
    h("p", { class: "eyebrow" }, "탐구 결과"),
    heading,
    h(
      "section",
      { class: "result-card", "aria-label": "결과 요약" },
      h(
        "div",
        { class: "result-mark", "aria-hidden": "true" },
        iconSpan("flag"),
      ),
      h(
        "p",
        { class: "result-line" },
        h("strong", {}, `${result.total}문제 중 ${result.correctCount}개`),
        "를 맞혔어요.",
      ),
      h(
        "p",
        { class: "result-line result-line--pieces" },
        h("strong", {}, `말 조각 ${result.pieceCount}개`),
        "를 모았어요.",
      ),
      h(
        "div",
        { class: "result-tags" },
        h("span", { class: "category-chip" }, quizModeLabel(result.mode)),
        h("span", { class: "category-chip" }, regionSummary(result.region)),
      ),
      h(
        "p",
        { class: "result-note" },
        "맞힌 개수는 기기에 저장하지 않아요. 틀린 문제의 표현은 ‘다시 볼 말’에 모여요.",
      ),
    ),
    toggle,
    reviewPanel,
    h(
      "div",
      { class: "result-actions" },
      h(
        "button",
        {
          type: "button",
          class: "btn btn-primary btn-lg",
          onClick: () => {
            store.dismissQuizResult();
            navigateTo("#/quiz");
          },
        },
        "새 퀴즈 시작",
        icon("arrowRight", "icon-sm"),
      ),
      store.reviewList.length > 0
        ? h(
            "a",
            { class: "btn btn-secondary", href: "#/review" },
            iconSpan("book", "btn-icon"),
            `다시 볼 말 ${store.reviewList.length}개`,
          )
        : null,
      h("a", { class: "btn btn-secondary", href: "#/collection" }, iconSpan("grid", "btn-icon"), "도감 보기"),
      h("a", { class: "btn btn-ghost", href: "#/home" }, "홈으로"),
    ),
  );

  root.appendChild(page);

  if (lastFocusedResult !== result) {
    lastFocusedResult = result;
    // 결과 화면은 맨 위부터 보여 주고, 제목으로 포커스만 옮긴다(스크롤을 튀게 하지 않는다).
    window.scrollTo(0, 0);
    focusSoon(heading);
  }
}
