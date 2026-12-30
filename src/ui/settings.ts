import type { AppStore } from "../app/store";
import type { Settings } from "../domain/types";
import { MAP_NOTICE } from "../domain/regions";
import { SK_MAP } from "../data/sk-map";
import { h, icon, iconSpan } from "./dom";
import { dialogHeader, nextDialogId, openConfirmDialog, showDialog, showToast } from "./overlay";
import { sourceItems } from "./entry-card";

function radioOption(
  name: string,
  value: string,
  checked: boolean,
  label: string,
  onChange: () => void,
): HTMLElement {
  return h(
    "label",
    { class: "seg-option" },
    h("input", {
      type: "radio",
      name,
      value,
      checked,
      onChange: (event: Event) => {
        if ((event.currentTarget as HTMLInputElement).checked) onChange();
      },
    }),
    h("span", {}, label),
  );
}

function toggleRow(
  id: string,
  title: string,
  description: string,
  checked: boolean,
  onChange: (checked: boolean) => void,
): HTMLElement {
  return h(
    "label",
    { class: "setting-toggle", for: id },
    h("span", { class: "setting-toggle__text" }, h("strong", {}, title), h("small", {}, description)),
    h("input", {
      id,
      type: "checkbox",
      class: "toggle-input",
      checked,
      onChange: (event: Event) => onChange((event.currentTarget as HTMLInputElement).checked),
    }),
  );
}

export function openSettingsDialog(store: AppStore): void {
  const titleId = nextDialogId("settings-title");
  let closeDialog: () => void = () => {};

  showDialog({
    className: "dialog--settings",
    labelledBy: titleId,
    build: (close) => {
      closeDialog = close;
      const current = store.settings;
      const update = (patch: Partial<Settings>): void => store.updateSettings(patch);

      const fontGroup = h(
        "div",
        { class: "seg-group", role: "radiogroup", "aria-label": "글자 크기" },
        radioOption("setting-font-size", "md", current.fontSize === "md", "기본", () => update({ fontSize: "md" })),
        radioOption("setting-font-size", "lg", current.fontSize === "lg", "크게", () => update({ fontSize: "lg" })),
      );

      const themeGroup = h(
        "div",
        { class: "seg-group", role: "radiogroup", "aria-label": "테마" },
        radioOption("setting-theme", "light", current.theme === "light", "밝게", () => update({ theme: "light" })),
        radioOption("setting-theme", "dark", current.theme === "dark", "어둡게", () => update({ theme: "dark" })),
      );

      const resetButton = h(
        "button",
        {
          type: "button",
          class: "btn btn-ghost btn-danger-text",
          onClick: () => {
            void openConfirmDialog({
              title: "이 기기의 데이터를 모두 지울까요?",
              message: "말 조각 도감, 설정, 교사 추가 팩, 진행 중인 퀴즈가 모두 사라져요. 되돌릴 수 없어요.",
              confirmLabel: "모두 지우기",
              cancelLabel: "그대로 두기",
              tone: "danger",
            }).then((ok) => {
              if (!ok) return;
              closeDialog();
              store.resetAllData();
              showToast("이 기기의 데이터를 모두 지웠어요.");
            });
          },
        },
        iconSpan("trash", "btn-icon"),
        "데이터 초기화",
      );

      return [
        dialogHeader("설정", () => closeDialog(), {
          eyebrow: "이 기기에서만 적용돼요",
          titleId,
          closeLabel: "설정 닫기",
        }),
        h(
          "div",
          { class: "dialog__body settings-dialog__body" },
          h(
            "section",
            { class: "setting-section", "aria-labelledby": "setting-display-title" },
            h("h3", { id: "setting-display-title", class: "setting-heading" }, "화면"),
            h(
              "div",
              { class: "setting-row" },
              h(
                "div",
                { class: "setting-row__label" },
                h("strong", {}, "글자 크기"),
                h("small", {}, "기본은 16px, 크게는 더 큰 글자로 보여 줘요."),
              ),
              fontGroup,
            ),
            h(
              "div",
              { class: "setting-row" },
              h(
                "div",
                { class: "setting-row__label" },
                h("strong", {}, "테마"),
                h("small", {}, "밝은 바탕과 어두운 바탕 중에서 골라요."),
              ),
              themeGroup,
            ),
            toggleRow(
              "setting-motion",
              "모션 줄이기",
              "카드 등장과 지도 강조 움직임을 바로 표시로 바꿔요.",
              current.reducedMotion,
              (checked) => update({ reducedMotion: checked }),
            ),
            toggleRow(
              "setting-review",
              "검수 정보 표시",
              "끄면 카드에서 검수자·검수일을 접어요. 출처는 항상 표시돼요.",
              current.showReviewInfo,
              (checked) => update({ showReviewInfo: checked }),
            ),
          ),
          h(
            "section",
            { class: "setting-section", "aria-labelledby": "setting-audio-title" },
            h("h3", { id: "setting-audio-title", class: "setting-heading" }, "소리"),
            h(
              "div",
              { class: "setting-static" },
              h("strong", {}, "오디오 자동 재생"),
              h("span", { class: "status-pill" }, "사용 안 함"),
              h("p", {}, "소리는 카드나 해설에서 ‘듣기’ 버튼을 누를 때만 재생돼요. 음원이 없어도 모든 활동을 할 수 있어요."),
            ),
          ),
          h(
            "section",
            { class: "setting-section", "aria-labelledby": "setting-data-title" },
            h("h3", { id: "setting-data-title", class: "setting-heading" }, "데이터와 안내"),
            h("p", { class: "setting-help" }, "계정·이름·위치·음성 입력을 받지 않아요. 도감, 설정, 교사 추가 팩, 진행 중인 퀴즈만 이 브라우저에 저장돼요."),
            h(
              "div",
              { class: "setting-actions" },
              h(
                "button",
                {
                  type: "button",
                  class: "btn btn-secondary",
                  onClick: () => {
                    closeDialog();
                    openAboutDialog(store);
                  },
                },
                iconSpan("info", "btn-icon"),
                "출처·라이선스·검수 안내",
              ),
              resetButton,
            ),
          ),
        ),
      ];
    },
  });
}

