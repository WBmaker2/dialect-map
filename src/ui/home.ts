import type { AppStore } from "../app/store";
import { navigateTo } from "../app/router";
import { REGION_LIST } from "../domain/regions";
import { progressByRegion, totalProgress } from "../domain/collection";
import { CATEGORY_LABELS, primaryRegion } from "../domain/entries";
import { h, icon, iconSpan } from "./dom";
import { createDialectMap } from "./map";
import { mapDetailsButton } from "./map-dialog";
import { openEntryDialog, packBadges, regionBadge } from "./entry-card";
import { openGuideDialog } from "./guide";
import { openUpdatesDialog } from "./updates";
import { confirmReplaceActiveQuiz } from "./quiz-actions";

function formatTodayLabel(localDate: string): string {
  const [year, month, day] = localDate.split("-").map(Number);
  const date = new Date(year, (month ?? 1) - 1, day ?? 1);
  return new Intl.DateTimeFormat("ko-KR", { month: "long", day: "numeric", weekday: "short" }).format(date);
}

export function renderHome(root: HTMLElement, store: AppStore): void {
  const today = store.ensureTodayCollected();
  const { entry, pack, isCustom } = today;
  const region = primaryRegion(entry);
  const allEntries = store.getEntries();
  const overall = totalProgress(store.collection, allEntries);
  const regionProgress = progressByRegion(store.collection, allEntries);

  const onQuizCta = (): void => {
    if (store.quizSession) {
      navigateTo("#/quiz");
      return;
    }
    if (store.quizResult) store.dismissQuizResult();
    navigateTo("#/quiz");
  };

  const onTodayQuiz = (): void => {
    void (async () => {
      const ok = await confirmReplaceActiveQuiz(store);
      if (!ok) return;
      store.startSingleQuiz(entry.id, "map");
      navigateTo("#/quiz");
    })();
  };

  const sampleBanner = pack.isSample
    ? h(
        "div",
        { class: "sample-banner", role: "note" },
        h("span", { class: "badge badge-sample" }, "예시 데이터"),
        h(
          "p",
          {},
          `내장 표현 ${store.builtinPack.entries.length}개는 지역 화자·국어 교사 검수 전 예시 데이터예요. 형식과 존중 표현을 편집 검토했으며, 실제 수업 전에는 검수된 팩으로 바꾸는 것을 권장해요.`,
        ),
      )
    : null;

  const hero = h(
    "section",
    { class: "hero", "aria-labelledby": "home-title" },
    h(
      "div",
      { class: "hero__copy" },
      h("p", { class: "eyebrow" }, "말의 고향을 찾는 지도"),
      h(
        "h1",
        { id: "home-title", class: "hero__title", tabindex: "-1" },
        h("span", {}, "지역마다 같은 뜻을"),
        h("span", {}, "다르게 말해요."),
      ),
      h(
        "p",
        { class: "hero__lead" },
        "지역 말을 읽고, 지도에서 고향을 찾고, 뜻과 예문을 맞혀 보세요. 말 한 조각씩 모으다 보면 지역의 생활과 문화가 가까워져요.",
      ),
      h(
        "div",
        { class: "hero__actions" },
        h(
          "button",
          { type: "button", class: "btn btn-primary btn-lg btn-pulse", onClick: onQuizCta },
          store.quizSession ? "풀던 퀴즈 이어하기" : "퀴즈 시작",
          icon("arrowRight", "icon-sm"),
        ),
        h(
          "button",
          {
            type: "button",
            class: "btn btn-secondary btn-lg",
            onClick: () => document.getElementById("today")?.scrollIntoView({ block: "start" }),
          },
          "오늘의 방언 보기",
        ),
      ),
      h(
        "dl",
        { class: "hero__stats", "aria-label": "앱 구성" },
        h("div", {}, h("dt", {}, "6"), h("dd", {}, "권역 지도")),
        h("div", {}, h("dt", {}, String(allEntries.length)), h("dd", {}, "배울 수 있는 표현")),
        h("div", {}, h("dt", {}, "5"), h("dd", {}, "가지 놀이")),
      ),
    ),
    h(
      "aside",
      { class: "hero__atlas", "aria-label": "학습용 6권역 지도" },
      h(
        "div",
        { class: "atlas-plate" },
        h(
          "div",
          { class: "atlas-plate__head" },
          h("span", { class: "atlas-plate__label" }, "학습용 권역 지도"),
          h("span", { class: "stamp-badge" }, "6권역"),
        ),
        createDialectMap({ mode: "hero" }),
        h(
          "div",
          { class: "atlas-plate__foot-wrap" },
          h(
            "p",
            { class: "atlas-plate__foot" },
            "색과 무늬, 이름을 함께 보며 권역을 익혀요.",
          ),
          mapDetailsButton("지도 자세히 보기", "map-details-button--atlas"),
        ),
      ),
    ),
  );

  const todaySection = h(
    "section",
    { id: "today", class: "home-section today-section", "aria-labelledby": "today-title" },
    h(
      "div",
      { class: "section-head" },
      h("p", { class: "eyebrow" }, `오늘의 방언 · ${formatTodayLabel(store.localDate())}`),
      h("h2", { id: "today-title" }, "오늘 만날 지역 말"),
    ),
    h(
      "article",
      { class: `today-card region-accent--${region}` },
      h(
        "div",
        { class: "today-card__ribbon" },
        regionBadge(region),
        h("span", { class: "category-chip" }, CATEGORY_LABELS[entry.category]),
        packBadges(pack, isCustom),
      ),
      h("p", { class: "today-card__word" }, `“${entry.word}”`),
      h(
        "p",
        { class: "today-card__standard" },
        h("span", { class: "today-card__label" }, "뜻"),
        entry.standard,
      ),
      h(
        "div",
        { class: "today-card__actions" },
        h(
          "button",
          {
            type: "button",
            class: "btn btn-primary",
            onClick: () => openEntryDialog(store, entry.id, { note: "오늘의 방언은 홈을 열 때 말 조각 도감에 담겨요." }),
          },
          "카드 보기",
        ),
        h(
          "button",
          { type: "button", class: "btn btn-secondary", onClick: onTodayQuiz },
          "이 말로 퀴즈 보기",
          icon("arrowRight", "icon-sm"),
        ),
      ),
      h(
        "p",
        { class: "today-card__collected" },
        iconSpan("check", "today-card__check"),
        "오늘의 말 조각을 도감에 담았어요.",
      ),
    ),
    h(
      "p",
      { class: "today-section__more" },
      "날짜가 바뀌면 새로운 오늘의 방언이 찾아와요. 날짜마다 같은 표현이에요.",
    ),
  );

  const progressCard = h(
    "article",
    { class: "progress-card", "aria-labelledby": "progress-title" },
    h(
      "div",
      { class: "section-head section-head--compact" },
      h("p", { class: "eyebrow" }, "말 조각 도감"),
      h("h2", { id: "progress-title" }, "모은 말 조각 ", h("span", { class: "count-em" }, `${overall.seen} / ${overall.total}`)),
    ),
    h("progress", {
      class: "collection-progress",
      max: String(overall.total),
      value: String(overall.seen),
      "aria-label": `말 조각 도감 ${overall.total}개 중 ${overall.seen}개 모음`,
    }),
    h(
      "ul",
      { class: "progress-regions" },
      ...REGION_LIST.map((regionDef) => {
        const item = regionProgress[regionDef.id];
        return h(
          "li",
          { class: "progress-region" },
          h(
            "span",
            { class: "progress-region__name" },
            h("span", { class: `pattern-dot pattern-dot--${regionDef.id} pattern-dot--${regionDef.pattern}`, "aria-hidden": "true" }),
            regionDef.name,
          ),
          h("span", { class: "progress-region__count" }, `${item.seen} / ${item.total}`),
        );
      }),
    ),
    h(
      "a",
      { class: "btn btn-secondary btn-block", href: "#/collection" },
      iconSpan("grid", "btn-icon"),
      "도감 열기",
      icon("arrowRight", "icon-sm"),
    ),
  );

  const reviewLabel = `${store.reviewList.length}개`;

  const actionStack = h(
    "div",
    { class: "action-stack", "aria-label": "더 알아보기" },
    h(
      "a",
      { class: "action-tile", href: "#/compare" },
      h("span", { class: "action-tile__icon", "aria-hidden": "true" }, icon("shuffle")),
      h(
        "span",
        { class: "action-tile__text" },
        h("strong", {}, "같은 뜻, 다른 지역 말"),
        h("span", {}, "8개 묶음을 나란히 비교하고, 4문제 비교 퀴즈도 풀어 봐요."),
      ),
      icon("arrowRight", "icon-sm action-tile__arrow"),
    ),
    h(
      "a",
      { class: "action-tile", href: "#/review" },
      h("span", { class: "action-tile__icon", "aria-hidden": "true" }, icon("book")),
      h(
        "span",
        { class: "action-tile__text" },
        h(
          "strong",
          {},
          "다시 볼 말 ",
          h("span", { class: "badge badge-soft", id: "home-review-count" }, reviewLabel),
        ),
        h("span", {}, "퀴즈에서 틀린 표현을 모아 다시 보고, 그 말로 한 문제 더 풀어요."),
      ),
      icon("arrowRight", "icon-sm action-tile__arrow"),
    ),
    h(
      "a",
      { class: "action-tile", href: "#/match" },
      h("span", { class: "action-tile__icon", "aria-hidden": "true" }, icon("grid")),
      h(
        "span",
        { class: "action-tile__text" },
        h("strong", {}, "짝짓기 퍼즐"),
        h("span", {}, "지역 말과 표준어 12쌍을 뒤집어 맞춰요. 타이머 없이 횟수만 보여 줘요."),
      ),
      icon("arrowRight", "icon-sm action-tile__arrow"),
    ),
    h(
      "a",
      { class: "action-tile", href: "#/present" },
      h("span", { class: "action-tile__icon", "aria-hidden": "true" }, icon("present")),
      h(
        "span",
        { class: "action-tile__text" },
        h("strong", {}, "수업 발표 모드"),
        h("span", {}, "오늘의 방언 → 지도 문제 3개 → 토론 질문·존중 약속을 큰 화면으로 함께 봐요."),
      ),
      icon("arrowRight", "icon-sm action-tile__arrow"),
    ),
  );

  const explore = h(
    "section",
    { class: "home-section", "aria-labelledby": "explore-title" },
    h(
      "div",
      { class: "section-head" },
      h("p", { class: "eyebrow" }, "이어서 해 보기"),
      h("h2", { id: "explore-title" }, "오늘의 탐구를 이어 가요"),
    ),
    h("div", { class: "home-columns" }, progressCard, actionStack),
  );

  const toolStack = h(
    "div",
    { class: "action-stack action-stack--tools", "aria-label": "교실 도구" },
    h(
      "a",
      { class: "action-tile", href: "#/teacher?tab=make" },
      h("span", { class: "action-tile__icon", "aria-hidden": "true" }, icon("edit")),
      h(
        "span",
        { class: "action-tile__text" },
        h("strong", {}, "교사 팩 제작 마법사 ", h("span", { class: "badge badge-soft" }, "교사")),
        h("span", {}, "JSON 없이 표현을 넣고, 동의받은 짧은 음원을 붙여 우리 지역 말 팩을 만들어요."),
      ),
      icon("arrowRight", "icon-sm action-tile__arrow"),
    ),
    h(
      "a",
      { class: "action-tile", href: "#/teacher?tab=print" },
      h("span", { class: "action-tile__icon", "aria-hidden": "true" }, icon("printer")),
      h(
        "span",
        { class: "action-tile__text" },
        h("strong", {}, "말 카드·모둠 활동지 인쇄"),
        h("span", {}, "A4 한 장에 4장씩 말 카드를, 6권역 진행표와 토론 기록 칸은 활동지로 인쇄해요."),
      ),
      icon("arrowRight", "icon-sm action-tile__arrow"),
    ),
    h(
      "a",
      { class: "action-tile", href: "#/dictionary" },
      h("span", { class: "action-tile__icon", "aria-hidden": "true" }, icon("book")),
      h(
        "span",
        { class: "action-tile__text" },
        h("strong", {}, "말 사전"),
        h("span", {}, `지금 배울 수 있는 ${allEntries.length}개 표현을 검색하고 뜻·예문·출처를 살펴봐요.`),
      ),
      icon("arrowRight", "icon-sm action-tile__arrow"),
    ),
    h(
      "a",
      { class: "action-tile", href: "#/teacher?tab=pack" },
      h("span", { class: "action-tile__icon", "aria-hidden": "true" }, icon("upload")),
      h(
        "span",
        { class: "action-tile__text" },
        h("strong", {}, "지역 말 팩 가져오기·내보내기 ", h("span", { class: "badge badge-soft" }, "교사")),
        h("span", {}, "검수한 우리 지역 말 팩을 JSON으로 더하고, 다른 기기로 내보내요."),
      ),
      icon("arrowRight", "icon-sm action-tile__arrow"),
    ),
    h(
      "button",
      { type: "button", class: "action-tile", onClick: () => openGuideDialog() },
      h("span", { class: "action-tile__icon", "aria-hidden": "true" }, icon("help")),
      h(
        "span",
        { class: "action-tile__text" },
        h("strong", {}, "수업 가이드"),
        h("span", {}, "40분 수업 흐름, 10~15분 짧은 활동, 토론 질문 5가지와 존중 약속을 확인해요."),
      ),
      icon("arrowRight", "icon-sm action-tile__arrow"),
    ),
  );

  const tools = h(
    "section",
    { class: "home-section", "aria-labelledby": "tools-title" },
    h(
      "div",
      { class: "section-head" },
      h("p", { class: "eyebrow" }, "교사·학급 도구"),
      h("h2", { id: "tools-title" }, "수업 준비도 한곳에서"),
      h("p", { class: "section-lead" }, "팩 만들기, 활동지 인쇄, 학급 운영에 필요한 도구를 모았어요. 모든 데이터는 이 기기에만 저장돼요."),
    ),
    toolStack,
  );

  const updatesStrip = h(
    "aside",
    { class: "updates-strip", "aria-label": "업데이트 내역 안내" },
    h(
      "div",
      { class: "updates-strip__text" },
      h("strong", {}, "이 앱은 이렇게 만들어졌어요"),
      h("p", {}, "설계 초안부터 지금까지의 과정을 날짜별로 볼 수 있어요."),
    ),
    h(
      "button",
      { type: "button", class: "btn btn-secondary", onClick: () => openUpdatesDialog() },
      "업데이트 내역 보기",
      icon("arrowRight", "icon-sm"),
    ),
  );

  root.append(h("div", { class: "page home-page" }, hero, sampleBanner, todaySection, explore, tools, updatesStrip));
}
