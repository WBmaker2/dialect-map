export type Child = Node | string | number | boolean | null | undefined | Child[];
export type AttrMap = Record<string, unknown>;

function appendChildren(parent: Node, children: Child[]): void {
  for (const child of children) {
    if (child === null || child === undefined || typeof child === "boolean") continue;
    if (Array.isArray(child)) {
      appendChildren(parent, child);
    } else if (child instanceof Node) {
      parent.appendChild(child);
    } else {
      parent.appendChild(document.createTextNode(String(child)));
    }
  }
}

function applyHtmlAttrs(el: HTMLElement, attrs: AttrMap): void {
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === "class") {
      el.className = String(value);
      continue;
    }
    if (key === "text") {
      el.textContent = String(value);
      continue;
    }
    if (key === "dataset" && typeof value === "object" && value !== null) {
      for (const [dataKey, dataValue] of Object.entries(value as Record<string, string>)) {
        el.dataset[dataKey] = dataValue;
      }
      continue;
    }
    if (key.startsWith("on") && typeof value === "function") {
      const eventName = key.slice(2).toLowerCase();
      el.addEventListener(eventName, value as EventListener);
      continue;
    }
    if (value === true) {
      el.setAttribute(key, "");
      if (key in el) {
        try {
          (el as unknown as Record<string, unknown>)[key] = true;
        } catch {
          // 일부 읽기 전용 속성은 속성만으로 충분하다.
        }
      }
      continue;
    }
    el.setAttribute(key, String(value));
    if (key === "value" && "value" in el) {
      (el as HTMLInputElement).value = String(value);
    }
  }
}

export function h<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  attrs: AttrMap = {},
  ...children: Child[]
): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  applyHtmlAttrs(el, attrs);
  appendChildren(el, children);
  return el;
}

export function svgEl(tag: string, attrs: AttrMap = {}, ...children: Child[]): SVGElement {
  const el = document.createElementNS("http://www.w3.org/2000/svg", tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (value === undefined || value === null || value === false) continue;
    if (key === "text") {
      el.textContent = String(value);
      continue;
    }
    if (key.startsWith("on") && typeof value === "function") {
      el.addEventListener(key.slice(2).toLowerCase(), value as EventListener);
      continue;
    }
    el.setAttribute(key, value === true ? "" : String(value));
  }
  appendChildren(el, children);
  return el;
}

export function clear(el: Element): void {
  while (el.firstChild) el.removeChild(el.firstChild);
}

export function setChildren(el: Element, ...children: Child[]): void {
  clear(el);
  appendChildren(el, children);
}

export function focusSoon(target: HTMLElement | null | (() => HTMLElement | null)): void {
  const run = () => {
    const el = typeof target === "function" ? target() : target;
    el?.focus({ preventScroll: true });
  };
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(run);
  else run();
}

export type IconName =
  | "home"
  | "map"
  | "book"
  | "grid"
  | "printer"
  | "settings"
  | "help"
  | "speaker"
  | "stop"
  | "check"
  | "close"
  | "lock"
  | "arrowRight"
  | "arrowLeft"
  | "external"
  | "file"
  | "edit"
  | "plus"
  | "refresh"
  | "shuffle"
  | "present"
  | "zoomIn"
  | "zoomOut"
  | "download"
  | "upload"
  | "trash"
  | "info"
  | "flag"
  | "search";

