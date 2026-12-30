import type { AppStore } from "../app/store";
import { navigateTo } from "../app/router";
import type { DialectEntry, DialectPack, RegionId, Settings, Source } from "../domain/types";
import { REGIONS, regionName, regionLabelList } from "../domain/regions";
import { CATEGORY_LABELS, reviewLine, sourceLine } from "../domain/entries";
import { h, icon, iconSpan, type Child } from "./dom";
import { createAudioSection } from "./audio-control";
import { dialogHeader, nextDialogId, showDialog } from "./overlay";
import { confirmReplaceActiveQuiz } from "./quiz-actions";

export function regionBadge(regionId: RegionId, extraClass = ""): HTMLElement {
  const region = REGIONS[regionId];
  return h(
    "span",
    { class: `region-chip region-chip--${regionId} ${extraClass}`.trim() },
    h("span", { class: `pattern-dot pattern-dot--${region.pattern}`, "aria-hidden": "true" }),
    region.name,
  );
}

export function regionBadges(regionIds: RegionId[], extraClass = ""): HTMLElement {
  return h(
    "span",
    { class: `region-chips ${extraClass}`.trim() },
    ...regionIds.map((id) => regionBadge(id)),
  );
}

export function categoryChip(category: DialectEntry["category"]): HTMLElement {
  return h("span", { class: "category-chip" }, CATEGORY_LABELS[category]);
}

export function sampleBadge(): HTMLElement {
  return h("span", { class: "badge badge-sample" }, "예시 데이터");
}

export function customBadge(): HTMLElement {
  return h("span", { class: "badge badge-custom" }, "교사 추가 팩");
}

export function packBadges(pack: DialectPack, isCustom: boolean): HTMLElement {
  return h(
    "span",
    { class: "badge-row" },
    pack.isSample ? sampleBadge() : null,
    isCustom ? customBadge() : null,
  );
}

export function sourceItems(sources: Source[]): HTMLElement {
  return h(
    "ul",
    { class: "source-list" },
    ...sources.map((source) =>
      h(
        "li",
        { class: "source-item" },
        h("span", { class: "source-item__text" }, sourceLine(source)),
        source.url
          ? h(
              "a",
              {
                class: "source-link",
                href: source.url,
                target: "_blank",
                rel: "noopener noreferrer",
                "aria-label": `${source.title} 자료 보기(새 창)`,
              },
              "자료 보기",
              icon("external", "icon-xs"),
            )
          : null,
      ),
    ),
  );
}

export function sourceListFromEntry(entry: DialectEntry, pack: DialectPack): Source[] {
  return entry.sources
    .map((id) => pack.sources.find((source) => source.id === id))
    .filter((source): source is Source => Boolean(source));
}

export function reviewInfo(
  entry: DialectEntry,
  pack: DialectPack,
  settings: Pick<Settings, "showReviewInfo">,
): HTMLElement | null {
  if (!settings.showReviewInfo) return null;
  const label = pack.isSample ? "예시 검토" : "검수";
  return h(
    "div",
    { class: "detail-row detail-row--review" },
    h("dt", {}, label),
    h(
      "dd",
      {},
      h("p", { class: "review-line" }, reviewLine(entry.review)),
      entry.review.note ? h("p", { class: "review-note" }, entry.review.note) : null,
    ),
  );
}

