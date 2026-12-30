import { REGION_LIST, MAP_NOTICE } from "../domain/regions";
import type { RegionId } from "../domain/types";
import { SK_MAP } from "../data/sk-map";
import { h, icon, iconSpan } from "./dom";
import { createDialectMap } from "./map";
import { dialogHeader, nextDialogId, showDialog } from "./overlay";

const ADMIN_DISTRICTS: Record<RegionId, string> = {
  capital: "서울특별시 · 인천광역시 · 경기도",
  gangwon: "강원특별자치도",
  chungcheong: "충청북도 · 충청남도 · 대전광역시 · 세종특별자치시",
  jeolla: "전북특별자치도 · 전라남도 · 광주광역시",
  gyeongsang: "경상북도 · 경상남도 · 부산광역시 · 대구광역시 · 울산광역시",
  jeju: "제주특별자치도",
};

const FULL_VIEW = { x: 0, y: 0, width: SK_MAP.viewBox.width, height: SK_MAP.viewBox.height };
const ZOOM_VIEW = { width: 330, height: 363 };

/**
 * 지도 자세히 보기 대화상자.
 * 큰 지도와 6권역의 행정구역 설명을 보여 주고, 권역을 고르면 그 권역을 크게 확대한다.
 */
export function openMapDetailsDialog(): void {
  const titleId = nextDialogId("map-details-title");
  let mapSvg: SVGSVGElement | null = null;
  let activeRegion: RegionId | null = null;
  const regionButtons = new Map<RegionId, HTMLButtonElement>();
  const regionItems = new Map<RegionId, HTMLElement>();

  const zoomStatus = h(
    "p",
    { class: "map-details__zoom-status", role: "status", "aria-live": "polite" },
    "전체 지도를 보고 있어요.",
  );
  const fullButton = h(
    "button",
    {
      type: "button",
      class: "btn btn-secondary btn-sm",
      disabled: true,
      onClick: () => setZoom(null),
    },
    iconSpan("zoomOut", "btn-icon"),
    "전체 지도 보기",
  );

  function setZoom(regionId: RegionId | null): void {
    activeRegion = regionId;
    if (mapSvg) {
      if (!regionId) {
        mapSvg.setAttribute("viewBox", `${FULL_VIEW.x} ${FULL_VIEW.y} ${FULL_VIEW.width} ${FULL_VIEW.height}`);
      } else {
        const label = SK_MAP.regions[regionId].label;
        const x = Math.max(FULL_VIEW.x, Math.min(FULL_VIEW.width - ZOOM_VIEW.width, label.x - ZOOM_VIEW.width / 2));
        const y = Math.max(FULL_VIEW.y, Math.min(FULL_VIEW.height - ZOOM_VIEW.height, label.y - ZOOM_VIEW.height / 2));
        mapSvg.setAttribute("viewBox", `${x.toFixed(1)} ${y.toFixed(1)} ${ZOOM_VIEW.width} ${ZOOM_VIEW.height}`);
      }
    }
    for (const [id, button] of regionButtons) {
      const isActive = id === regionId;
      button.setAttribute("aria-pressed", String(isActive));
      button.classList.toggle("is-active", isActive);
    }
    for (const [id, item] of regionItems) item.classList.toggle("is-active", id === regionId);
    fullButton.disabled = regionId === null;
    const active = regionId ? REGION_LIST.find((region) => region.id === regionId) : null;
    zoomStatus.textContent = active
      ? `${active.name} 권역을 크게 보고 있어요. ‘전체 지도 보기’로 돌아갈 수 있어요.`
      : "전체 지도를 보고 있어요. 권역 목록에서 ‘크게 보기’를 누르면 그 권역을 확대해요.";
  }

  const mapEl = createDialectMap({ interactive: false, mode: "explain" });
  mapSvg = mapEl.querySelector<SVGSVGElement>("svg.dialect-map");
  if (mapSvg) {
    mapSvg.setAttribute("aria-label", "대한민국 6권역 지도. 오른쪽 권역 목록에서 권역을 골라 크게 볼 수 있어요.");
  }

  showDialog({
    className: "dialog--map-details",
    labelledBy: titleId,
    build: (close) => [
      dialogHeader("6권역 지도 자세히 보기", close, {
        eyebrow: "학습용 지도",
        titleId,
        closeLabel: "지도 자세히 보기 닫기",
      }),
      h(
        "div",
        { class: "dialog__body map-details__body" },
        h(
          "div",
          { class: "map-details__map", role: "group", "aria-label": "대한민국 6권역 지도" },
          mapEl,
        ),
        h(
          "div",
          { class: "map-details__toolbar" },
          fullButton,
          zoomStatus,
        ),
        h("p", { class: "inline-note" }, iconSpan("info", "inline-note__icon"), MAP_NOTICE),
        h(
          "ul",
          { class: "map-details__list" },
          ...REGION_LIST.map((region) => {
            const button = h(
              "button",
              {
                type: "button",
                class: "btn btn-secondary btn-sm map-details__zoom-btn",
                "aria-pressed": "false",
                "aria-label": `${region.name} 권역 크게 보기`,
                onClick: () => setZoom(activeRegion === region.id ? null : region.id),
              },
              iconSpan("zoomIn", "btn-icon"),
              "크게 보기",
            );
            regionButtons.set(region.id, button);
            const item = h(
              "li",
              { class: `map-details__item region-accent--${region.id}` },
              h(
                "div",
                { class: "map-details__item-head" },
                h(
                  "span",
                  { class: "map-details__item-name" },
                  h("span", { class: `pattern-dot pattern-dot--${region.id} pattern-dot--${region.pattern}`, "aria-hidden": "true" }),
                  h("strong", {}, region.name),
                ),
                button,
              ),
              h("p", { class: "map-details__districts" }, ADMIN_DISTRICTS[region.id]),
              h("p", {}, region.description),
              h("p", { class: "map-details__style" }, `${region.colorName} · ${region.patternName} 무늬`),
            );
            regionItems.set(region.id, item);
            return item;
          }),
        ),
        h(
          "div",
          { class: "map-details__source" },
          h(
            "p",
            {},
            `지도 데이터: ${SK_MAP.source.name} (${SK_MAP.source.license}, ${SK_MAP.source.retrievedAt} 확인). 대한민국 17개 행정구역을 6개 권역으로 묶어 단순화했어요.`,
          ),
          h(
            "p",
            {},
            `멀리 떨어지거나 작은 섬 ${SK_MAP.metrics.droppedPolygons}개 폴리곤(백령도 등 서해 끝의 섬, 가거도, 울릉도 등)은 학습용으로 생략했어요.`,
          ),
          h(
            "p",
            {},
            h(
              "a",
              {
                class: "source-link",
                href: SK_MAP.source.url,
                target: "_blank",
                rel: "noopener noreferrer",
                "aria-label": "Natural Earth 지도 데이터 자료 보기(새 창)",
              },
              "Natural Earth 지도 데이터",
              icon("external", "icon-xs"),
            ),
          ),
        ),
      ),
    ],
  });
}

/** 지도 아래에 두는 ‘지도 자세히 보기’ 버튼. */
export function mapDetailsButton(label = "지도 자세히 보기", className = ""): HTMLButtonElement {
  return h(
    "button",
    {
      type: "button",
      class: `link-btn map-details-button ${className}`.trim(),
      onClick: () => openMapDetailsDialog(),
    },
    iconSpan("map", "map-details-button__icon"),
    label,
  );
}

export { ADMIN_DISTRICTS };
