import type { AppStore } from "../app/store";
import type { Route, RouteName } from "../app/router";
import { h, icon, iconSpan } from "./dom";
import { openGuideDialog } from "./guide";
import { openAboutDialog, openSettingsDialog } from "./settings";
import { openUpdatesDialog } from "./updates";

type NavItem = {
  route: RouteName;
  fullLabel: string;
  shortLabel: string;
  icon: "home" | "grid" | "book" | "printer";
  href: string;
};

const NAV_ITEMS: NavItem[] = [
  { route: "home", fullLabel: "홈", shortLabel: "홈", icon: "home", href: "#/home" },
  { route: "collection", fullLabel: "말 조각 도감", shortLabel: "도감", icon: "grid", href: "#/collection" },
  { route: "dictionary", fullLabel: "말 사전", shortLabel: "사전", icon: "book", href: "#/dictionary" },
  { route: "teacher", fullLabel: "수업 도구", shortLabel: "교실", icon: "printer", href: "#/teacher?tab=print" },
];

function brandMark(): HTMLElement {
  return h(
    "span",
    { class: "brand-mark", "aria-hidden": "true" },
    icon("map"),
  );
}

export function buildShell(route: Route, store: AppStore, mainEl: HTMLElement): DocumentFragment {
  const fragment = document.createDocumentFragment();

  const skipLink = h(
    "a",
    {
      class: "skip-link",
      href: "#main-content",
      onClick: (event: Event) => {
        event.preventDefault();
        mainEl.focus();
        mainEl.scrollIntoView({ block: "start" });
      },
    },
    "본문으로 건너뛰기",
  );

  const header = h(
    "header",
    { class: "site-header" },
    h(
      "div",
      { class: "site-header__inner" },
      h(
        "a",
        { class: "brand", href: "#/home", "aria-label": "방언 지도 홈으로 이동" },
        brandMark(),
        h(
          "span",
          { class: "brand__text" },
          h("strong", {}, "방언 지도"),
          h("span", {}, "말의 고향 찾기"),
        ),
      ),
      h(
        "nav",
        { class: "tabbar", "aria-label": "주요 메뉴" },
        ...NAV_ITEMS.map((item) => {
          const active = route.name === item.route;
          return h(
            "a",
            {
              class: `tabbar__item${active ? " is-active" : ""}`.trim(),
              href: item.href,
              "aria-current": active ? "page" : null,
            },
            iconSpan(item.icon, "tabbar__icon"),
            h("span", { class: "tabbar__label tabbar__label--full" }, item.fullLabel),
            h("span", { class: "tabbar__label tabbar__label--short" }, item.shortLabel),
          );
        }),
      ),
      h(
        "div",
        { class: "header-actions" },
        h(
          "button",
          {
            type: "button",
            class: "header-action",
            "aria-label": "수업 가이드 열기",
            onClick: () => openGuideDialog(),
          },
          iconSpan("help", "header-action__icon"),
          h("span", { class: "header-action__label" }, "수업 가이드"),
        ),
        h(
          "button",
          {
            type: "button",
            class: "header-action",
            "aria-label": "설정 열기",
            onClick: () => openSettingsDialog(store),
          },
          iconSpan("settings", "header-action__icon"),
          h("span", { class: "header-action__label" }, "설정"),
        ),
      ),
    ),
  );

  const footer = h(
    "footer",
    { class: "site-footer" },
    h(
      "div",
      { class: "site-footer__inner" },
      h(
        "div",
        { class: "footer-brand" },
        brandMark(),
        h("div", {}, h("strong", {}, "방언 지도"), h("p", {}, "지역 말은 지역의 생활과 문화가 담긴 말이에요.")),
      ),
      h(
        "div",
        { class: "footer-links" },
        h("button", { type: "button", class: "link-btn", onClick: () => openAboutDialog(store) }, "출처·라이선스·검수 안내"),
        h("button", { type: "button", class: "link-btn", onClick: () => openGuideDialog() }, "수업 가이드"),
        h("button", { type: "button", class: "link-btn", onClick: () => openUpdatesDialog() }, "업데이트 내역"),
        h("a", { class: "link-btn", href: "#/teacher?tab=pack" }, "지역 말 팩"),
      ),
      h(
        "p",
        { class: "footer-meta" },
        store.builtinPack.isSample
          ? "내장 표현은 예시 데이터예요 · 계정 없음 · 이 기기에만 저장 · 외부 요청 없음"
          : "계정 없음 · 이 기기에만 저장 · 외부 요청 없음",
      ),
    ),
  );

  fragment.append(skipLink, header, mainEl, footer);
  return fragment;
}
