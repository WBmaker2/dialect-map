import "./styles/main.css";
import "./styles/print.css";

import { AppStore } from "./app/store";
import { HashRouter, parseRoute, type Route } from "./app/router";
import { h } from "./ui/dom";
import { closeAllOverlays } from "./ui/overlay";
import { runPageCleanups } from "./ui/lifecycle";
import { buildShell } from "./ui/shell";
import { renderHome } from "./ui/home";
import { renderQuiz } from "./ui/quiz";
import { renderDictionary } from "./ui/dictionary";
import { renderCollection } from "./ui/collection";
import { renderTeacher } from "./ui/teacher";

const appRoot = document.getElementById("app");
if (!appRoot) throw new Error("앱을 표시할 #app 요소가 없습니다.");

const store = new AppStore();
let currentRoute: Route = parseRoute("#/home");
let rendering = false;

function renderRoute(route: Route, root: HTMLElement): void {
  switch (route.name) {
    case "home":
      renderHome(root, store);
      break;
    case "quiz":
      renderQuiz(root, store);
      break;
    case "dictionary":
      renderDictionary(root, store);
      break;
    case "collection":
      renderCollection(root, store);
      break;
    case "teacher":
      renderTeacher(root, store);
      break;
  }
}

function focusRouteHeadingIfNeeded(): void {
  const active = document.activeElement;
  if (active && active !== document.body && document.documentElement.contains(active)) return;
  const heading = appRoot?.querySelector<HTMLElement>("main h1[tabindex='-1']");
  heading?.focus({ preventScroll: true });
}

function renderCurrent(routeChanged: boolean): void {
  if (rendering) return;
  rendering = true;
  try {
    runPageCleanups();
    const printRoot = document.getElementById("print-root");
    if (printRoot) printRoot.replaceChildren();
    const mainEl = h("main", { id: "main-content", class: "site-main", tabindex: "-1" });
    appRoot?.replaceChildren(buildShell(currentRoute, store, mainEl));
    renderRoute(currentRoute, mainEl);
    if (routeChanged) {
      window.scrollTo(0, 0);
      requestAnimationFrame(() => focusRouteHeadingIfNeeded());
    }
  } finally {
    rendering = false;
  }
}

const router = new HashRouter((route) => {
  currentRoute = route;
  store.setRoute(route);
  if (route.name !== "quiz" && store.quizResult) store.clearQuizResultSilently();
  closeAllOverlays();
  renderCurrent(true);
});

store.subscribe(() => {
  renderCurrent(false);
});

router.start();

if ("serviceWorker" in navigator && import.meta.env.PROD) {
  window.addEventListener("load", () => {
    const swUrl = new URL("sw.js", document.baseURI).href;
    navigator.serviceWorker.register(swUrl).catch(() => {
      // 서비스 워커를 지원하지 않거나 등록이 막혀도 앱의 텍스트 기능은 그대로 동작한다.
    });
  });
}
