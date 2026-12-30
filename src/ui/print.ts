import type { ResolvedEntry } from "../domain/types";
import { REGIONS, regionPatternLabel, regionName } from "../domain/regions";
import { CATEGORY_LABELS, primaryRegion, reviewLine } from "../domain/entries";
import { blankOutStandard } from "../domain/quiz";
import { h } from "./dom";
import { sourceListFromEntry } from "./entry-card";

export type PrintOptions = {
  includeAnswers: boolean;
  blankExample: boolean;
};

export const DEFAULT_PRINT_OPTIONS: PrintOptions = {
  includeAnswers: true,
  blankExample: true,
};

function compactSources(resolved: ResolvedEntry): string {
  const { entry, pack } = resolved;
  const sources = sourceListFromEntry(entry, pack);
  return sources
    .map((source) => `${source.title}(${source.publisher}, ${source.retrievedAt})`)
    .join(" / ");
}

export function buildPrintCard(resolved: ResolvedEntry, number: number, options: PrintOptions): HTMLElement {
  const { entry, pack, isCustom } = resolved;
  const primary = primaryRegion(entry);
  const region = REGIONS[primary];
  const sources = compactSources(resolved);
  const blanked = options.blankExample ? blankOutStandard(entry, "________") : entry.exampleStandard;
  const reviewLabel = pack.isSample ? "예시 검토" : "검수";

  const front = h(
    "div",
    { class: "print-card__front" },
    h("p", { class: "print-word" }, entry.word),
    entry.hint ? h("p", { class: "print-hint" }, entry.hint) : null,
    options.includeAnswers
      ? null
      : h(
          "div",
          { class: "print-write-lines" },
          h("p", { class: "print-prompt-line" }, h("span", {}, "뜻"), h("span", { class: "print-write-line", "aria-hidden": "true" })),
          h("p", { class: "print-prompt-line" }, h("span", {}, "주로 쓰는 지역"), h("span", { class: "print-write-line", "aria-hidden": "true" })),
        ),
    h(
      "div",
      { class: "print-example-prompt" },
      h("p", { class: "print-label" }, options.blankExample ? "표준어 예문 · 빈칸 채우기" : "표준어 예문"),
      h("p", { class: "print-example-text" }, blanked),
    ),
  );

  const answer = options.includeAnswers
    ? h(
        "section",
        { class: "print-card__answer", "aria-label": "정답과 해설" },
        h(
          "p",
          { class: "print-answer-head" },
          h("span", { class: "print-answer-badge" }, "정답"),
          h("span", { class: "print-standard" }, entry.standard),
        ),
        h("p", { class: "print-line" }, h("strong", {}, "지역 말 예문 "), entry.exampleDialect),
        h("p", { class: "print-line" }, h("strong", {}, "표준어 예문 "), entry.exampleStandard),
        h("p", { class: "print-line" }, h("strong", {}, "문화 메모 "), entry.cultureNote),
        h("p", { class: "print-line print-line--source" }, h("strong", {}, "출처 "), sources),
        h("p", { class: "print-line print-line--source" }, h("strong", {}, `${reviewLabel} `), reviewLine(entry.review)),
        pack.isSample
          ? h("p", { class: "print-sample" }, "예시 데이터 · 실제 수업 전 지역 화자·국어 교사 검수 필요")
          : null,
      )
    : h(
        "p",
        { class: "print-card__source" },
        h("strong", {}, "출처 "),
        sources,
        pack.isSample ? " · 예시 데이터" : "",
      );

  return h(
    "article",
    {
      class: `print-card print-card--${primary}${options.includeAnswers ? " has-answers" : " is-front-only"}`,
      "data-entry-id": entry.id,
    },
    h(
      "header",
      { class: "print-card__head" },
      h(
        "span",
        { class: "print-region" },
        h("span", { class: `print-region__dot print-region__dot--${region.pattern}`, "aria-hidden": "true" }),
        `${region.name} · ${CATEGORY_LABELS[entry.category]}`,
      ),
      h(
        "span",
        { class: "print-card__meta" },
        isCustom ? h("span", { class: "print-custom" }, "교사 추가 팩") : null,
        h("span", { class: "print-card__num" }, String(number + 1).padStart(2, "0")),
      ),
    ),
    front,
    answer,
    h(
      "footer",
      { class: "print-card__foot" },
      h("span", {}, "방언 지도 · 말의 고향 찾기"),
      h("span", {}, `${regionName(primary)} · ${regionPatternLabel(primary)}`),
    ),
  );
}

/** 4장을 한 장(페이지)으로 묶는다. 모자란 칸은 빈 카드로 채워 페이지 수를 맞춘다. */
export function buildPrintSheets(entries: ResolvedEntry[], options: PrintOptions): HTMLElement[] {
  const sheets: HTMLElement[] = [];
  for (let start = 0; start < entries.length; start += 4) {
    const chunk = entries.slice(start, start + 4);
    const sheet = h("section", {
      class: "print-sheet",
      "aria-label": `말 카드 ${Math.floor(start / 4) + 1}쪽`,
    });
    chunk.forEach((resolved, offset) => {
      sheet.appendChild(buildPrintCard(resolved, start + offset, options));
    });
    for (let emptyIndex = chunk.length; emptyIndex < 4; emptyIndex += 1) {
      sheet.appendChild(
        h(
          "div",
          { class: "print-card print-card--empty", "aria-hidden": "true" },
          h("span", {}, "빈 칸"),
        ),
      );
    }
    sheets.push(sheet);
  }
  return sheets;
}

export function countPrintPages(entryCount: number): number {
  return Math.ceil(entryCount / 4);
}

export function fillPrintRoot(root: HTMLElement, entries: ResolvedEntry[], options: PrintOptions): void {
  root.replaceChildren(...buildPrintSheets(entries, options));
}