const ICONS: Record<IconName, string[]> = {
  home: ["M3 10.5 12 3l9 7.5", "M5 9.5V21h14V9.5", "M9.5 21v-6h5v6"],
  map: ["M9 4 3 6.5v13L9 17l6 2.5 6-2.5v-13L15 6.5 9 4Z", "M9 4v13", "M15 6.5v13"],
  book: [
    "M4 5.5A2.5 2.5 0 0 1 6.5 3H20v16H6.5A2.5 2.5 0 0 0 4 21.5Z",
    "M4 19a2.5 2.5 0 0 1 2.5-2.5H20",
    "M8 7h8",
    "M8 11h6",
  ],
  grid: ["M4 4h7v7H4z", "M13 4h7v7h-7z", "M4 13h7v7H4z", "M13 13h7v7h-7z"],
  printer: [
    "M7 8V3h10v5",
    "M7 17H5a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2",
    "M7 14h10v7H7z",
    "M17 12h.01",
  ],
  settings: [
    "M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7Z",
    "M19.4 15a1.7 1.7 0 0 0 .34 1.87l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.7 1.7 0 0 0-1.87-.34 1.7 1.7 0 0 0-1.03 1.56V21a2 2 0 1 1-4 0v-.09A1.7 1.7 0 0 0 8.98 19.3a1.7 1.7 0 0 0-1.87.34l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06A1.7 1.7 0 0 0 4.62 15a1.7 1.7 0 0 0-1.56-1.03H3a2 2 0 1 1 0-4h.09A1.7 1.7 0 0 0 4.62 8.94a1.7 1.7 0 0 0-.34-1.87l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.7 1.7 0 0 0 8.98 4.62 1.7 1.7 0 0 0 10 3.06V3a2 2 0 1 1 4 0v.09a1.7 1.7 0 0 0 1.03 1.56 1.7 1.7 0 0 0 1.87-.34l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.7 1.7 0 0 0-.34 1.87V11a1.7 1.7 0 0 0 1.56 1.03H21a2 2 0 1 1 0 4h-.09A1.7 1.7 0 0 0 19.4 15Z",
  ],
  help: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z", "M9.5 9a2.5 2.5 0 0 1 5 .5c0 1.7-2.5 2.1-2.5 3.5", "M12 17h.01"],
  speaker: ["M4 9v6h4l5 4V5L8 9H4Z", "M16 9a4 4 0 0 1 0 6", "M18.5 6.5a7.5 7.5 0 0 1 0 11"],
  stop: ["M7 7h10v10H7z"],
  check: ["M5 12.5l4.5 4.5L19 7"],
  close: ["M6 6l12 12", "M18 6 6 18"],
  lock: ["M6 11h12v9H6z", "M8.5 11V8a3.5 3.5 0 0 1 7 0v3", "M12 15v2"],
  arrowRight: ["M5 12h14", "m13 6 6 6-6 6"],
  arrowLeft: ["M19 12H5", "m11 6-6 6 6 6"],
  external: ["M14 4h6v6", "M20 4 10 14", "M18 13v6H5V6h6"],
  file: ["M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z", "M14 3v5h5"],
  edit: ["M4 20h4L19 9l-4-4L4 16Z", "m13 7 4 4"],
  plus: ["M12 5v14", "M5 12h14"],
  refresh: ["M20 11a8 8 0 0 0-14.9-3", "M4 4v4h4", "M4 13a8 8 0 0 0 14.9 3", "M20 20v-4h-4"],
  shuffle: ["M3 7h3c5 0 7 10 12 10h3", "M3 17h3c2 0 3-1 4-2.5", "M14 9.5C15 8 16 7 18 7h3", "m18 4 3 3-3 3", "m18 14 3 3-3 3"],
  present: ["M3 4h18v12H3z", "M12 16v4", "M8 20h8", "m9 9 3-3 3 3"],
  zoomIn: ["M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z", "m20 20-4-4", "M11 8v6", "M8 11h6"],
  zoomOut: ["M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z", "m20 20-4-4", "M8 11h6"],
  download: ["M12 3v12", "m7 10 5 5 5-5", "M5 21h14"],
  upload: ["M12 21V9", "m7 14 5-5 5 5", "M5 3h14"],
  trash: ["M4 7h16", "M9 7V4h6v3", "m6 7 1 13h10l1-13", "M10 11v5", "M14 11v5"],
  info: ["M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z", "M12 11v6", "M12 7h.01"],
  flag: ["M5 21V4", "M5 4h11l-2 4 2 4H5"],
  search: ["M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14Z", "m20 20-4-4"],
};

export function icon(name: IconName, className = ""): SVGSVGElement {
  const el = svgEl(
    "svg",
    {
      class: `icon ${className}`.trim(),
      viewBox: "0 0 24 24",
      width: "20",
      height: "20",
      fill: "none",
      stroke: "currentColor",
      "stroke-width": "1.9",
      "stroke-linecap": "round",
      "stroke-linejoin": "round",
      "aria-hidden": "true",
      focusable: "false",
    },
    ...ICONS[name].map((d) => svgEl("path", { d })),
  );
  return el as SVGSVGElement;
}

/** 화면에는 장식으로만 쓰고, 읽어 주는 이름은 바깥 요소가 제공할 때 사용한다. */
export function iconSpan(name: IconName, className = ""): HTMLSpanElement {
  return h("span", { class: `icon-wrap ${className}`.trim(), "aria-hidden": "true" }, icon(name));
}
