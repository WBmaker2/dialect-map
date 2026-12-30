import { REGION_LIST, regionPatternLabel } from "../domain/regions";
import type { RegionId } from "../domain/types";
import { SK_MAP } from "../data/sk-map";
import { h, svgEl } from "./dom";

let mapSequence = 0;

export type DialectMapOptions = {
  /** true면 권역을 클릭·키보드로 선택할 수 있다. 결과가 표시된 뒤에는 자동으로 선택 불가로 바뀐다. */
  interactive?: boolean;
  /** 사용자가 고른 권역(오답 강조용) */
  pickedId?: RegionId | null;
  /** 정답으로 강조할 권역들. 값이 있으면 결과가 표시된 지도로 그린다. */
  correctIds?: RegionId[];
  onSelect?: (region: RegionId) => void;
  mode?: "hero" | "quiz" | "explain";
};

/**
 * 권역 이름 옆에 붙는 정답/오답 표시의 상대 위치.
 * 이름 글자(29px 기준)와 겹치지 않고 권역 안쪽에 들어가도록 권역마다 조금씩 다르게 두었다.
 */
const MARK_OFFSETS: Record<RegionId, [number, number]> = {
  capital: [0, 30],
  gangwon: [0, 30],
  chungcheong: [0, 30],
  jeolla: [0, 30],
  gyeongsang: [0, 30],
  jeju: [46, 0], // 제주는 섬이 좁아 이름 오른쪽 바다에 표시를 둔다.
};

const SEA_WAVES = [
  "M42 330 q10 -8 20 0 t20 0",
  "M34 352 q8 -6 16 0 t16 0",
  "M46 484 q10 -8 20 0 t20 0",
  "M512 112 q9 -7 18 0 t18 0",
  "M520 132 q8 -6 16 0 t16 0",
  "M514 356 q10 -8 20 0 t20 0",
  "M532 378 q8 -6 16 0 t16 0",
  "M496 570 q9 -7 18 0 t18 0",
];

/**
 * Natural Earth 공개 데이터로 만든 대한민국 6권역 SVG 지도.
 * 색 + 패턴 + 이름을 함께 쓰고, 색만으로 권역을 구분하지 않는다.
 * 지도 선택은 같은 순서의 권역 버튼 목록으로도 제공된다(퀴즈 화면 책임).
 */
