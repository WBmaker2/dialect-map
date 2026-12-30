import type { AppStore } from "../app/store";
import type { RegionId } from "../domain/types";
import { REGION_IDS } from "../domain/types";
import { REGION_LIST } from "../domain/regions";
import { progressByRegion, totalProgress } from "../domain/collection";
import { h, icon, iconSpan } from "./dom";
import { customBadge, openEntryDialog, sampleBadge } from "./entry-card";
import { openConfirmDialog, showToast } from "./overlay";

export function renderCollection(root: HTMLElement, store: AppStore): void {
  const entries = store.getEntries();
  const progress = progressByRegion(store.collection, entries);
  const overall = totalProgress(store.collection, entries);
  const params = store.route.params;
  const regionParam = params.get("region");
  let activeFilter: RegionId | "all" =
    regionParam && (REGION_IDS as readonly string[]).includes(regionParam)
      ? (regionParam as RegionId)
      : "all";

  const gridWrap = h("div", { class: "collection-grids" });
  const tabsWrap = h("div", { class: "filter-tabs", role: "group", "aria-label": "권역별 도감 보기" });

  const renderTabs = (): void => {
    tabsWrap.replaceChildren();
    const allButton = h(
      "button",
      {
        type: "button",
        class: `filter-tab${activeFilter === "all" ? " is-active" : ""}`,
        "aria-pressed": String(activeFilter === "all"),
        onClick: () => {
          activeFilter = "all";
          renderTabs();
          renderGrid();
        },
      },
      h("span", {}, "전체"),
      h("span", { class: "filter-tab__count" }, `${overall.seen}/${overall.total}`),
    );
    tabsWrap.appendChild(allButton);
    for (const region of REGION_LIST) {
      const item = progress[region.id];
      tabsWrap.appendChild(
        h(
          "button",
          {
            type: "button",
            class: `filter-tab${activeFilter === region.id ? " is-active" : ""}`,
            "aria-pressed": String(activeFilter === region.id),
            onClick: () => {
              activeFilter = region.id;
              renderTabs();
              renderGrid();
            },
          },
          h("span", { class: `pattern-dot pattern-dot--${region.id} pattern-dot--${region.pattern}`, "aria-hidden": "true" }),
          h("span", {}, region.name),
          h("span", { class: "filter-tab__count" }, `${item.seen}/${item.total}`),
        ),
      );
    }
  };

  const renderGrid = (): void => {
    gridWrap.replaceChildren();
    const regions = activeFilter === "all" ? REGION_LIST : REGION_LIST.filter((region) => region.id === activeFilter);
    for (const region of regions) {
      const regionEntries = store.allEntries.filter(({ entry }) => entry.acceptedRegions[0] === region.id);
      const item = progress[region.id];
      const cards = regionEntries.map((resolved, index) => {
        const { entry, isCustom } = resolved;
        const seen = store.collection.includes(entry.id);
        const slot = `${region.name} ${index + 1}번 칸`;
        if (!seen) {
          return h(
            "li",
            {},
            h(
              "div",
              {
                class: "piece-card is-locked",
                role: "img",
                "aria-label": `아직 만나지 못한 말, ${slot}`,
              },
              h(
                "span",
                { class: "piece-card__top" },
                h("span", { class: "piece-card__slot" }, slot),
              ),
              h("span", { class: "piece-card__lock-icon", "aria-hidden": "true" }, icon("lock")),
              h("span", { class: "piece-card__locked-word", "aria-hidden": "true" }, "??"),
              h("span", { class: "piece-card__locked-label", "aria-hidden": "true" }, "아직 만나지 못한 말"),
            ),
          );
        }
        return h(
          "li",
          {},
          h(
            "button",
            {
              type: "button",
              class: `piece-card is-seen region-accent--${region.id}`,
              "aria-label": `${entry.word}, ${entry.standard}. ${region.name} 말 조각. 카드 열기`,
              onClick: () => openEntryDialog(store, entry.id),
            },
            h(
              "span",
              { class: "piece-card__top" },
              h(
                "span",
                { class: "piece-card__slot" },
                h("span", { class: `pattern-dot pattern-dot--${region.id} pattern-dot--${region.pattern}`, "aria-hidden": "true" }),
                `${region.name} ${String(index + 1).padStart(2, "0")}`,
              ),
              isCustom ? customBadge() : null,
            ),
            h("strong", { class: "piece-card__word" }, entry.word),
            h("span", { class: "piece-card__standard" }, entry.standard),
            h(
              "span",
              { class: "piece-card__more", "aria-hidden": "true" },
              "카드 보기",
              icon("arrowRight", "icon-xs"),
            ),
          ),
        );
      });

      gridWrap.appendChild(
        h(
          "section",
          { class: "collection-region", "aria-labelledby": `collection-region-${region.id}` },
          h(
            "div",
            { class: "collection-region__head" },
            h(
              "h2",
              { id: `collection-region-${region.id}` },
              h("span", { class: `pattern-dot pattern-dot--${region.id} pattern-dot--${region.pattern}`, "aria-hidden": "true" }),
              region.name,
            ),
            h("span", { class: "collection-region__count" }, `${item.seen} / ${item.total}`),
          ),
          h("ul", { class: "piece-grid" }, ...cards),
        ),
      );
    }
  };

  const resetButton = h(
    "button",
    {
      type: "button",
      class: "btn btn-ghost btn-danger-text",
      disabled: store.collection.length === 0,
      onClick: () => {
        void openConfirmDialog({
          title: "말 조각 도감을 비울까요?",
          message: "모은 말 조각이 모두 사라져요. 다시 모으려면 퀴즈 해설이나 오늘의 방언에서 표현을 만나야 해요.",
          confirmLabel: "도감 비우기",
          cancelLabel: "그대로 두기",
          tone: "danger",
        }).then((ok) => {
          if (!ok) return;
          store.resetCollection();
          showToast("말 조각 도감을 비웠어요.");
        });
      },
    },
    iconSpan("trash", "btn-icon"),
    "도감 초기화",
  );

  const overallPercent = overall.total > 0 ? Math.round((overall.seen / overall.total) * 100) : 0;

  root.appendChild(
    h(
      "div",
      { class: "page collection-page" },
      h(
        "header",
        { class: "page-head page-head--split" },
        h(
          "div",
          {},
          h("p", { class: "eyebrow" }, "말 조각 도감"),
          h("h1", { tabindex: "-1" }, "모은 말 조각을 펼쳐 봐요"),
          h("p", { class: "page-lead" }, "퀴즈 해설과 오늘의 방언에서 만난 표현이 한 칸씩 채워져요. 사전에서 미리 보는 것은 도감에 담기지 않아요."),
        ),
        h(
          "div",
          { class: "collection-summary", "aria-label": `전체 ${overall.total}칸 중 ${overall.seen}칸 모음` },
          h("span", { class: "collection-summary__label" }, "전체 진행"),
          h("strong", { class: "collection-summary__count" }, `${overall.seen} / ${overall.total}`),
          h("span", { class: "collection-summary__percent" }, `${overallPercent}%`),
        ),
      ),
      h(
        "div",
        { class: "sample-note-line" },
        store.builtinPack.isSample ? sampleBadge() : null,
        h(
          "p",
          {},
          store.builtinPack.isSample
            ? "내장 표현 60개는 지역 화자·국어 교사 검수 전 예시 데이터예요."
            : "검수된 팩의 표현을 모으고 있어요.",
        ),
      ),
      h(
        "div",
        { class: "collection-toolbar" },
        tabsWrap,
        resetButton,
      ),
      gridWrap,
      h(
        "p",
        { class: "collection-footnote" },
        iconSpan("info", "collection-footnote__icon"),
        "도감 초기화는 이 기기에만 적용돼요. 오늘의 방언을 다시 보면 오늘의 말 조각은 다시 담겨요.",
      ),
    ),
  );

  renderTabs();
  renderGrid();
}
