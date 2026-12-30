import { h, icon, iconSpan, type Child } from "./dom";

type DialogEntry = {
  dialog: HTMLDialogElement;
  close: () => void;
};

const openEntries = new Set<DialogEntry>();

function overlayRoot(): HTMLElement {
  let root = document.getElementById("overlay-root");
  if (!root) {
    root = h("div", { id: "overlay-root" });
    document.body.appendChild(root);
  }
  return root;
}

function toastRoot(): HTMLElement {
  let root = document.getElementById("toast-root");
  if (!root) {
    root = h("div", { id: "toast-root", class: "toast-region", role: "status", "aria-live": "polite" });
    document.body.appendChild(root);
  }
  return root;
}

export type DialogOptions = {
  className?: string;
  ariaLabel?: string;
  labelledBy?: string;
  onClosed?: () => void;
  build: (close: () => void, dialog: HTMLDialogElement) => Child;
};

/**
 * 네이티브 <dialog>를 모달로 연다.
 * 배경 클릭·Escape·닫기 버튼 모두 close()로 정리되며, close()는 한 번만 실행된다.
 */
export function showDialog(options: DialogOptions): { dialog: HTMLDialogElement; close: () => void } {
  const dialog = h("dialog", { class: `dialog ${options.className ?? ""}`.trim() });
  if (options.ariaLabel) dialog.setAttribute("aria-label", options.ariaLabel);
  if (options.labelledBy) dialog.setAttribute("aria-labelledby", options.labelledBy);

  let finalized = false;
  const entry: DialogEntry = { dialog, close: () => finalize() };

  const finalize = (): void => {
    if (finalized) return;
    finalized = true;
    dialog.removeEventListener("close", onNativeClose);
    if (dialog.open) {
      try {
        dialog.close();
      } catch {
        // 이미 닫힌 경우 무시한다.
      }
    }
    dialog.remove();
    openEntries.delete(entry);
    options.onClosed?.();
  };

  const onNativeClose = (): void => finalize();

  const content = options.build(() => finalize(), dialog);
  dialog.appendChild(
    h("div", { class: "dialog__panel" }, content),
  );
  // 배경(::backdrop 포함)을 누르면 dialog 자체가 이벤트 대상이다. 패널 안 클릭은 대상이 다르다.
  dialog.addEventListener("click", (event) => {
    if (event.target === dialog) finalize();
  });
  dialog.addEventListener("close", onNativeClose);

  overlayRoot().appendChild(dialog);
  openEntries.add(entry);
  if (typeof dialog.showModal === "function") dialog.showModal();
  else dialog.setAttribute("open", "");
  return entry;
}

export function closeAllOverlays(): void {
  for (const entry of [...openEntries]) entry.close();
}

let dialogSeq = 0;
export function nextDialogId(prefix = "dialog"): string {
  dialogSeq += 1;
  return `${prefix}-${dialogSeq}`;
}

export function dialogHeader(
  title: string,
  close: () => void,
  options: { eyebrow?: string; titleId?: string; closeLabel?: string } = {},
): HTMLElement {
  return h(
    "header",
    { class: "dialog__head" },
    h(
      "div",
      { class: "dialog__titles" },
      options.eyebrow ? h("p", { class: "eyebrow" }, options.eyebrow) : null,
      h("h2", { id: options.titleId, class: "dialog__title" }, title),
    ),
    h(
      "button",
      {
        type: "button",
        class: "icon-btn dialog__close",
        "aria-label": options.closeLabel ?? "닫기",
        onClick: close,
      },
      icon("close"),
    ),
  );
}

export type ConfirmOptions = {
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "primary" | "danger";
};

export function openConfirmDialog(options: ConfirmOptions): Promise<boolean> {
  return new Promise((resolve) => {
    let settled = false;
    const settle = (value: boolean): void => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    const titleId = nextDialogId("confirm-title");

    showDialog({
      className: "dialog--confirm",
      labelledBy: titleId,
      onClosed: () => settle(false),
      build: (close) => {
        return [
          h(
            "div",
            { class: "confirm" },
            h("div", { class: `confirm__mark ${options.tone === "danger" ? "is-danger" : ""}`.trim(), "aria-hidden": "true" }, icon("info")),
            h("h2", { id: titleId, class: "dialog__title" }, options.title),
            h("p", { class: "confirm__message" }, options.message),
            h(
              "div",
              { class: "confirm__actions" },
              h(
                "button",
                {
                  type: "button",
                  class: "btn btn-secondary",
                  autofocus: true,
                  onClick: () => {
                    settle(false);
                    close();
                  },
                },
                options.cancelLabel ?? "취소",
              ),
              h(
                "button",
                {
                  type: "button",
                  class: `btn ${options.tone === "danger" ? "btn-danger" : "btn-primary"}`,
                  onClick: () => {
                    settle(true);
                    close();
                  },
                },
                options.confirmLabel ?? "확인",
              ),
            ),
          ),
        ];
      },
    });
  });
}

export function showToast(message: string, tone: "ok" | "info" = "ok"): void {
  const root = toastRoot();
  while (root.children.length >= 3) root.firstElementChild?.remove();
  const toast = h(
    "div",
    { class: `toast toast--${tone}` },
    iconSpan(tone === "ok" ? "check" : "info", "toast__icon"),
    h("span", { class: "toast__text" }, message),
  );
  root.appendChild(toast);
  window.setTimeout(() => {
    toast.classList.add("is-leaving");
    window.setTimeout(() => toast.remove(), 320);
  }, 3600);
}

/**
 * 새 서비스 워커가 기다릴 때 띄우는 업데이트 안내.
 * 사용자가 ‘새로고침’을 누를 때만 새 버전을 활성화한다(자동 새로고침 없음).
 */
export function showUpdateToast(onRefresh: () => void): void {
  const root = toastRoot();
  if (root.querySelector(".toast--update")) return;
  let requested = false;
  const action = h(
    "button",
    {
      type: "button",
      class: "btn btn-primary btn-sm toast__action",
      onClick: () => {
        if (requested) return;
        requested = true;
        action.disabled = true;
        action.textContent = "새 버전 준비 중…";
        onRefresh();
      },
    },
    "새로고침",
  );
  const dismiss = h(
    "button",
    {
      type: "button",
      class: "icon-btn toast__dismiss",
      "aria-label": "새 버전 안내 닫기",
      onClick: () => toast.remove(),
    },
    icon("close"),
  );
  const toast = h(
    "div",
    { class: "toast toast--update", role: "status" },
    iconSpan("refresh", "toast__icon"),
    h(
      "div",
      { class: "toast__content" },
      h("strong", {}, "새 버전이 준비됐어요."),
      h("span", {}, "새로고침하면 최신 기능을 쓸 수 있어요."),
    ),
    action,
    dismiss,
  );
  root.appendChild(toast);
}

export function isOverlayOpen(): boolean {
  return openEntries.size > 0;
}
