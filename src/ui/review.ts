import type { AppStore } from "../app/store";
import { navigateTo } from "../app/router";
import { primaryRegion } from "../domain/entries";
import type { ResolvedEntry } from "../domain/types";
import { h, icon, iconSpan } from "./dom";
import { createAudioSection } from "./audio-control";
import {
  categoryChip,
  createEntryFacts,
  packBadges,
  regionBadges,
} from "./entry-card";
import { registerCleanup } from "./lifecycle";
import { openConfirmDialog, showToast } from "./overlay";
import { confirmReplaceActiveQuiz } from "./quiz-actions";

export function renderReview(root: HTMLElement, store: AppStore): void {
  const entries = store.reviewList
    .map((entryId) => store.getResolvedEntry(entryId))
    .filter((resolved): resolved is ResolvedEntry => Boolean(resolved));

  const page = h("div", { class: "page review-page" });
  page.appendChild(
    h(
      "header",
      { class: "page-head page-head--split" },
      h(
        "div",
        {},
        h("p", { class: "eyebrow" }, "다시 볼 말"),
        h("h1", { tabindex: "-1" }, "틀린 문제에서 만난 말을 다시 봐요"),
        h(
          "p",
          { class: "page-lead" },
          "틀린 문제의 표현은 이 기기에만 조용히 모여요. 점수나 등급은 없어요. 뜻과 예문을 한 번 더 읽고, 궁금한 말은 문제로 다시 만나 보세요.",
        ),
      ),
      entries.length > 0
        ? h(
            "div",
            { class: "page-head__actions" },
            h("span", { class: "count-pill" }, `다시 볼 말 ${entries.length}개`),
            h(
              "button",
              {
                type: "button",
                class: "btn btn-ghost btn-danger-text",
                onClick: () => {
                  void openConfirmDialog({
                    title: "다시 볼 말을 모두 비울까요?",
                    message: "모아 둔 다시 볼 말 목록이 비워져요. 도감에 모은 말 조각은 그대로 남아요.",
                    confirmLabel: "모두 비우기",
                    cancelLabel: "그대로 두기",
                    tone: "danger",
                  }).then((ok) => {
                    if (!ok) return;
                    store.clearReviewList();
                    showToast("다시 볼 말을 비웠어요.");
                  });
                },
              },
              iconSpan("trash", "btn-icon"),
              "전체 비우기",
            ),
          )
        : null,
    ),
  );

  if (entries.length === 0) {
    page.appendChild(
      h(
        "div",
        { class: "empty-state review-empty" },
        h("span", { class: "empty-state__icon", "aria-hidden": "true" }, icon("check")),
        h("strong", {}, "아직 다시 볼 말이 없어요."),
        h("span", {}, "퀴즈에서 틀린 표현이 생기면 여기에 자동으로 모여요. 퀴즈 해설에서도 언제든 다시 볼 수 있어요."),
        h(
          "div",
          { class: "review-empty__actions" },
          h("a", { class: "btn btn-primary", href: "#/quiz" }, "퀴즈 시작", icon("arrowRight", "icon-sm")),
          h("a", { class: "btn btn-secondary", href: "#/dictionary" }, "말 사전 보기"),
        ),
      ),
    );
  } else {
    page.appendChild(
      h(
        "div",
        { class: "review-list" },
        ...entries.map((resolved) => {
          const { entry, pack, isCustom } = resolved;
          const region = primaryRegion(entry);
          const audio = createAudioSection(entry);
          registerCleanup(audio.destroy);
          return h(
            "article",
            { class: `review-card region-accent--${region}` },
            h(
              "header",
              { class: "review-card__head" },
              h(
                "div",
                { class: "review-card__badges" },
                regionBadges(entry.acceptedRegions, "region-chips--small"),
                categoryChip(entry.category),
                packBadges(pack, isCustom),
              ),
              h("h2", { class: "review-card__word" }, `“${entry.word}”`),
              h("p", { class: "review-card__standard" }, entry.standard),
            ),
            entry.audio ? audio.el : null,
            createEntryFacts(entry, pack, store.settings, { showHint: true }),
            h(
              "div",
              { class: "review-card__actions" },
              h(
                "button",
                {
                  type: "button",
                  class: "btn btn-primary",
                  onClick: () => {
                    void (async () => {
                      const ok = await confirmReplaceActiveQuiz(store);
                      if (!ok) return;
                      store.startSingleQuiz(entry.id, "map");
                      navigateTo("#/quiz");
                    })();
                  },
                },
                "이 말로 문제 풀기",
                icon("arrowRight", "icon-sm"),
              ),
              h(
                "button",
                {
                  type: "button",
                  class: "btn btn-secondary",
                  onClick: () => {
                    store.removeFromReview(entry.id);
                    showToast("다시 볼 말에서 뺐어요.");
                  },
                },
                iconSpan("check", "btn-icon"),
                "다시 볼 말에서 빼기",
              ),
            ),
          );
        }),
      ),
    );
  }

  page.appendChild(
    h(
      "p",
      { class: "sample-footnote" },
      iconSpan("info", "sample-footnote__icon"),
      "다시 볼 말은 이 브라우저에만 저장돼요. 설정의 ‘기기 데이터 백업’으로 다른 기기에 옮길 수 있어요.",
    ),
  );

  root.appendChild(page);
}
