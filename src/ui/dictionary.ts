import type { AppStore } from "../app/store";
import type { Category, RegionId } from "../domain/types";
import { CATEGORY_IDS, REGION_IDS } from "../domain/types";
import { REGION_LIST, regionName } from "../domain/regions";
import { CATEGORY_LABELS } from "../domain/entries";
import { h, icon, iconSpan } from "./dom";
import { categoryChip, customBadge, openEntryDialog, regionBadges, sampleBadge } from "./entry-card";

const DICTIONARY_NOTE =
  "사전에서 미리 보는 것은 말 조각 도감에 담기지 않아요. 퀴즈 해설이나 오늘의 방언에서 만나면 도감에 담겨요.";

export function renderDictionary(root: HTMLElement, store: AppStore): void {
  let query = "";
  let regionFilter: RegionId | "all" = "all";
  let categoryFilter: Category | "all" = "all";

  const searchInput = h("input", {
    id: "dict-search",
    type: "search",
    class: "input",
    placeholder: "예: 정구지, 부추, 인사",
    autocomplete: "off",
    spellcheck: "false",
  });

  const regionSelect = h(
    "select",
    { id: "dict-region", class: "select" },
    h("option", { value: "all" }, "전체 권역"),
    ...REGION_LIST.map((region) => h("option", { value: region.id }, region.name)),
  );

  const categorySelect = h(
    "select",
    { id: "dict-category", class: "select" },
    h("option", { value: "all" }, "전체 분류"),
    ...CATEGORY_IDS.map((category) => h("option", { value: category }, CATEGORY_LABELS[category])),
  );

  const resetButton = h(
    "button",
    { type: "button", class: "btn btn-ghost btn-sm filter-reset" },
    "조건 지우기",
  );

  const countEl = h("p", { class: "result-count", role: "status", "aria-live": "polite" });
  const listEl = h("ul", { class: "entry-list" });

  const renderList = (): void => {
    const needle = query.trim().toLowerCase();
    const filtered = store.allEntries.filter(({ entry }) => {
      if (regionFilter !== "all" && !entry.acceptedRegions.includes(regionFilter)) return false;
      if (categoryFilter !== "all" && entry.category !== categoryFilter) return false;
      if (!needle) return true;
      const haystack = [
        entry.word,
        entry.standard,
        entry.cultureNote,
        entry.exampleDialect,
        entry.exampleStandard,
        CATEGORY_LABELS[entry.category],
        ...entry.acceptedRegions.map((id) => regionName(id)),
      ]
        .join(" ")
        .toLowerCase();
      return haystack.includes(needle);
    });

    countEl.textContent = `표현 ${filtered.length}개`;
    listEl.replaceChildren();

    if (filtered.length === 0) {
      listEl.appendChild(
        h(
          "li",
          { class: "empty-state" },
          h("span", { class: "empty-state__icon", "aria-hidden": "true" }, icon("search")),
          h("strong", {}, "조건에 맞는 표현이 없어요."),
          h("span", {}, "검색어를 줄이거나 다른 권역·분류를 골라 보세요."),
        ),
      );
      return;
    }

    for (const resolved of filtered) {
      const { entry, isCustom } = resolved;
      listEl.appendChild(
        h(
          "li",
          { class: "entry-list__item" },
          h(
            "button",
            {
              type: "button",
              class: "entry-row",
              "aria-label": `${entry.word}, ${entry.standard}. 카드 열기`,
              onClick: () => openEntryDialog(store, entry.id, { note: DICTIONARY_NOTE }),
            },
            h(
              "span",
              { class: "entry-row__main" },
              h(
                "span",
                { class: "entry-row__regions" },
                regionBadges(entry.acceptedRegions, "region-chips--small"),
              ),
              h(
                "span",
                { class: "entry-row__words" },
                h("strong", { class: "entry-row__word" }, entry.word),
                h("span", { class: "entry-row__standard" }, entry.standard),
              ),
            ),
            h(
              "span",
              { class: "entry-row__side" },
              categoryChip(entry.category),
              isCustom ? customBadge() : null,
              h("span", { class: "entry-row__arrow", "aria-hidden": "true" }, icon("arrowRight", "icon-sm")),
            ),
          ),
        ),
      );
    }
  };

  searchInput.addEventListener("input", () => {
    query = searchInput.value;
    renderList();
  });
  regionSelect.addEventListener("change", () => {
    regionFilter = (REGION_IDS as readonly string[]).includes(regionSelect.value)
      ? (regionSelect.value as RegionId)
      : "all";
    renderList();
  });
  categorySelect.addEventListener("change", () => {
    categoryFilter = (CATEGORY_IDS as readonly string[]).includes(categorySelect.value)
      ? (categorySelect.value as Category)
      : "all";
    renderList();
  });
  resetButton.addEventListener("click", () => {
    query = "";
    regionFilter = "all";
    categoryFilter = "all";
    searchInput.value = "";
    regionSelect.value = "all";
    categorySelect.value = "all";
    renderList();
    searchInput.focus();
  });

  const builtinSample = store.builtinPack.isSample;

  root.appendChild(
    h(
      "div",
      { class: "page dictionary-page" },
      h(
        "header",
        { class: "page-head" },
        h("p", { class: "eyebrow" }, "말 사전"),
        h("h1", { tabindex: "-1" }, "지역 말을 찾아보세요"),
        h("p", { class: "page-lead" }, "표현, 표준어 뜻, 문화 메모, 권역, 분류로 찾을 수 있어요. 카드를 열면 예문과 출처, 검토 정보를 함께 볼 수 있어요."),
      ),
      h(
        "div",
        { class: "sample-note-line" },
        builtinSample ? sampleBadge() : null,
        h(
          "p",
          {},
          builtinSample
            ? "내장 표현 60개는 지역 화자·국어 교사 검수 전 예시 데이터예요."
            : "검수된 팩의 표현을 보여 주고 있어요.",
        ),
      ),
      h(
        "div",
        { class: "filters card", role: "search", "aria-label": "말 사전 검색과 필터" },
        h(
          "div",
          { class: "filter-field filter-field--search" },
          h("label", { class: "field-label", for: "dict-search" }, "검색"),
          h(
            "div",
            { class: "search-field" },
            iconSpan("search", "search-field__icon"),
            searchInput,
          ),
        ),
        h(
          "div",
          { class: "filter-field" },
          h("label", { class: "field-label", for: "dict-region" }, "권역"),
          regionSelect,
        ),
        h(
          "div",
          { class: "filter-field" },
          h("label", { class: "field-label", for: "dict-category" }, "분류"),
          categorySelect,
        ),
        resetButton,
      ),
      h(
        "div",
        { class: "list-head" },
        countEl,
        h("p", { class: "list-note" }, DICTIONARY_NOTE),
      ),
      listEl,
    ),
  );

  renderList();
}
