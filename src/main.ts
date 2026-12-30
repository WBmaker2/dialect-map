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
import { renderCompare } from "./ui/compare";
import { renderReview } from "./ui/review";
import { renderMatch } from "./ui/match";
import { renderPresent } from "./ui/present";
import { renderTeacher } from "./ui/teacher";
import { showUpdateToast } from "./ui/overlay";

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
    case "compare":
      renderCompare(root, store);
      break;
    case "review":
      renderReview(root, store);
      break;
    case "match":
      renderMatch(root, store);
      break;
    case "present":
      renderPresent(root, store);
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
  let updateRequested = false;
  let reloading = false;

  // 새 서비스 워커가 skipWaiting으로 활성화되면 페이지를 한 번만 새로고침한다.
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (!updateRequested || reloading) return;
    reloading = true;
    window.location.reload();
  });
  const offerUpdate = (registration: ServiceWorkerRegistration): void => {
    const waiting = registration.waiting;
    // 첫 설치에는 controller가 없다. 이미 제어 중인 페이지에서 새 버전이 기다릴 때만 안내한다.
    if (!waiting || !navigator.serviceWorker.controller) return;
    showUpdateToast(() => {
      updateRequested = true;
      waiting.postMessage({ type: "SKIP_WAITING" });
      // 메시지를 받지 못한 채 이미 활성화된 경우를 대비해 잠시 뒤 한 번 더 확인한다.
      window.setTimeout(() => {
        if (navigator.serviceWorker.controller && !reloading) {
          const hadWaiting = Boolean(registration.waiting);
          if (!hadWaiting) {
            // waiting이 사라졌다는 것은 활성화가 끝났다는 뜻이다. controllerchange가 이미 왔으면 reloading이 true다.
            // 아직이면 새 컨트롤러가 페이지를 제어하고 있는지 확인해 새로고침한다.
            const current = navigator.serviceWorker.controller;
            if (current) {
              reloading = true;
              window.location.reload();
            }
          }
        }
      }, 1500);
    });
  };

  window.addEventListener("load", () => {
    const swUrl = new URL("sw.js", document.baseURI).href;
    void navigator.serviceWorker
      .register(swUrl)
      .then((registration) => {
        const watchInstalling = (worker: ServiceWorker | null): void => {
          if (!worker) return;
          if (worker.state === "installed") {
            offerUpdate(registration);
            return;
          }
          worker.addEventListener("statechange", () => {
            if (worker.state === "installed") offerUpdate(registration);
          });
        };

        // register()가 이미 새 워커를 찾아 설치를 시작한 뒤일 수 있으므로
        // 기다리는 워커와 설치 중인 워커를 둘 다 바로 확인한다.
        offerUpdate(registration);
        watchInstalling(registration.installing);
        registration.addEventListener("updatefound", () => {
          watchInstalling(registration.installing);
        });

        // 페이지를 열 때와 탭으로 돌아올 때마다 새 버전이 있는지 조용히 확인한다.
        // 새 버전이 있으면 updatefound → installed → ‘새 버전이 준비됐어요’ 안내가 뜬다.
        void registration.update().catch(() => {});
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") {
            void registration.update().catch(() => {});
          }
        });
      })
      .catch(() => {
        // 서비스 워커를 지원하지 않거나 등록이 막혀도 앱의 텍스트 기능은 그대로 동작한다.
      });
  });
}
