import mapJson from "./sk-map.json";
import type { RegionId } from "../domain/types";

export type SkMapRegionShape = {
  path: string;
  label: { x: number; y: number };
  labelAnchor: { lon: number; lat: number };
  sphericalArea: number;
};

export type SkMapData = {
  source: {
    name: string;
    url: string;
    repository: string;
    license: string;
    retrievedAt: string;
    note: string;
  };
  viewBox: { width: number; height: number };
  regions: Record<RegionId, SkMapRegionShape>;
  metrics: {
    provinces: number;
    droppedPolygons: number;
    keptProvinceFeatures: number;
    minPolygonArea: number;
    simplifyWeight: number;
    svgPointCount: number;
  };
};

/**
 * Natural Earth 1:10m Admin 1(퍼블릭 도메인)을 6권역으로 묶어 단순화한 학습용 지도.
 * scripts/build-map.mjs로 다시 만들 수 있다.
 */
export const SK_MAP = mapJson as unknown as SkMapData;
