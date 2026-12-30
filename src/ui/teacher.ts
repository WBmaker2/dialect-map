import type { AppStore } from "../app/store";
import type { RegionId } from "../domain/types";
import { REGION_IDS } from "../domain/types";
import { REGION_LIST, regionLabelList } from "../domain/regions";
import { primaryRegion } from "../domain/entries";
import {
  MAX_CUSTOM_PACKS,
  MAX_PACK_FILE_BYTES,
  exportCustomPack,
  makePackFilename,
  parseCustomPackText,
} from "../domain/custom-pack";
import { assetUrl } from "../audio/player";
import { clear, h, icon, iconSpan } from "./dom";
import { packBadges } from "./entry-card";
import { buildGuideContent } from "./guide";
import { openConfirmDialog, showToast } from "./overlay";
import {
  DEFAULT_PRINT_OPTIONS,
  buildPrintSheets,
  countPrintPages,
  fillPrintRoot,
  type PrintOptions,
} from "./print";

type TeacherTab = "print" | "pack" | "guide";

const TAB_ITEMS: { id: TeacherTab; label: string; icon: "printer" | "upload" | "help" }[] = [
  { id: "print", label: "말 카드 인쇄", icon: "printer" },
  { id: "pack", label: "지역 말 팩", icon: "upload" },
  { id: "guide", label: "수업 가이드", icon: "help" },
];

export function renderTeacher(root: HTMLElement, store: AppStore): void {
  const tabParam = store.route.params.get("tab");
  const tab: TeacherTab = tabParam === "pack" || tabParam === "guide" ? tabParam : "print";

  const tabs = h(
    "nav",
    { class: "seg-nav", "aria-label": "수업 도구 종류" },
    ...TAB_ITEMS.map((item) =>
      h(
        "a",
        {
          class: `seg-link${tab === item.id ? " is-active" : ""}`,
          href: `#/teacher?tab=${item.id}`,
          "aria-current": tab === item.id ? "page" : null,
        },
        iconSpan(item.icon, "seg-link__icon"),
        item.label,
      ),
    ),
  );

  const panel = tab === "print" ? buildPrintPanel(store) : tab === "pack" ? buildPackPanel(store) : buildGuidePanel();

  root.appendChild(
    h(
      "div",
      { class: "page teacher-page" },
      h(
        "header",
        { class: "page-head" },
        h("p", { class: "eyebrow" }, "교사용"),
        h("h1", { tabindex: "-1" }, "수업 도구"),
        h("p", { class: "page-lead" }, "수업 흐름을 준비하고, 모둠 활동용 말 카드를 인쇄하고, 우리 지역 말 팩을 더할 수 있어요."),
      ),
      tabs,
      panel,
    ),
  );
}

