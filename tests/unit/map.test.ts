import { describe, expect, it } from "vitest";
import { SK_MAP } from "../../src/data/sk-map";
import { REGION_IDS } from "../../src/domain/types";

describe("대한민국 6권역 지도 데이터", () => {
  it("6개 권역 모두 SVG 경로와 라벨 위치를 가진다", () => {
    expect(Object.keys(SK_MAP.regions).sort()).toEqual([...REGION_IDS].sort());
    expect(SK_MAP.viewBox).toEqual({ width: 600, height: 660 });

    for (const region of REGION_IDS) {
      const shape = SK_MAP.regions[region];
      expect(shape.path.startsWith("M")).toBe(true);
      expect(shape.path.trim().endsWith("Z")).toBe(true);
      expect(shape.path.length).toBeGreaterThan(100);
      expect(shape.sphericalArea).toBeGreaterThan(0);
      expect(shape.label.x).toBeGreaterThan(30);
      expect(shape.label.x).toBeLessThan(SK_MAP.viewBox.width - 30);
      expect(shape.label.y).toBeGreaterThan(30);
      expect(shape.label.y).toBeLessThan(SK_MAP.viewBox.height - 30);
    }
  });

  it("권역마다 서로 다른 경로를 쓴다", () => {
    const paths = REGION_IDS.map((region) => SK_MAP.regions[region].path);
    expect(new Set(paths).size).toBe(REGION_IDS.length);
  });

  it("Natural Earth 퍼블릭 도메인 출처와 가공 지표를 담고 있다", () => {
    expect(SK_MAP.source.name).toContain("Natural Earth");
    expect(SK_MAP.source.license).toContain("Public domain");
    expect(SK_MAP.source.url).toContain("naturalearthdata.com");
    expect(SK_MAP.source.retrievedAt).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(SK_MAP.source.note).toContain("6개 권역");
    expect(SK_MAP.metrics.provinces).toBe(17);
    expect(SK_MAP.metrics.keptProvinceFeatures).toBe(17);
    expect(SK_MAP.metrics.svgPointCount).toBeGreaterThan(500);
    expect(SK_MAP.metrics.droppedPolygons).toBeGreaterThan(0);
  });

  it("면적은 제주가 가장 작고 경상이 가장 넓다", () => {
    const sorted = [...REGION_IDS].sort(
      (a, b) => SK_MAP.regions[a].sphericalArea - SK_MAP.regions[b].sphericalArea,
    );
    expect(sorted[0]).toBe("jeju");
    expect(sorted[sorted.length - 1]).toBe("gyeongsang");
  });
});
