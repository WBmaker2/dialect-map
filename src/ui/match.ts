import type { AppStore } from "../app/store";
import { buildMatchDeck, type MatchCard, type MatchDeck } from "../domain/match";
import { h, iconSpan } from "./dom";
import { registerCleanup } from "./lifecycle";
import { sampleBadge } from "./entry-card";

function kindLabel(kind: MatchCard["kind"]): string {
  return kind === "dialect" ? "지역 말" : "표준어";
}

export function renderMatch(root: HTMLElement, store: AppStore): void {
  const pairsCount = 12;
  let deck: MatchDeck = buildMatchDeck(store.getEntries(), { pairs: pairsCount, seed: Date.now() >>> 0 });
  let totalPairs = deck.entries.length;
  let selected: string[] = [];
  const matchedPairs = new Set<string>();
  let moves = 0;
  let checking = false;
  let timer: number | null = null;

  const movesEl = h("span", { class: "count-pill" }, "뒤집은 횟수 0번");
  const foundEl = h("span", { class: "count-pill" }, `찾은 짝 0 / ${totalPairs}`);
  const announceEl = h("p", { class: "sr-only", role: "status", "aria-live": "polite" });
  const boardEl = h("div", { class: "match-board", role: "group", "aria-label": "짝짓기 카드 24장" });
  let buttons = new Map<string, HTMLButtonElement>();
  const cardById = new Map<string, MatchCard>();

  const completedTitle = h(
    "h2",
    { id: "match-complete-title", class: "match-complete__title", tabindex: "-1" },
    "모든 짝을 찾았어요",
  );
  const completedText = h("p", { class: "match-complete__text" });
  const completedEl = h(
    "section",
    { class: "match-complete card", "aria-labelledby": "match-complete-title", hidden: true },
    h(
      "div",
      { class: "match-complete__mark", "aria-hidden": "true" },
      iconSpan("check"),
    ),
    h("p", { class: "eyebrow" }, "짝짓기 퍼즐"),
    completedTitle,
    completedText,
    h(
      "p",
      { class: "match-complete__note" },
      "뒤집은 횟수는 저장하지 않아요. 더 적게 뒤집는 것보다, 틀린 짝을 기억해 다시 찾아보는 게 더 중요해요.",
    ),
    h(
      "div",
      { class: "match-complete__actions" },
      h(
        "button",
        { type: "button", class: "btn btn-primary btn-pulse", onClick: () => shuffleAgain() },
        iconSpan("refresh", "btn-icon"),
        "새로 섞어 한 번 더",
      ),
      h("a", { class: "btn btn-secondary", href: "#/compare" }, "같은 뜻 비교 카드 보기"),
    ),
  );

  const clearTimer = (): void => {
    if (timer !== null) {
      window.clearTimeout(timer);
      timer = null;
    }
  };
  registerCleanup(clearTimer);

  const updateCard = (card: MatchCard): void => {
    const button = buttons.get(card.id);
    if (!button) return;
    const isMatched = matchedPairs.has(card.pairId);
    const isSelected = selected.includes(card.id);
    const faceUp = isMatched || isSelected;
    button.classList.toggle("is-flipped", faceUp);
    button.classList.toggle("is-selected", isSelected);
    button.classList.toggle("is-matched", isMatched);
    button.setAttribute("aria-pressed", String(faceUp));
    button.disabled = isMatched;
    button.setAttribute(
      "aria-label",
      isMatched
        ? `짝을 찾은 카드, ${kindLabel(card.kind)} ${card.label}`
        : faceUp
          ? `${kindLabel(card.kind)} ${card.label}`
          : "뒤집힌 카드, 눌러서 뒤집기",
    );
  };

  const updateStats = (): void => {
    movesEl.textContent = `뒤집은 횟수 ${moves}번`;
    foundEl.textContent = `찾은 짝 ${matchedPairs.size} / ${totalPairs}`;
    const complete = totalPairs > 0 && matchedPairs.size === totalPairs;
    completedEl.hidden = !complete;
    if (complete) {
      completedText.textContent = `${totalPairs}쌍을 모두 찾았어요. 카드를 뒤집은 횟수는 ${moves}번이에요.`;
    }
  };

  const onCardClick = (card: MatchCard): void => {
    if (checking || matchedPairs.has(card.pairId) || selected.includes(card.id)) return;
    if (selected.length >= 2) return;

    selected.push(card.id);
    updateCard(card);

    if (selected.length < 2) {
      announceEl.textContent = `${kindLabel(card.kind)} ${card.label} 카드를 폈어요. 짝이 될 카드를 하나 더 골라 보세요.`;
      return;
    }

    checking = true;
    moves += 1;
    movesEl.textContent = `뒤집은 횟수 ${moves}번`;
    const [firstId, secondId] = selected;
    const first = firstId ? cardById.get(firstId) : undefined;
    const second = secondId ? cardById.get(secondId) : undefined;

    clearTimer();
    timer = window.setTimeout(() => {
      timer = null;
      checking = false;
      if (!first || !second) {
        selected = [];
        return;
      }
      if (first.pairId === second.pairId) {
        matchedPairs.add(first.pairId);
        selected = [];
        const entry = deck.entries.find((item) => item.id === first.pairId);
        announceEl.textContent = entry
          ? `짝을 찾았어요. ‘${entry.word}’의 뜻은 ‘${entry.standard}’예요.`
          : "짝을 찾았어요.";
        for (const id of [first.id, second.id]) {
          const card = cardById.get(id);
          if (card) updateCard(card);
        }
        updateStats();
        if (totalPairs > 0 && matchedPairs.size === totalPairs) {
          requestAnimationFrame(() => completedTitle.focus({ preventScroll: true }));
        }
      } else {
        selected = [];
        announceEl.textContent = "짝이 아니에요. 카드를 다시 덮었어요.";
        for (const id of [first.id, second.id]) {
          const card = cardById.get(id);
          if (card) updateCard(card);
        }
      }
    }, 720);
  };

  const buildBoard = (): void => {
    clearTimer();
    selected = [];
    checking = false;
    matchedPairs.clear();
    moves = 0;
    cardById.clear();
    buttons = new Map();
    totalPairs = deck.entries.length;
    boardEl.replaceChildren();
    boardEl.style.setProperty("--match-pairs", String(Math.max(1, totalPairs)));

    for (const card of deck.cards) {
      cardById.set(card.id, card);
      const button = h(
        "button",
        {
          type: "button",
          class: "match-card",
          "data-card-id": card.id,
          "data-kind": card.kind,
          "aria-pressed": "false",
          "aria-label": "뒤집힌 카드, 눌러서 뒤집기",
          onClick: () => onCardClick(card),
        },
        h(
          "span",
          { class: "match-card__inner", "aria-hidden": "true" },
          h("span", { class: "match-card__face match-card__back" }, h("span", { class: "match-card__back-mark" }, "말")),
          h(
            "span",
            { class: "match-card__face match-card__front" },
            h("span", { class: "match-card__kind" }, kindLabel(card.kind)),
            h("span", { class: "match-card__label" }, card.label),
          ),
        ),
      );
      buttons.set(card.id, button);
      boardEl.appendChild(button);
    }
    updateStats();
  };

  const shuffleAgain = (): void => {
    deck = buildMatchDeck(store.getEntries(), { pairs: pairsCount, seed: (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0 });
    buildBoard();
    announceEl.textContent = "카드를 새로 섞었어요.";
    const firstCard = boardEl.querySelector<HTMLButtonElement>(".match-card");
    firstCard?.focus({ preventScroll: true });
  };

  const topShuffle = h(
    "button",
    { type: "button", class: "btn btn-secondary", onClick: () => shuffleAgain() },
    iconSpan("refresh", "btn-icon"),
    "새로 섞기",
  );

  buildBoard();

  root.appendChild(
    h(
      "div",
      { class: "page match-page" },
      h(
        "header",
        { class: "page-head page-head--split" },
        h(
          "div",
          {},
          h("p", { class: "eyebrow" }, "짝짓기 퍼즐"),
          h("h1", { tabindex: "-1" }, "지역 말과 표준어 짝을 찾아요"),
          h(
            "p",
            { class: "page-lead" },
            "카드를 두 장씩 뒤집어 지역 말과 같은 뜻의 표준어를 맞춰 보세요. 타이머는 없어요. 틀린 짝을 기억해 다시 찾으면 돼요.",
          ),
        ),
        h(
          "div",
          { class: "page-head__actions" },
          h("a", { class: "btn btn-secondary", href: "#/compare" }, "같은 뜻 비교"),
          topShuffle,
        ),
      ),
      store.builtinPack.isSample
        ? h(
            "div",
            { class: "sample-note-line" },
            sampleBadge(),
            h("p", {}, "퍼즐 카드에는 지역 화자·국어 교사 검수 전 예시 데이터가 섞여 있어요."),
          )
        : null,
      h(
        "div",
        { class: "match-toolbar card" },
        h(
          "p",
          { class: "match-toolbar__how" },
          iconSpan("info", "match-toolbar__icon"),
          "같은 묶음의 카드 두 장을 차례로 누르면 돼요. 짝이 맞으면 그대로 열려 있고, 아니면 다시 덮여요.",
        ),
        h("div", { class: "match-toolbar__stats" }, movesEl, foundEl),
      ),
      completedEl,
      boardEl,
      announceEl,
      h(
        "p",
        { class: "sample-footnote" },
        iconSpan("info", "sample-footnote__icon"),
        "뒤집은 횟수와 찾은 짝은 화면에만 보여 주고 기기에 저장하지 않아요.",
      ),
    ),
  );
}