function buildPrintPanel(store: AppStore): HTMLElement {
  let regionFilter: RegionId | "all" = "all";
  const options: PrintOptions = { ...DEFAULT_PRINT_OPTIONS };

  const regionSelect = h(
    "select",
    { id: "print-region", class: "select" },
    h("option", { value: "all" }, "전체 권역"),
    ...REGION_LIST.map((region) => h("option", { value: region.id }, region.name)),
  );
  const answersCheck = h("input", { type: "checkbox", id: "print-answers", checked: options.includeAnswers });
  const blankCheck = h("input", { type: "checkbox", id: "print-blank", checked: options.blankExample });

  const summary = h("p", { class: "print-summary", role: "status", "aria-live": "polite" });
  const preview = h("div", { class: "print-preview" });
  const previewWrap = h("div", { class: "print-preview-wrap" }, preview);
  const printRoot = document.getElementById("print-root");

  const printButton = h(
    "button",
    {
      type: "button",
      class: "btn btn-primary btn-lg",
      onClick: () => window.print(),
    },
    iconSpan("printer", "btn-icon"),
    "인쇄하기",
  );

  const getEntries = () =>
    store.allEntries.filter((resolved) => {
      if (regionFilter === "all") return true;
      return primaryRegion(resolved.entry) === regionFilter;
    });

  const update = (): void => {
    const entries = getEntries();
    const pages = countPrintPages(entries.length);
    summary.textContent = entries.length > 0
      ? `말 카드 ${entries.length}장 · A4 ${pages}쪽 · 한 쪽에 4장`
      : "이 권역에는 인쇄할 표현이 없어요.";
    preview.replaceChildren(...buildPrintSheets(entries, options));
    if (printRoot) fillPrintRoot(printRoot, entries, options);
    printButton.disabled = entries.length === 0;
  };

  regionSelect.addEventListener("change", () => {
    regionFilter = (REGION_IDS as readonly string[]).includes(regionSelect.value)
      ? (regionSelect.value as RegionId)
      : "all";
    update();
  });
  answersCheck.addEventListener("change", () => {
    options.includeAnswers = answersCheck.checked;
    update();
  });
  blankCheck.addEventListener("change", () => {
    options.blankExample = blankCheck.checked;
    update();
  });

  update();

  const panel = h(
    "section",
    { class: "teacher-panel print-panel", "aria-labelledby": "print-panel-title" },
    h(
      "div",
      { class: "panel-head" },
      h("h2", { id: "print-panel-title" }, "말 카드 인쇄"),
      h("p", {}, "A4 한 장에 카드 4장을 2×2로 배치해요. 흑백에서도 표현·뜻·권역·출처가 읽히도록 정답 표시를 색이 아닌 ‘정답’ 글자로 넣었어요."),
    ),
    h(
      "div",
      { class: "teacher-controls print-controls no-print card" },
      h(
        "div",
        { class: "control-field" },
        h("label", { class: "field-label", for: "print-region" }, "인쇄할 범위"),
        regionSelect,
      ),
      h(
        "div",
        { class: "control-checks" },
        h(
          "label",
          { class: "check-row", for: "print-answers" },
          answersCheck,
          h("span", {}, h("strong", {}, "정답과 해설 포함"), h("small", {}, "뜻·예문·문화 메모·출처를 함께 인쇄해요.")),
        ),
        h(
          "label",
          { class: "check-row", for: "print-blank" },
          blankCheck,
          h("span", {}, h("strong", {}, "예문을 빈칸으로 인쇄"), h("small", {}, "표준어 예문에서 뜻 부분을 빈칸으로 바꿔요.")),
        ),
      ),
      printButton,
    ),
    h(
      "div",
      { class: "print-preview-head no-print" },
      h("h3", {}, "미리보기"),
      summary,
    ),
    previewWrap,
    store.builtinPack.isSample
      ? h(
          "p",
          { class: "sample-footnote no-print" },
          iconSpan("info", "sample-footnote__icon"),
          "내장 표현은 예시 데이터예요. 카드에도 ‘예시 데이터’ 안내가 함께 인쇄돼요.",
        )
      : null,
  );

  return panel;
}

function buildGuidePanel(): HTMLElement {
  return h(
    "section",
    { class: "teacher-panel guide-panel", "aria-labelledby": "guide-panel-title" },
    h(
      "div",
      { class: "panel-head" },
      h("h2", { id: "guide-panel-title" }, "수업 가이드"),
      h("p", {}, "오늘의 방언으로 시작해 지도 퀴즈, 모둠 말 카드, 토론으로 이어지는 40분 수업 흐름이에요."),
    ),
    buildGuideContent(),
  );
}