export function openAboutDialog(store: AppStore): void {
  const titleId = nextDialogId("about-title");
  const packs = [store.builtinPack, ...store.customPacks];
  const seenSources = new Set<string>();
  const allSources = packs.flatMap((pack) =>
    pack.sources.filter((source) => {
      const key = `${source.id}|${source.title}|${source.publisher}`;
      if (seenSources.has(key)) return false;
      seenSources.add(key);
      return true;
    }),
  );

  showDialog({
    className: "dialog--about",
    labelledBy: titleId,
    build: (close) => [
      dialogHeader("출처·라이선스·검수 안내", close, {
        eyebrow: "방언 지도",
        titleId,
        closeLabel: "안내 닫기",
      }),
      h(
        "div",
        { class: "dialog__body about-dialog__body" },
        h(
          "section",
          { class: "about-section" },
          h("h3", {}, "이 앱에 대하여"),
          h("p", {}, "지역 말을 지도에서 찾고, 뜻과 예문을 맞히며, 말 조각 도감으로 모으는 정적 웹 앱이에요. 계정·서버·AI 없이 이 기기에서 동작하고, 한 번 방문하면 오프라인에서도 텍스트 활동을 할 수 있어요."),
        ),
        h(
          "section",
          { class: "about-section" },
          h("h3", {}, "콘텐츠 팩과 검수"),
          h(
            "p",
            {},
            `지금 내장 팩은 ‘${store.builtinPack.title}’이며 표현 ${store.builtinPack.entries.length}개를 담고 있어요.`,
          ),
          store.builtinPack.isSample
            ? h(
                "p",
                { class: "sample-inline-note" },
                "이 팩은 예시 데이터예요. 형식과 존중 표현을 편집 검토했지만 지역 화자와 국어 교사의 사람 검수를 마치지 않았어요. 실제 수업·배포 전에는 docs/DATA_GUIDE.md 절차에 따라 검수한 팩으로 바꿔야 해요.",
              )
            : null,
          h("p", {}, "모든 카드에는 출처와 검토·검수 정보가 함께 표시돼요. 교사가 더한 팩은 ‘교사 추가 팩’ 배지로 구분해요."),
        ),
        h(
          "section",
          { class: "about-section" },
          h("h3", {}, "출처 자료"),
          h("p", {}, "자료 링크는 사용자가 누를 때만 새 창에서 열려요. 앱을 여는 동안 외부로 요청을 보내지 않아요."),
          sourceItems(allSources),
        ),
        h(
          "section",
          { class: "about-section" },
          h("h3", {}, "음원과 라이선스"),
          h("p", {}, "내장 예시 팩에는 녹음 음원이 없어요. 음원이 없는 표현은 텍스트와 예문으로만 학습하고, TTS로 지역 억양을 흉내 내지 않아요."),
          h("p", {}, "교사 팩에 음원을 넣을 때는 화자 동의와 라이선스(CC0 1.0, CC BY 4.0, 서면 동의)를 표시해야 하며, 3초 이하·30KB 이하의 파일만 넣을 수 있어요."),
        ),
        h(
          "section",
          { class: "about-section" },
          h("h3", {}, "개인정보와 저장"),
          h("p", {}, "계정, 이름, 위치, 음성 입력을 받지 않아요. 말 조각 도감, 설정, 교사 추가 팩, 진행 중인 퀴즈만 이 브라우저 저장소에 남고, 퀴즈에서 맞힌 개수는 저장하지 않아요."),
        ),
        h(
          "section",
          { class: "about-section" },
          h("h3", {}, "지도와 지도 데이터"),
          h("p", {}, MAP_NOTICE),
          h(
            "p",
            {},
            `지도 모양은 Natural Earth의 1:10m Admin 1 – States, Provinces(퍼블릭 도메인, ${SK_MAP.source.retrievedAt} 확인)를 바탕으로 대한민국 17개 행정구역을 6개 권역으로 묶어 단순화했어요. 멀리 떨어지거나 작은 일부 섬은 생략했어요.`,
          ),
          h(
            "p",
            {},
            h(
              "a",
              {
                class: "source-link",
                href: SK_MAP.source.url,
                target: "_blank",
                rel: "noopener noreferrer",
                "aria-label": "Natural Earth 지도 데이터 자료 보기(새 창)",
              },
              "Natural Earth 지도 데이터",
              icon("external", "icon-xs"),
            ),
          ),
        ),
        h(
          "section",
          { class: "about-section" },
          h("h3", {}, "라이선스"),
          h("p", {}, "앱 코드와 예시 콘텐츠는 이 프로젝트의 파일이에요. 출처 링크로 연결되는 외부 자료는 각 기관의 이용 조건을 따라요."),
        ),
      ),
    ],
  });
}
