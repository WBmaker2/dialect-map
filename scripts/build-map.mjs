#!/usr/bin/env node
/**
 * 대한민국 6권역 학습용 SVG 지도 생성 스크립트.
 *
 * 입력: scripts/map-data/ne_10m_admin_1_kor.geojson
 *   Natural Earth 1:10m Admin 1 – States, Provinces (Public Domain)에서
 *   대한민국 17개 행정구역만 추출한 파일.
 *
 * 처리:
 *   1) 멀리 떨어지거나 너무 작은 섬을 덜어 낸다(학습용 단순화).
 *   2) 17개 행정구역을 설계 문서의 6개 권역으로 묶는다.
 *   3) TopoJSON 토폴로지에서 권역별로 인접 경계를 합치고(merge) 단순화한다.
 *   4) Mercator 투영으로 600×660 SVG 좌표계의 path 문자열과 라벨 위치를 만든다.
 *
 * 출력: src/data/sk-map.json
 * 실행: npm run build:map
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { geoArea, geoContains, geoMercator, geoPath } from "d3-geo";
import { topology } from "topojson-server";
import { merge } from "topojson-client";
import { presimplify, simplify, sphericalTriangleArea } from "topojson-simplify";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const INPUT = resolve(root, "scripts/map-data/ne_10m_admin_1_kor.geojson");
const OUTPUT = resolve(root, "src/data/sk-map.json");

const VIEW_W = 600;
const VIEW_H = 660;
const FIT_EXTENT = [
  [92, 34],
  [508, 626],
];

/** 학습용 지도에서 뺄 정도로 멀리 있거나 작은 섬을 거르는 기준 */
const CORE = { west: 125.3, east: 129.9, south: 33.0, north: 38.8 };
const MIN_POLYGON_AREA = 0.0025; // 경위도 도(degree) 사각형 근사 면적. 약 25km² 이상 섬 유지
const MIN_WEIGHT = 1.4e-7; // sphericalTriangleArea 기준 단순화 강도

const REGION_BY_ISO = {
  "KR-11": "capital", // 서울특별시
  "KR-28": "capital", // 인천광역시
  "KR-41": "capital", // 경기도
  "KR-42": "gangwon", // 강원특별자치도
  "KR-43": "chungcheong", // 충청북도
  "KR-44": "chungcheong", // 충청남도
  "KR-30": "chungcheong", // 대전광역시
  "KR-50": "chungcheong", // 세종특별자치시
  "KR-45": "jeolla", // 전북특별자치도
  "KR-46": "jeolla", // 전라남도
  "KR-29": "jeolla", // 광주광역시
  "KR-47": "gyeongsang", // 경상북도
  "KR-48": "gyeongsang", // 경상남도
  "KR-26": "gyeongsang", // 부산광역시
  "KR-27": "gyeongsang", // 대구광역시
  "KR-31": "gyeongsang", // 울산광역시
  "KR-49": "jeju", // 제주특별자치도
};

const REGION_IDS = ["capital", "gangwon", "chungcheong", "jeolla", "gyeongsang", "jeju"];

/**
 * 라벨은 실제 지리 좌표(경도, 위도)로 정한다. 각 권역 안에 들어가는지 확인한다.
 * 지도가 작아졌을 때 글자가 서로 겹치지 않도록 서로 떨어진 위치를 골랐다.
 */
const LABEL_ANCHORS = {
  capital: [127.19, 37.36],
  gangwon: [128.38, 37.72],
  chungcheong: [127.38, 36.52],
  jeolla: [126.98, 35.12],
  gyeongsang: [128.42, 35.82],
  jeju: [126.54, 33.36],
};

function polygonBounds(polygon) {
  let minLon = Infinity;
  let maxLon = -Infinity;
  let minLat = Infinity;
  let maxLat = -Infinity;
  for (const [lon, lat] of polygon[0]) {
    if (lon < minLon) minLon = lon;
    if (lon > maxLon) maxLon = lon;
    if (lat < minLat) minLat = lat;
    if (lat > maxLat) maxLat = lat;
  }
  return { minLon, maxLon, minLat, maxLat };
}

function keepPolygon(polygon) {
  const b = polygonBounds(polygon);
  const cx = (b.minLon + b.maxLon) / 2;
  const cy = (b.minLat + b.maxLat) / 2;
  const area = (b.maxLon - b.minLon) * (b.maxLat - b.minLat);
  const inCore = cx >= CORE.west && cx <= CORE.east && cy >= CORE.south && cy <= CORE.north;
  return inCore && area >= MIN_POLYGON_AREA;
}

function roundCoord(value) {
  return Math.round(value * 1000) / 1000;
}