function buildPackPanel(store: AppStore): HTMLElement {
  const errorBox = h("div", { class: "error-panel", role: "alert", tabindex: "-1", hidden: true });
  const showErrors = (errors: string[]): void => {
    clear(errorBox);
    errorBox.hidden = false;
    errorBox.append(
      h("strong", {}, "팩을 가져오지 못했어요."),
      h("p", {}, "한 항목이라도 문제가 있으면 팩 전체를 가져오지 않아요. 아래 내용을 고친 뒤 다시 불러와 주세요."),
      h("ul", {}, ...errors.map((error) => h("li", {}, error))),
    );
    errorBox.focus();
  };

  const fileInput = h("input", {
    id: "pack-file",
    type: "file",
    accept: ".json,application/json",
    class: "sr-only",
    tabindex: "-1",
    "aria-hidden": "true",
  });

  fileInput.addEventListener("change", () => {
    void (async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      try {
        if (file.size > MAX_PACK_FILE_BYTES) {
          showErrors([`JSON 파일이 너무 커요. ${Math.round(MAX_PACK_FILE_BYTES / 1024)}KB 이하의 교사 팩 파일을 올려 주세요.`]);
          return;
        }
        const text = await file.text();
        const existingEntryIds = store.getEntries().map((entry) => entry.id);
        const existingPackIds = [store.builtinPack.packId, ...store.customPacks.map((pack) => pack.packId)];
        const parsed = parseCustomPackText(
          text,
          store.customPacks,
          existingEntryIds,
          store.localDate(),
          existingPackIds,
        );
        if (!parsed.ok) {
          showErrors(parsed.errors);
          return;
        }
        const result = store.importCustomPack(parsed.pack);
        if (!result.ok) {
          showErrors(result.errors);
          return;
        }
        showToast(`‘${result.pack.title}’ 팩을 더했어요. 말 사전과 퀴즈에 바로 반영돼요.`);
      } catch {
        showErrors(["파일을 읽지 못했어요. 파일이 손상되지 않았는지 확인해 주세요."]);
      } finally {
        fileInput.value = "";
      }
    })();
  });

  const exampleHref = assetUrl("examples/custom-pack-example.json");

  const packsList = h("div", { class: "pack-list" });
  if (store.customPacks.length === 0) {
    packsList.appendChild(
      h(
        "div",
        { class: "empty-card" },
        h("span", { class: "empty-card__icon", "aria-hidden": "true" }, icon("upload")),
        h("strong", {}, "아직 더한 교사 팩이 없어요."),
        h("p", {}, "예시 JSON을 내려받아 형식을 확인한 뒤, 우리 지역 말 팩을 첫 번째로 더해 보세요."),
      ),
    );
  } else {
    for (const pack of store.customPacks) {
      const entryList = h(
        "ul",
        { class: "pack-entries" },
        ...pack.entries.map((entry) =>
          h(
            "li",
            {},
            h("strong", {}, entry.word),
            h("span", {}, entry.standard),
            h("span", { class: "pack-entries__regions" }, regionLabelList(entry.acceptedRegions)),
          ),
        ),
      );

      const exportButton = h(
        "button",
        { type: "button", class: "btn btn-secondary btn-sm" },
        iconSpan("download", "btn-icon"),
        "JSON 내보내기",
      );
      exportButton.addEventListener("click", () => {
        const blob = new Blob([exportCustomPack(pack)], { type: "application/json" });
        const url = URL.createObjectURL(blob);
        const anchor = h("a", { href: url, download: makePackFilename(pack) });
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(url), 1000);
        showToast("팩 JSON을 내려받았어요.");
      });

      const deleteButton = h(
        "button",
        { type: "button", class: "btn btn-ghost btn-danger-text btn-sm" },
        iconSpan("trash", "btn-icon"),
        "팩 지우기",
      );
      deleteButton.addEventListener("click", () => {
        void openConfirmDialog({
          title: `‘${pack.title}’ 팩을 지울까요?`,
          message: "이 팩의 표현은 말 사전·퀴즈·도감에서 더 이상 보이지 않아요. 이미 모은 말 조각도 도감에서 빠져요.",
          confirmLabel: "팩 지우기",
          cancelLabel: "그대로 두기",
          tone: "danger",
        }).then((ok) => {
          if (!ok) return;
          store.deleteCustomPack(pack.packId);
          showToast("교사 팩을 지웠어요.");
        });
      });

      packsList.appendChild(
        h(
          "article",
          { class: "pack-card" },
          h(
            "div",
            { class: "pack-card__head" },
            h("h4", {}, pack.title),
            h("div", { class: "pack-card__badges" }, packBadges(pack, true)),
          ),
          h("p", { class: "pack-card__desc" }, pack.description),
          h(
            "p",
            { class: "pack-card__meta" },
            `표현 ${pack.entries.length}개 · ${pack.publishedAt} 공개 · `,
            h("code", {}, pack.packId),
          ),
          h("details", { class: "pack-card__entries" }, h("summary", {}, `표현 목록 보기 (${pack.entries.length}개)`), entryList),
          h("div", { class: "pack-card__actions" }, exportButton, deleteButton),
        ),
      );
    }
  }

  return h(
    "section",
    { class: "teacher-panel pack-panel", "aria-labelledby": "pack-panel-title" },
    h(
      "div",
      { class: "panel-head" },
      h("h2", { id: "pack-panel-title" }, "우리 지역 말 팩 더하기"),
      h("p", {}, "지역 화자와 국어 교사가 검수한 표현을 JSON 팩으로 불러와요. 한 팩에 30개까지, 이 기기에 최대 5팩까지 저장돼요. 가져온 표현에는 ‘교사 추가 팩’ 배지가 붙어요."),
    ),
    h(
      "div",
      { class: "pack-import card" },
      h(
        "div",
        { class: "pack-import__actions" },
        h(
          "button",
          {
            type: "button",
            class: "btn btn-primary",
            onClick: () => fileInput.click(),
          },
          iconSpan("upload", "btn-icon"),
          "JSON 파일 고르기",
        ),
        fileInput,
        h(
          "a",
          {
            class: "btn btn-secondary",
            href: exampleHref,
            download: "custom-pack-example.json",
          },
          iconSpan("download", "btn-icon"),
          "예시 JSON 내려받기",
        ),
      ),
      h(
        "p",
        { class: "inline-note" },
        iconSpan("info", "inline-note__icon"),
        "형식·출처·검수 정보·길이·존중 표현을 모두 확인한 뒤 저장해요. 문제가 하나라도 있으면 팩 전체를 가져오지 않아요.",
      ),
      errorBox,
      h(
        "details",
        { class: "pack-format" },
        h("summary", {}, "JSON에 꼭 있어야 하는 것"),
        h(
          "ul",
          {},
          h("li", {}, "팩 정보: format(\"dialect-pack\"), version(1), title, description, sources, entries"),
          h("li", {}, "출처: id, title, publisher, retrievedAt(YYYY-MM-DD), 공개 주소가 있으면 https URL"),
          h("li", {}, "표현: id, word, standard, exampleDialect, exampleStandard, acceptedRegions, category, cultureNote, hint(선택), sources, review, reviewStatus(\"reviewed\"), audio(선택)"),
          h("li", {}, "표준어 예문에는 표준어 뜻이 그대로 들어 있어야 예문 빈칸 문제를 만들 수 있어요."),
          h("li", {}, "음원을 넣을 때는 audio/dialect/ 아래 mp3 또는 ogg 파일, 3초 이하·30KB 이하, 화자 표기와 라이선스가 필요해요."),
        ),
      ),
    ),
    h(
      "div",
      { class: "pack-list-head" },
      h("h3", {}, "저장된 교사 팩"),
      h("span", { class: "count-pill" }, `${store.customPacks.length} / ${MAX_CUSTOM_PACKS}`),
    ),
    packsList,
    store.builtinPack.isSample
      ? h(
          "p",
          { class: "sample-footnote" },
          iconSpan("info", "sample-footnote__icon"),
          "내장 팩은 예시 데이터예요. 실제 수업에서는 검수 기록과 출처가 갖춰진 교사 팩을 함께 써 주세요.",
        )
      : null,
  );
}