export function createDialectMap(options: DialectMapOptions = {}): HTMLElement {
  const {
    interactive = false,
    pickedId = null,
    correctIds = [],
    onSelect,
    mode = interactive ? "quiz" : "explain",
  } = options;

  mapSequence += 1;
  const prefix = `dm${mapSequence}`;
  const correctSet = new Set<RegionId>(correctIds);
  const hasResult = correctSet.size > 0;
  const canSelect = interactive && !hasResult && typeof onSelect === "function";
  const { width: viewW, height: viewH } = SK_MAP.viewBox;

  const patterns: Record<string, string> = {
    wave: `${prefix}-wave`,
    mountain: `${prefix}-mountain`,
    dot: `${prefix}-dot`,
    stripe: `${prefix}-stripe`,
    diagonal: `${prefix}-diagonal`,
    island: `${prefix}-island`,
  };
  const ink = "#21372b";
  const defs = svgEl(
    "defs",
    {},
    svgEl(
      "pattern",
      { id: patterns.wave, width: "30", height: "18", patternUnits: "userSpaceOnUse" },
      svgEl("path", { d: "M0 9 Q7.5 2 15 9 T30 9", fill: "none", stroke: ink, "stroke-width": "2", opacity: "0.36" }),
    ),
    svgEl(
      "pattern",
      { id: patterns.mountain, width: "28", height: "20", patternUnits: "userSpaceOnUse" },
      svgEl("path", { d: "M0 17 L8 6 L14 12 L20 7 L28 17", fill: "none", stroke: ink, "stroke-width": "2", opacity: "0.4" }),
    ),
    svgEl(
      "pattern",
      { id: patterns.dot, width: "18", height: "18", patternUnits: "userSpaceOnUse" },
      svgEl("circle", { cx: "4", cy: "4", r: "1.8", fill: ink, opacity: "0.4" }),
      svgEl("circle", { cx: "13", cy: "13", r: "1.8", fill: ink, opacity: "0.4" }),
    ),
    svgEl(
      "pattern",
      { id: patterns.stripe, width: "18", height: "12", patternUnits: "userSpaceOnUse" },
      svgEl("path", { d: "M0 6 H18", stroke: ink, "stroke-width": "2", opacity: "0.34" }),
    ),
    svgEl(
      "pattern",
      { id: patterns.diagonal, width: "14", height: "14", patternUnits: "userSpaceOnUse" },
      svgEl("path", { d: "M-2 12 L12 -2 M2 16 L16 2", stroke: ink, "stroke-width": "2", opacity: "0.34" }),
    ),
    svgEl(
      "pattern",
      { id: patterns.island, width: "26", height: "18", patternUnits: "userSpaceOnUse" },
      svgEl("ellipse", { cx: "13", cy: "9", rx: "9", ry: "5", fill: "none", stroke: ink, "stroke-width": "1.6", opacity: "0.36" }),
      svgEl("circle", { cx: "13", cy: "9", r: "1.6", fill: ink, opacity: "0.36" }),
    ),
  );

  const titleId = `${prefix}-title`;
  const descId = `${prefix}-desc`;

  const svg = svgEl("svg", {
    class: `dialect-map dialect-map--${mode}${hasResult ? " is-answered" : ""}`,
    viewBox: `0 0 ${viewW} ${viewH}`,
    role: canSelect ? "group" : "img",
    ...(canSelect
      ? { "aria-labelledby": `${titleId} ${descId}` }
      : { "aria-label": "대한민국 6권역 지도: 수도권, 강원, 충청, 전라, 경상, 제주" }),
  });
  svg.appendChild(svgEl("title", { id: titleId }, "대한민국 6권역 지도"));
  svg.appendChild(
    svgEl("desc", { id: descId }, "권역을 선택하세요. 수도권, 강원, 충청, 전라, 경상, 제주 순서입니다."),
  );
  svg.appendChild(defs);
  svg.appendChild(svgEl("rect", { x: "0", y: "0", width: String(viewW), height: String(viewH), rx: "36", class: "map-sea" }));

  // 바다 결(장식)
  const seaDecor = svgEl("g", { class: "map-sea-decor", "aria-hidden": "true" });
  for (const d of SEA_WAVES) {
    seaDecor.appendChild(svgEl("path", { d, class: "map-sea-line" }));
  }
  svg.appendChild(seaDecor);

  // 작은 나침반(장식)
  const compass = svgEl("g", { class: "map-compass", transform: "translate(64 86)", "aria-hidden": "true" });
  compass.append(
    svgEl("circle", { cx: "0", cy: "0", r: "22", class: "map-compass__ring" }),
    svgEl("path", { d: "M0 -19 L5 0 L0 19 L-5 0 Z", class: "map-compass__needle" }),
    svgEl("path", { d: "M-15 0 H15 M0 -15 V15", class: "map-compass__line" }),
    svgEl("text", { x: "0", y: "-27", "text-anchor": "middle", class: "map-compass__label" }, "N"),
  );
  svg.appendChild(compass);

  for (const def of REGION_LIST) {
    const isCorrect = hasResult && correctSet.has(def.id);
    const isPicked = hasResult && pickedId === def.id;
    const isWrong = isPicked && !isCorrect;
    const classes = [
      "map-region",
      `map-region--${def.id}`,
      isCorrect ? "is-correct" : "",
      isWrong ? "is-wrong" : "",
      isPicked ? "is-picked" : "",
      hasResult && !isCorrect && !isWrong ? "is-muted" : "",
    ]
      .filter(Boolean)
      .join(" ");

    const labelParts = [def.name];
    if (isCorrect) labelParts.push("정답");
    if (isWrong) labelParts.push("선택한 오답");
    const ariaLabel = canSelect
      ? `${def.name} 지역 선택, ${regionPatternLabel(def.id)}`
      : `${labelParts.join(", ")} 지역`;

    const attrs: Record<string, unknown> = {
      class: classes,
      "data-region": def.id,
      ...(canSelect
        ? {
            role: "button",
            tabindex: "0",
            "aria-label": ariaLabel,
            onClick: () => onSelect?.(def.id),
            onKeyDown: (event: KeyboardEvent) => {
              if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                onSelect?.(def.id);
              }
            },
          }
        : { "aria-label": ariaLabel }),
    };

    const mapRegion = SK_MAP.regions[def.id];
    const group = svgEl("g", attrs);
    group.appendChild(svgEl("title", {}, `${def.name} — ${def.description}`));
    group.append(
      svgEl("path", { d: mapRegion.path, class: "region-base" }),
      svgEl("path", { d: mapRegion.path, class: "region-texture", fill: `url(#${patterns[def.pattern]})` }),
      svgEl("path", { d: mapRegion.path, class: "region-outline" }),
      svgEl(
        "text",
        {
          x: String(mapRegion.label.x),
          y: String(mapRegion.label.y),
          class: `map-label map-label--${def.id}`,
          "text-anchor": "middle",
        },
        def.name,
      ),
    );

    if (hasResult && (isCorrect || isWrong)) {
      const [offsetX, offsetY] = MARK_OFFSETS[def.id];
      const mark = svgEl("g", {
        class: `map-mark ${isCorrect ? "map-mark--correct" : "map-mark--wrong"}`,
        transform: `translate(${mapRegion.label.x + offsetX} ${mapRegion.label.y + offsetY})`,
        "aria-hidden": "true",
      });
      mark.appendChild(svgEl("circle", { cx: "0", cy: "0", r: "11", class: "map-mark__circle" }));
      if (isCorrect) {
        mark.appendChild(svgEl("path", { d: "M-4.8 0.6 L-1 4.4 L5.2 -3.7", class: "map-mark__glyph" }));
      } else {
        mark.appendChild(svgEl("path", { d: "M-3.8 -3.8 L3.8 3.8 M3.8 -3.8 L-3.8 3.8", class: "map-mark__glyph" }));
      }
      group.appendChild(mark);
    }
    svg.appendChild(group);
  }

  return h("div", { class: `map-shell map-shell--${mode}` }, svg as unknown as Node);
}
