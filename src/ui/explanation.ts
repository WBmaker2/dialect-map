import type { DialectPack, ResolvedEntry, Settings } from "../domain/types";
import { regionLabelList } from "../domain/regions";
import { h, iconSpan, type Child } from "./dom";
import { createAudioSection } from "./audio-control";
import { createDialectMap } from "./map";
import { mapDetailsButton } from "./map-dialog";
import { createEntryFacts, packBadges, regionBadges } from "./entry-card";
import { registerCleanup } from "./lifecycle";

export type ExplanationCardOptions = {
  resolved: ResolvedEntry;
  settings: Pick<Settings, "showReviewInfo">;
  correct: boolean;
  /** "정답 지역은 경상이에요."처럼 결과를 풀어 쓴 문장 */
  answerSummary: string;
  /** 해설 제목에 연결할 id. 퀴즈 화면에서 포커스를 옮길 때 쓴다. */
  titleId: string;
  /** quiz: 퀴즈 응답 직후 해설, review: 결과 화면의 다시 보기 카드 */
  variant?: "quiz" | "review";
  /** 포커스를 받을 수 있게 제목에 tabindex=-1을 붙인다. */
  focusTitle?: boolean;
};

/**
 * 응답 후 항상 보여 주는 해설 카드.
 * 정오답, 정답 지역(지도 강조), 뜻, 예문, 문화 메모, 복수 지역 안내, 음원(있을 때), 출처·검수를 담는다.
 */
export function createExplanationCard(options: ExplanationCardOptions): HTMLElement {
  const { resolved, settings, correct, answerSummary, titleId, variant = "quiz", focusTitle = false } = options;
  const { entry, pack, isCustom } = resolved;
  const audio = createAudioSection(entry);
  registerCleanup(audio.destroy);

  const title =
    variant === "review"
      ? "다시 볼 표현"
      : correct
        ? "정답이에요"
        : "아쉬워요, 해설을 볼까요?";

  const heading = h(
    "h2",
    {
      id: titleId,
      class: "explanation-card__title",
      tabindex: focusTitle ? "-1" : null,
    },
    title,
  );

  const header: Child[] = [
    h(
      "div",
      { class: "explanation-card__status" },
      h("span", { class: "verdict-mark", "aria-hidden": "true" }, iconSpan(correct ? "check" : "book")),
      h(
        "div",
        { class: "explanation-card__heading" },
        heading,
        variant === "quiz" ? h("p", { class: "explanation-card__summary" }, answerSummary) : null,
      ),
    ),
    h(
      "div",
      { class: "explanation-card__meta" },
      packBadges(pack, isCustom),
      h("span", { class: "pack-name" }, pack.title),
    ),
  ];

  const regionPanel = h(
    "div",
    { class: "explanation-region-panel" },
    h(
      "div",
      { class: "explanation-region-panel__map" },
      createDialectMap({
        interactive: false,
        correctIds: entry.acceptedRegions,
        mode: "explain",
      }),
      mapDetailsButton("지도 자세히 보기", "map-details-button--explain"),
    ),
    h(
      "div",
      { class: "explanation-region-panel__text" },
      h("p", { class: "fact-label" }, "주로 쓰는 지역"),
      regionBadges(entry.acceptedRegions),
      h("p", { class: "region-sentence" }, `${regionLabelList(entry.acceptedRegions)}에서 주로 쓰는 말이에요.`),
      entry.acceptedRegions.length > 1
        ? h(
            "p",
            { class: "multi-region-note" },
            iconSpan("info", "multi-region-note__icon"),
            `다른 지역에서도 쓸 수 있어요. ${regionLabelList(entry.acceptedRegions)}에서 두루 쓰는 표현이에요.`,
          )
        : null,
    ),
  );

  return h(
    "section",
    {
      class: `explanation-card ${correct ? "is-correct" : "is-wrong"} explanation-card--${variant}`,
      "aria-labelledby": titleId,
    },
    h("div", { class: "explanation-card__head" }, ...header),
    h(
      "div",
      { class: "explanation-card__body" },
      h(
        "p",
        { class: "meaning-line" },
        h("span", { class: "meaning-line__word" }, `“${entry.word}”`),
        h("span", { class: "meaning-line__arrow", "aria-hidden": "true" }, "→"),
        h("span", { class: "meaning-line__standard" }, entry.standard),
      ),
      audio.el,
      regionPanel,
      createEntryFacts(entry, pack, settings),
    ),
  );
}

export function sampleNoticeText(pack: DialectPack): string {
  return pack.isSample
    ? "예시 데이터 · 지역 화자와 국어 교사 검수 전"
    : "검수된 팩";
}
