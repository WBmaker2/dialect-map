import { h, iconSpan } from "./dom";
import { dialogHeader, nextDialogId, showDialog } from "./overlay";

const SHORT_FLOW = [
  {
    time: "2분",
    title: "오늘의 방언",
    description: "오늘의 표현을 함께 읽고 뜻을 짐작해 본 뒤 카드로 확인해요.",
  },
  {
    time: "7분",
    title: "지도 퀴즈 3~5문제",
    description: "지도에서 찾기 문제를 풀고, 틀려도 해설을 먼저 읽어요.",
  },
  {
    time: "3~5분",
    title: "한 줄 나누기",
    description: "“오늘 새로 알게 된 점”을 한 줄씩 말해 보며 마무리해요.",
  },
];

const LESSON_FLOW = [
  {
    time: "3분",
    title: "오늘의 방언 살펴보기",
    description: "홈의 오늘의 방언을 함께 읽고, 뜻을 짐작해 본 뒤 해설 카드로 확인해요.",
  },
  {
    time: "10분",
    title: "지도 퀴즈 5문제",
    description: "개인 또는 짝과 함께 지도에서 찾기 퀴즈를 풀어요. 틀려도 해설을 먼저 읽고 말 조각을 모아요.",
  },
  {
    time: "15분",
    title: "모둠 말 카드 활동",
    description: "말 카드를 인쇄해 모둠별로 나눈 뒤, 표현을 읽고 뜻과 지역을 맞혀 봐요. 맞힌 카드는 말 조각 도감에 붙여요.",
  },
  {
    time: "12분",
    title: "함께 이야기하기",
    description: "아래 토론 질문 가운데 두세 가지를 골라 이야기하고, 존중 수업 약속을 함께 확인해요.",
  },
];

export const DISCUSSION_QUESTIONS = [
  "같은 뜻을 여러 지역에서 다르게 말하는 이유는 무엇일까요?",
  "표준어와 지역 말은 어떤 관계일까요?",
  "한 표현이 여러 지역에서 쓰인다는 것은 무엇을 알려 줄까요?",
  "지역 말을 처음 듣는 사람에게는 어떤 태도로 들어야 할까요?",
  "우리 주변에서 지역 말을 볼 수 있는 곳은 어디일까요?",
];

export const RESPECT_PROMISES = [
  "지역 말을 흉내 내며 웃지 않아요.",
  "표준어를 쓰는 사람과 지역 말을 쓰는 사람을 모두 존중해요.",
  "같은 말이라도 지역에 따라 뜻과 쓰임이 다를 수 있음을 인정해요.",
];

export function buildGuideContent(): HTMLElement {
  return h(
    "div",
    { class: "guide-content" },
    h(
      "p",
      { class: "inline-note" },
      iconSpan("info", "inline-note__icon"),
      "40분 수업 흐름과 10~15분 짧은 활동 흐름을 함께 담았어요. 화면으로 바로 진행할 때는 홈의 ‘수업 발표 모드’를 열어 오늘의 방언 → 지도 문제 3개 → 토론 질문·존중 약속 순서로 넘겨도 좋아요.",
    ),
    h(
      "section",
      { class: "guide-section", "aria-labelledby": "guide-flow-title" },
      h("h3", { id: "guide-flow-title", class: "guide-heading" }, "40분 수업 흐름"),
      h(
        "ol",
        { class: "lesson-flow" },
        ...LESSON_FLOW.map((step, index) =>
          h(
            "li",
            { class: "lesson-step" },
            h("span", { class: "lesson-step__num", "aria-hidden": "true" }, String(index + 1).padStart(2, "0")),
            h(
              "div",
              { class: "lesson-step__body" },
              h(
                "div",
                { class: "lesson-step__head" },
                h("h4", {}, step.title),
                h("span", { class: "time-chip" }, step.time),
              ),
              h("p", {}, step.description),
            ),
          ),
        ),
      ),
    ),
    h(
      "section",
      { class: "guide-section", "aria-labelledby": "guide-short-title" },
      h("h3", { id: "guide-short-title", class: "guide-heading" }, "10~15분 짧은 활동 흐름"),
      h(
        "ol",
        { class: "lesson-flow lesson-flow--short" },
        ...SHORT_FLOW.map((step, index) =>
          h(
            "li",
            { class: "lesson-step" },
            h("span", { class: "lesson-step__num", "aria-hidden": "true" }, String(index + 1).padStart(2, "0")),
            h(
              "div",
              { class: "lesson-step__body" },
              h(
                "div",
                { class: "lesson-step__head" },
                h("h4", {}, step.title),
                h("span", { class: "time-chip" }, step.time),
              ),
              h("p", {}, step.description),
            ),
          ),
        ),
      ),
    ),
    h(
      "section",
      { class: "guide-section", "aria-labelledby": "guide-questions-title" },
      h("h3", { id: "guide-questions-title", class: "guide-heading" }, "토론 질문 5가지"),
      h(
        "ol",
        { class: "discussion-list" },
        ...DISCUSSION_QUESTIONS.map((question) => h("li", {}, question)),
      ),
    ),
    h(
      "section",
      { class: "guide-section", "aria-labelledby": "guide-promises-title" },
      h("h3", { id: "guide-promises-title", class: "guide-heading" }, "존중 수업 약속"),
      h(
        "ul",
        { class: "promise-list" },
        ...RESPECT_PROMISES.map((promise) => h("li", {}, iconSpan("check", "promise-list__icon"), h("span", {}, promise))),
      ),
    ),
    h(
      "p",
      { class: "sample-footnote" },
      iconSpan("info", "sample-footnote__icon"),
      "내장 표현은 지역 화자·국어 교사 검수 전 예시 데이터예요. 수업 전에 검수된 팩으로 바꾸는 것을 권장해요.",
    ),
  );
}

export function openGuideDialog(): void {
  const titleId = nextDialogId("guide-title");
  showDialog({
    className: "dialog--guide",
    labelledBy: titleId,
    build: (close) => [
      dialogHeader("수업 가이드", close, {
        eyebrow: "교사용",
        titleId,
        closeLabel: "수업 가이드 닫기",
      }),
      h("div", { class: "dialog__body" }, buildGuideContent()),
    ],
  });
}