function loadProvinceFeatures() {
  const source = JSON.parse(readFileSync(INPUT, "utf8"));
  const features = [];
  let dropped = 0;
  for (const feature of source.features) {
    const { iso_3166_2: iso, name } = feature.properties;
    const region = REGION_BY_ISO[iso];
    if (!region) throw new Error(`권역 매핑이 없는 행정구역: ${iso} ${name}`);
    const polygons = feature.geometry.type === "Polygon" ? [feature.geometry.coordinates] : feature.geometry.coordinates;
    const kept = polygons.filter(keepPolygon);
    dropped += polygons.length - kept.length;
    if (kept.length === 0) continue;
    features.push({
      type: "Feature",
      properties: { region, iso, name },
      geometry: { type: "MultiPolygon", coordinates: kept },
    });
  }
  return { features, total: source.features.length, dropped };
}

function main() {
  const { features, total, dropped } = loadProvinceFeatures();

  // 17개 행정구역을 하나의 토폴로지로 만들어 인접 경계가 같은 방식으로 단순화되게 한다.
  const topo = topology({ provinces: { type: "FeatureCollection", features } }, 1e5);
  const presimplified = presimplify(topo, sphericalTriangleArea);
  const simplified = simplify(presimplified, MIN_WEIGHT);

  const regionFeatures = {};
  const regionGeometries = {};
  for (const region of REGION_IDS) {
    const geometries = simplified.objects.provinces.geometries.filter((geometry) => geometry.properties.region === region);
    if (geometries.length === 0) throw new Error(`권역에 속한 행정구역이 없습니다: ${region}`);
    const merged = merge(simplified, geometries);
    const feature = { type: "Feature", properties: { region }, geometry: merged };
    regionFeatures[region] = feature;
    regionGeometries[region] = merged;
  }

  const mergedCollection = {
    type: "FeatureCollection",
    features: REGION_IDS.map((region) => regionFeatures[region]),
  };
  const projection = geoMercator().fitExtent(FIT_EXTENT, mergedCollection);
  const path = geoPath(projection).digits(1);

  const regions = {};
  let totalPointCount = 0;
  for (const region of REGION_IDS) {
    const feature = regionFeatures[region];
    const pathString = path(feature);
    if (!pathString) throw new Error(`권역 path 생성 실패: ${region}`);
    totalPointCount += (pathString.match(/[ML]/g) ?? []).length;
    const [lon, lat] = LABEL_ANCHORS[region];
    const [x, y] = projection([lon, lat]);
    const labelInside = geoContains(feature, [lon, lat]);
    if (!labelInside) console.warn(`⚠️ ${region} 라벨 기준점이 권역 밖에 있습니다: ${lon}, ${lat}`);
    // 라벨 글자 상자(29px 기준 3글자 폭 ≈ 80, 2글자 폭 ≈ 54, 높이 ≈ 26)의 네 모서리가 권역 안에 있는지 살핀다.
    const halfW = region === "capital" ? 40 : 32;
    const halfH = 13;
    const corners = [
      [x - halfW, y - halfH],
      [x + halfW, y - halfH],
      [x - halfW, y + halfH],
      [x + halfW, y + halfH],
    ];
    const cornersInside = corners.every((point) => geoContains(feature, projection.invert(point)));
    if (region !== "jeju" && !cornersInside) {
      console.warn(`⚠️ ${region} 라벨 상자 모서리가 권역 밖으로 나갑니다. 기준점을 조정하세요. (${lon}, ${lat})`);
    }
    const area = geoArea(feature);
    regions[region] = {
      path: pathString,
      label: { x: roundCoord(x), y: roundCoord(y) },
      labelAnchor: { lon, lat },
      sphericalArea: area,
    };
    console.log(`${region.padEnd(12)} path ${String(pathString.length).padStart(5)}자 · 라벨 (${roundCoord(x)}, ${roundCoord(y)}) · 상자 ${cornersInside ? "안" : "밖"} · 면적 ${(area * 6371 * 6371).toFixed(0)}km²`);
  }

  const source = JSON.parse(readFileSync(INPUT, "utf8"));
  const output = {
    source: {
      name: "Natural Earth 1:10m Admin 1 – States, Provinces",
      url: "https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/",
      repository: "https://github.com/nvkelso/natural-earth-vector",
      license: "Public domain (Natural Earth Terms of Use)",
      retrievedAt: source.metadata.retrievedAt,
      note: "대한민국 17개 행정구역을 6개 권역으로 묶고, 학습용으로 단순화한 지도입니다. 실제 행정 경계와 다를 수 있습니다.",
    },
    viewBox: { width: VIEW_W, height: VIEW_H },
    regions,
    metrics: {
      provinces: total,
      droppedPolygons: dropped,
      keptProvinceFeatures: features.length,
      minPolygonArea: MIN_POLYGON_AREA,
      simplifyWeight: MIN_WEIGHT,
      svgPointCount: totalPointCount,
    },
  };
  writeFileSync(OUTPUT, JSON.stringify(output, null, 2) + "\n");
  console.log(`\n✅ ${OUTPUT}`);
  console.log(`   행정구역 ${total}개 · 제외한 작은/먼 섬 ${dropped}개 · SVG 좌표 ${totalPointCount}개 · ${JSON.stringify(output.metrics)}`);
}

main();
