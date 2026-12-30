import type { ResolvedEntry } from "../domain/types";
import { REGIONS, REGION_LIST, regionPatternLabel, regionName } from "../domain/regions";
import { CATEGORY_LABELS, primaryRegion, reviewLine } from "../domain/entries";
import { blankOutStandard } from "../domain/quiz";
import { h } from "./dom";
import { sourceListFromEntry } from "./entry-card";
import { DISCUSSION_QUESTIONS, RESPECT_PROMISES } from "./guide";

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
  fillPrintRootNodes(root, buildPrintSheets(entries, options));
}

/** 카드 시트든 활동지 시트든 만든 인쇄용 노드를 #print-root에 그대로 넣는다. */
export function fillPrintRootNodes(root: HTMLElement, sheets: HTMLElement[]): void {
  root.replaceChildren(...sheets.map((sheet) => sheet.cloneNode(true) as HTMLElement));
}

export type WorksheetOptions = {
  /** 활동지 아래에 넣을 예시 데이터 안내. 없으면 넣지 않는다. */
  sampleNotice?: string;
};

function worksheetLines(count: number): HTMLElement {
  return h(
    "div",
    { class: "ws-lines", "aria-hidden": "true" },
    ...Array.from({ length: count }, () => h("span", { class: "ws-line" })),
  );
}

/**
 * 모둠 활동지 A4 2쪽.
 * 1쪽: 모둠 정보·6권역 진행표·새로 알게 된 점·더 궁금한 점
 * 2쪽: 토론 질문 기록·존중 약속 확인·오늘의 한 줄
 */
export function buildWorksheetSheets(options: WorksheetOptions = {}): HTMLElement[] {
  const sampleNotice = options.sampleNotice?.trim() ?? "";

  const pageOne = h(
    "section",
    { class: "print-sheet print-sheet--worksheet print-worksheet print-worksheet--1", "aria-label": "모둠 활동지 1쪽" },
    h(
      "header",
      { class: "ws-head" },
      h("p", { class: "ws-kicker" }, "방언 지도 · 모둠 활동지"),
      h("h1", { class: "ws-title" }, "우리 지역 말 탐구"),
      h(
        "div",
        { class: "ws-info-row" },
        h("span", { class: "ws-info-field ws-info-field--wide" }, "모둠 이름"),
        h("span", { class: "ws-info-field ws-info-field--wide" }, "구성원"),
        h("span", { class: "ws-info-field" }, "날짜"),
      ),
    ),
    h(
      "section",
      { class: "ws-section" },
      h("h2", { class: "ws-heading" }, "1. 모둠 진행표"),
      h(
        "p",
        { class: "ws-help" },
        "말 카드를 보며 6개 권역에서 기억할 표현을 하나씩 골라 적어요. 뜻을 확인했으면 마지막 칸에 표시해요.",
      ),
      h(
        "table",
        { class: "ws-table" },
        h(
          "thead",
          {},
          h(
            "tr",
            {},
            h("th", { scope: "col", class: "ws-col-region" }, "권역"),
            h("th", { scope: "col" }, "기억할 표현"),
            h("th", { scope: "col" }, "표준어 뜻"),
            h("th", { scope: "col", class: "ws-col-check" }, "확인"),
          ),
        ),
        h(
          "tbody",
          {},
          ...REGION_LIST.map((region) =>
            h(
              "tr",
              {},
              h(
                "th",
                { scope: "row", class: "ws-region-cell" },
                h("strong", {}, region.name),
                h("span", {}, region.patternName),
              ),
              h("td", {}),
              h("td", {}),
              h("td", { class: "ws-check-cell" }, h("span", { class: "ws-check-box", "aria-hidden": "true" })),
            ),
          ),
        ),
      ),
    ),
    h(
      "section",
      { class: "ws-section" },
      h("h2", { class: "ws-heading" }, "2. 새로 알게 된 점"),
      worksheetLines(4),
    ),
    h(
      "section",
      { class: "ws-section" },
      h("h2", { class: "ws-heading" }, "3. 더 궁금한 점"),
      worksheetLines(3),
    ),
    h(
      "footer",
      { class: "ws-foot" },
      h("span", {}, sampleNotice || "학습용 6권역 지도 · 지역 말을 존중하며 배워요"),
      h("span", {}, "1 / 2"),
    ),
  );

  const discussionPrompts = DISCUSSION_QUESTIONS.slice(0, 3);

  const pageTwo = h(
    "section",
    { class: "print-sheet print-sheet--worksheet print-worksheet print-worksheet--2", "aria-label": "모둠 활동지 2쪽" },
    h(
      "header",
      { class: "ws-head ws-head--compact" },
      h("p", { class: "ws-kicker" }, "방언 지도 · 모둠 활동지"),
      h("h1", { class: "ws-title" }, "함께 이야기하고 약속해요"),
    ),
    h(
      "section",
      { class: "ws-section" },
      h("h2", { class: "ws-heading" }, "4. 토론 질문에 답해 보기"),
      h("p", { class: "ws-help" }, "모둠에서 고른 질문 두 가지를 중심으로 이야기하고, 친구들의 생각을 짧게 적어요."),
      h(
        "ol",
        { class: "ws-discussion-list" },
        ...discussionPrompts.map((question) =>
          h(
            "li",
            { class: "ws-discussion" },
            h("p", { class: "ws-discussion__question" }, question),
            worksheetLines(2),
          ),
        ),
      ),
    ),
    h(
      "section",
      { class: "ws-section" },
      h("h2", { class: "ws-heading" }, "5. 존중 수업 약속"),
      h(
        "ul",
        { class: "ws-promises" },
        ...RESPECT_PROMISES.map((promise) =>
          h(
            "li",
            {},
            h("span", { class: "ws-check-box", "aria-hidden": "true" }),
            h("span", {}, promise),
          ),
        ),
      ),
    ),
    h(
      "section",
      { class: "ws-section" },
      h("h2", { class: "ws-heading" }, "6. 오늘의 한 줄"),
      worksheetLines(2),
    ),
    h(
      "footer",
      { class: "ws-foot" },
      h("span", {}, "배운 점: 서로 다른 말을 틀린 말이 아니라 각자의 말로 존중해요."),
      h("span", {}, "2 / 2"),
    ),
  );

  return [pageOne, pageTwo];
}

/** 활동지 미리보기에 쓰는 안내 문구. */
export function worksheetSummary(sample: boolean): string {
  return sample
    ? "모둠 활동지 2쪽 · A4 2장 (1쪽 진행표·기록, 2쪽 토론·존중 약속) · 예시 데이터 안내 포함"
    : "모둠 활동지 2쪽 · A4 2장 (1쪽 진행표·기록, 2쪽 토론·존중 약속)";
}