/** 카드·해설·상세에서 함께 쓰는 예문·문화 메모·지역·출처·검수 블록 */
export function createEntryFacts(
  entry: DialectEntry,
  pack: DialectPack,
  settings: Pick<Settings, "showReviewInfo">,
  options: { showHint?: boolean; showRegions?: boolean } = {},
): HTMLElement {
  const sources = sourceListFromEntry(entry, pack);
  const rows: Child[] = [];

  rows.push(
    h(
      "dt",
      {},
      "예문",
    ),
    h(
      "dd",
      {},
      h(
        "div",
        { class: "example-pair" },
        h("p", { class: "example-line" }, h("span", { class: "example-tag example-tag--dialect" }, "지역 말"), h("span", { class: "example-text" }, entry.exampleDialect)),
        h("p", { class: "example-line" }, h("span", { class: "example-tag example-tag--standard" }, "표준어"), h("span", { class: "example-text" }, entry.exampleStandard)),
      ),
    ),
  );

  rows.push(
    h("dt", {}, "문화 메모"),
    h("dd", { class: "culture-note" }, entry.cultureNote),
  );

  if (options.showHint && entry.hint) {
    rows.push(h("dt", {}, "힌트"), h("dd", { class: "hint-text" }, entry.hint));
  }

  if (options.showRegions) {
    rows.push(
      h("dt", {}, "주로 쓰는 지역"),
      h(
        "dd",
        {},
        h(
          "div",
          { class: "regions-detail" },
          regionBadges(entry.acceptedRegions),
          h("span", { class: "regions-detail__text" }, `${regionLabelList(entry.acceptedRegions)}에서 주로 써요.`),
        ),
      ),
    );
  }

  const review = reviewInfo(entry, pack, settings);
  if (review) {
    const dt = review.querySelector("dt");
    const dd = review.querySelector("dd");
    if (dt) rows.push(dt);
    if (dd) rows.push(dd);
  }

  if (sources.length > 0) {
    rows.push(h("dt", {}, "출처"), h("dd", {}, sourceItems(sources)));
  }

  return h("dl", { class: "entry-facts" }, ...rows);
}

export type EntryDialogOptions = {
  note?: string;
  onQuiz?: (entry: DialectEntry) => void;
};

/**
 * 말 사전·도감·오늘의 방언에서 여는 표현 카드.
 * 사전 열람은 도감에 담지 않는다는 점을 note로 안내할 수 있다.
 */
export function openEntryDialog(
  store: AppStore,
  entryId: string,
  options: EntryDialogOptions = {},
): void {
  const resolved = store.getResolvedEntry(entryId);
  if (!resolved) return;
  const { entry, pack, isCustom } = resolved;
  const titleId = nextDialogId("entry-title");
  let audioSection: ReturnType<typeof createAudioSection> | null = null;
  let closeFn: () => void = () => {};

  showDialog({
    className: "dialog--entry",
    labelledBy: titleId,
    onClosed: () => {
      audioSection?.destroy();
      audioSection = null;
    },
    build: (close) => {
      closeFn = close;
      audioSection = createAudioSection(entry);

      const actions = h(
        "div",
        { class: "dialog__actions" },
        h(
          "button",
          {
            type: "button",
            class: "btn btn-primary",
            onClick: () => {
              void (async () => {
                const ok = await confirmReplaceActiveQuiz(store);
                if (!ok) return;
                close();
                if (options.onQuiz) options.onQuiz(entry);
                else {
                  store.startSingleQuiz(entry.id, "map");
                  navigateTo("#/quiz");
                }
              })();
            },
          },
          "이 말로 문제 풀기",
          icon("arrowRight", "icon-sm"),
        ),
        h("button", { type: "button", class: "btn btn-secondary", onClick: close }, "닫기"),
      );

      return [
        dialogHeader(entry.word, () => closeFn(), {
          eyebrow: `${pack.title} · ${CATEGORY_LABELS[entry.category]}`,
          titleId,
          closeLabel: "표현 카드 닫기",
        }),
        h(
          "div",
          { class: "dialog__body entry-dialog__body" },
          h(
            "div",
            { class: "entry-dialog__lead" },
            h("p", { class: "entry-dialog__standard" }, entry.standard),
            h(
              "div",
              { class: "entry-dialog__meta" },
              regionBadges(entry.acceptedRegions),
              categoryChip(entry.category),
              packBadges(pack, isCustom),
            ),
          ),
          audioSection.el,
          options.note ? h("p", { class: "inline-note" }, iconSpan("info", "inline-note__icon"), options.note) : null,
          createEntryFacts(entry, pack, store.settings, { showHint: true, showRegions: true }),
          actions,
        ),
      ];
    },
  });
}

export function entryWordWithQuotes(word: string): HTMLElement {
  return h("span", { class: "word-quote" }, `“${word}”`);
}

export function regionNamesText(ids: RegionId[]): string {
  return ids.map(regionName).join("·");
}
