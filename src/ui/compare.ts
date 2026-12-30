import type { AppStore } from "../app/store";
import { COMPARE_GROUPS } from "../data/compare-groups";
import {
  buildCompareQuestions,
  gradeCompareAnswer,
  resolveCompareGroups,
  type CompareQuestion,
} from "../domain/compare";
import { primaryRegion } from "../domain/entries";
import { regionName } from "../domain/regions";
import { createRng } from "../domain/quiz";
import type { DialectEntry } from "../domain/types";
import { clear, h, icon, iconSpan } from "./dom";
import { categoryChip, openEntryDialog, regionBadges, sampleBadge } from "./entry-card";

export function renderCompare(root: HTMLElement, store: AppStore): void {
  const groups = resolveCompareGroups(COMPARE_GROUPS, store.getEntries());

  const quizHost = h("div", { class: "compare-quiz-host" });
  let questions: CompareQuestion[] = [];
  let index = 0;
  let selected = new Set<string>();
  let submitted = false;
  let correctCount = 0;
  let finished = false;

  const focusQuiz = (): void => {
    requestAnimationFrame(() => {
      quizHost.querySelector<HTMLElement>("[data-quiz-focus]")?.focus({ preventScroll: true });
    });
  };

  const startQuiz = (): void => {
    const seed = (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
    questions = buildCompareQuestions(COMPARE_GROUPS, store.getEntries(), createRng(seed));
    index = 0;
    selected = new Set();
    submitted = false;
    correctCount = 0;
    finished = false;
    renderQuiz();
    focusQuiz();
  };

  const submitAnswer = (): void => {
    const question = questions[index];
    if (!question || submitted || selected.size !== 2) return;
    submitted = true;
    if (gradeCompareAnswer(question, [...selected])) correctCount += 1;
    renderQuiz();
    focusQuiz();
  };

  const nextQuestion = (): void => {
    if (!submitted) return;
    if (index + 1 >= questions.length) {
      finished = true;
      renderQuiz();
      focusQuiz();
      return;
    }
    index += 1;
    selected = new Set();
    submitted = false;
    renderQuiz();
    focusQuiz();
  };

  const renderQuiz = (): void => {
    clear(quizHost);

    if (questions.length === 0 && !finished) {
      if (quizHost.dataset.started === "true") {
        quizHost.appendChild(
          h(
            "div",
            { class: "compare-quiz card" },
            h("p", { class: "inline-note" }, "지금은 비교 퀴즈를 만들 수 없어요. 비교 묶음에 표현이 2개 이상 있어야 해요."),
          ),
        );
        return;
      }
      quizHost.appendChild(
        h(
          "section",
          { class: "compare-quiz card", "aria-labelledby": "compare-quiz-title" },
          h(
            "div",
            { class: "compare-quiz__intro" },
            h("p", { class: "eyebrow" }, "비교 퀴즈"),
            h("h2", { id: "compare-quiz-title", tabindex: "-1" }, "뜻이 같은 두 표현을 찾아보세요"),
            h(
              "p",
              {},
              "네 보기 가운데 표준어 뜻이 같은 지역 말 두 가지를 고르면 돼요. 4문제이고, 맞힌 개수는 저장하지 않아요.",
            ),
          ),
          h(
            "button",
            { type: "button", class: "btn btn-primary btn-lg", onClick: () => { quizHost.dataset.started = "true"; startQuiz(); } },
            "비교 퀴즈 시작",
            icon("arrowRight", "icon-sm"),
          ),
        ),
      );
      return;
    }

    if (finished) {
      quizHost.appendChild(
        h(
          "section",
          { class: "compare-quiz compare-quiz--result card", "aria-labelledby": "compare-quiz-result-title" },
          h("p", { class: "eyebrow" }, "비교 퀴즈 결과"),
          h("h2", { id: "compare-quiz-result-title", tabindex: "-1", "data-quiz-focus": true }, "비교 퀴즈를 마쳤어요"),
          h(
            "p",
            { class: "result-line" },
            h("strong", {}, `${questions.length}문제 중 ${correctCount}개`),
            "를 맞혔어요.",
          ),
          h("p", { class: "result-note" }, "맞힌 개수는 기기에 저장하지 않아요. 틀린 묶음은 위의 비교 카드에서 다시 살펴보세요."),
          h(
            "div",
            { class: "result-actions" },
            h("button", { type: "button", class: "btn btn-primary", onClick: startQuiz }, "다시 풀기"),
            h("a", { class: "btn btn-secondary", href: "#/match" }, iconSpan("grid", "btn-icon"), "짝짓기 퍼즐"),
          ),
        ),
      );
      return;
    }

    const question = questions[index]!;
    const correctEntries = question.correctIds
      .map((id) => store.getEntry(id))
      .filter((entry): entry is DialectEntry => Boolean(entry));
    const correctLabels = correctEntries.map((entry) => `‘${entry.word}’`).join(", ");
    const isCorrect = submitted && gradeCompareAnswer(question, [...selected]);

    const submitButton = h(
      "button",
      {
        type: "button",
        class: "btn btn-primary",
        disabled: !submitted && selected.size !== 2,
        onClick: submitAnswer,
      },
      "답 확인",
    );

    const list = h("div", { class: "compare-choice-list" });
    const inputs: HTMLInputElement[] = [];
    const updateSelectionUi = (): void => {
      for (const input of inputs) {
        const checked = selected.has(input.value);
        input.checked = checked;
        input.disabled = submitted || (!checked && selected.size >= 2);
        input.closest(".compare-choice")?.classList.toggle("is-selected", checked);
      }
      submitButton.disabled = submitted || selected.size !== 2;
      const hintNode = quizHost.querySelector<HTMLElement>(".compare-quiz__hint");
      if (hintNode) {
        hintNode.textContent =
          selected.size === 2
            ? "두 개를 골랐어요. ‘답 확인’을 눌러 보세요."
            : `두 개를 고르세요. (${selected.size} / 2)`;
      }
    };

    question.choices.forEach((choice, choiceIndex) => {
      const inputId = `compare-${index}-${choiceIndex}`;
      const input = h("input", {
        type: "checkbox",
        class: "compare-choice__input",
        id: inputId,
        name: `compare-choice-${index}`,
        value: choice.id,
        checked: selected.has(choice.id),
        disabled: submitted,
        onChange: () => {
          if (submitted) return;
          if (selected.has(choice.id)) {
            selected.delete(choice.id);
          } else if (selected.size < 2) {
            selected.add(choice.id);
          }
          updateSelectionUi();
        },
      });
      inputs.push(input);
      const isCorrectChoice = question.correctIds.includes(choice.id);
      const isWrongChoice = submitted && selected.has(choice.id) && !isCorrectChoice;
      const stateText = submitted
        ? isCorrectChoice
          ? "정답"
          : selected.has(choice.id)
            ? "내가 고른 답"
            : ""
        : "";
      list.appendChild(
        h(
          "label",
          {
            class: `compare-choice${submitted && isCorrectChoice ? " is-correct" : ""}${isWrongChoice ? " is-wrong" : ""}${submitted ? " is-disabled" : ""}`.trim(),
            for: inputId,
          },
          input,
          h("span", { class: "compare-choice__marker", "aria-hidden": "true" }),
          h("span", { class: "compare-choice__label" }, choice.label),
          stateText
            ? h(
                "span",
                { class: "compare-choice__state" },
                iconSpan(isCorrectChoice ? "check" : "close"),
                stateText,
              )
            : null,
        ),
      );
    });

    const feedback = submitted
      ? h(
          "div",
          { class: `compare-feedback ${isCorrect ? "is-correct" : "is-wrong"}`, role: "status", "aria-live": "polite" },
          h(
            "p",
            { class: "compare-feedback__title", tabindex: "-1", "data-quiz-focus": true },
            isCorrect ? "정답이에요" : "아쉬워요, 정답을 확인해 보세요",
          ),
          h("p", { class: "compare-feedback__summary" }, `뜻이 같은 두 표현은 ${correctLabels}예요.`),
          h(
            "div",
            { class: "compare-feedback__pairs" },
            ...correctEntries.map((entry) =>
              h(
                "div",
                { class: `compare-feedback__pair region-accent--${primaryRegion(entry)}`.trim() },
                regionBadges(entry.acceptedRegions, "region-chips--small"),
                h("strong", {}, entry.word),
                h("span", {}, entry.standard),
              ),
            ),
          ),
          h("p", { class: "compare-feedback__note" }, correctEntries[0]?.cultureNote ?? ""),
        )
      : null;

    quizHost.appendChild(
      h(
        "section",
        { class: "compare-quiz card", "aria-labelledby": "compare-quiz-title", "data-started": "true" },
        h(
          "div",
          { class: "compare-quiz__top" },
          h("p", { class: "eyebrow" }, "비교 퀴즈"),
          h("span", { class: "quiz-count" }, `${index + 1} / ${questions.length}`),
        ),
        h("h2", { id: "compare-quiz-title", class: "compare-quiz__prompt", tabindex: "-1", "data-quiz-focus": !submitted ? true : undefined }, question.prompt),
        h(
          "fieldset",
          { class: "compare-choice-fieldset", disabled: submitted },
          h("legend", { class: "sr-only" }, "뜻이 같은 지역 말 두 개 고르기"),
          list,
        ),
        feedback
          ? feedback
          : h(
              "div",
              { class: "compare-quiz__footer" },
              h("p", { class: "compare-quiz__hint" }, selected.size === 2 ? "두 개를 골랐어요. ‘답 확인’을 눌러 보세요." : `두 개를 고르세요. (${selected.size} / 2)`),
              submitButton,
            ),
        submitted
          ? h(
              "div",
              { class: "compare-quiz__footer" },
              h("span"),
              h(
                "button",
                { type: "button", class: "btn btn-primary btn-lg", onClick: nextQuestion },
                index + 1 >= questions.length ? "결과 보기" : "다음 문제",
                icon("arrowRight", "icon-sm"),
              ),
            )
          : null,
      ),
    );

    if (!submitted) updateSelectionUi();
  };

  const groupCards = h(
    "div",
    { class: "compare-groups" },
    ...groups.map(({ group, entries }) =>
      h(
        "article",
        { class: "compare-group card", "aria-labelledby": `compare-${group.id}-title` },
        h(
          "header",
          { class: "compare-group__head" },
          h("div", {}, h("p", { class: "eyebrow" }, "같은 뜻, 다른 말"), h("h2", { id: `compare-${group.id}-title` }, group.title)),
          h("span", { class: "standard-pill" }, group.standardLabel),
        ),
        h("p", { class: "compare-group__desc" }, group.description),
        h(
          "div",
          { class: "compare-group__cards" },
          ...entries.map((entry) => {
            const region = primaryRegion(entry);
            return h(
              "button",
              {
                type: "button",
                class: `compare-card region-accent--${region}`,
                "aria-label": `${entry.word}, ${entry.standard}. ${regionName(region)} 표현 카드 열기`,
                onClick: () =>
                  openEntryDialog(store, entry.id, {
                    note: "비교 카드에서 미리 보는 것은 말 조각 도감에 담기지 않아요. 퀴즈 해설에서 만나면 담겨요.",
                  }),
              },
              h(
                "span",
                { class: "compare-card__top" },
                regionBadges(entry.acceptedRegions, "region-chips--small"),
                categoryChip(entry.category),
              ),
              h("strong", { class: "compare-card__word" }, entry.word),
              h("span", { class: "compare-card__standard" }, entry.standard),
              h("span", { class: "compare-card__example" }, entry.exampleDialect),
              h("span", { class: "compare-card__more", "aria-hidden": "true" }, "카드 보기", icon("arrowRight", "icon-xs")),
            );
          }),
        ),
      ),
    ),
  );

  root.appendChild(
    h(
      "div",
      { class: "page compare-page" },
      h(
        "header",
        { class: "page-head page-head--split" },
        h(
          "div",
          {},
          h("p", { class: "eyebrow" }, "말 비교"),
          h("h1", { tabindex: "-1" }, "같은 뜻, 다른 지역 말"),
          h(
            "p",
            { class: "page-lead" },
            "표준어 뜻 하나에도 지역마다 다른 표현이 있어요. 나란히 놓고 비교해 보면 지역 말이 ‘다른 말’이 아니라 ‘각자의 말’로 보여요.",
          ),
        ),
        h(
          "div",
          { class: "page-head__actions" },
          h("a", { class: "btn btn-secondary", href: "#/match" }, iconSpan("grid", "btn-icon"), "짝짓기 퍼즐"),
        ),
      ),
      store.builtinPack.isSample
        ? h(
            "div",
            { class: "sample-note-line" },
            sampleBadge(),
            h("p", {}, "지금 비교 묶음은 지역 화자·국어 교사 검수 전 예시 데이터를 바탕으로 한 학습용 정리예요."),
          )
        : null,
      quizHost,
      groupCards,
    ),
  );

  renderQuiz();
}
