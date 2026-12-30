import type { DialectEntry } from "../domain/types";
import {
  audioController,
  audioLicenseLabel,
  type AudioController,
  type AudioSnapshot,
} from "../audio/player";
import { clear, h, iconSpan } from "./dom";

export type AudioSection = {
  el: HTMLElement;
  destroy: () => void;
};

/**
 * 표현 카드·해설·도감 상세에서 쓰는 오디오 영역.
 * 음원이 없으면 버튼을 만들지 않고 텍스트 안내만 보여 준다.
 */
export function createAudioSection(
  entry: DialectEntry,
  controller: AudioController = audioController,
): AudioSection {
  const meta = entry.audio;
  if (!meta) {
    return {
      el: h("p", { class: "text-mode-note" }, iconSpan("book", "text-mode-note__icon"), "녹음 음원은 준비되지 않았어요. 예문으로 확인해 주세요."),
      destroy: () => {},
    };
  }
  if (!controller.isSupported()) {
    return {
      el: h(
        "p",
        { class: "text-mode-note" },
        iconSpan("info", "text-mode-note__icon"),
        "이 브라우저에서는 소리를 재생할 수 없어요. 예문으로 확인해 주세요.",
      ),
      destroy: () => {},
    };
  }

  const button = h("button", {
    type: "button",
    class: "btn btn-audio",
    "aria-pressed": "false",
  });
  const status = h("p", { class: "audio-control__status", role: "status", "aria-live": "polite" });
  const metaLine = h(
    "p",
    { class: "audio-control__meta" },
    `음원 출처: ${meta.speakerCredit} · ${audioLicenseLabel(meta.license)} · ${meta.durationSec}초`,
  );
  const wrapper = h(
    "div",
    { class: "audio-control" },
    button,
    metaLine,
    status,
  );

  const render = (snapshot: AudioSnapshot): void => {
    const active = snapshot.entryId === entry.id;
    const isPlaying = active && snapshot.status === "playing";
    const isLoading = active && snapshot.status === "loading";
    const isError = active && snapshot.status === "error";
    const pressed = isPlaying || isLoading;

    button.setAttribute("aria-pressed", String(pressed));
    button.classList.toggle("is-playing", pressed);
    button.classList.toggle("is-error", isError);
    button.setAttribute(
      "aria-label",
      pressed ? `${entry.word} 소리 정지` : `${entry.word} 듣기, ${meta.durationSec}초`,
    );

    clear(button);
    if (pressed) {
      button.append(iconSpan("stop"), h("span", {}, isLoading ? "소리 불러오는 중…" : `정지 · ${meta.durationSec}초`));
    } else {
      button.append(iconSpan("speaker"), h("span", {}, isError ? `다시 듣기 · ${meta.durationSec}초` : `듣기 · ${meta.durationSec}초`));
    }

    wrapper.classList.toggle("is-error", isError);
    if (isError) {
      status.textContent = "소리를 불러올 수 없어요. 예문으로 확인해 주세요.";
    } else if (isLoading) {
      status.textContent = "소리를 준비하고 있어요.";
    } else if (isPlaying) {
      status.textContent = "재생 중이에요. 버튼을 다시 누르면 멈춰요.";
    } else {
      status.textContent = "";
    }
  };

  const onClick = (): void => {
    void controller.toggle(entry);
  };
  button.addEventListener("click", onClick);
  const unsubscribe = controller.subscribe(render);

  let destroyed = false;
  const destroy = (): void => {
    if (destroyed) return;
    destroyed = true;
    unsubscribe();
    button.removeEventListener("click", onClick);
    const snapshot = controller.getSnapshot();
    if (snapshot.entryId === entry.id && (snapshot.status === "playing" || snapshot.status === "loading")) {
      controller.stop();
    }
  };

  return { el: wrapper, destroy };
}
