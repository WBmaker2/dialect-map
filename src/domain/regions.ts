import { REGION_IDS, type RegionId } from "./types";

export type RegionDef = {
  id: RegionId;
  name: string;
  colorName: string;
  pattern: "wave" | "mountain" | "dot" | "stripe" | "diagonal" | "island";
  patternName: string;
  description: string;
};

/**
 * 학습용 6권역. 실제 행정 경계나 방언 분포의 정확한 경계가 아니다.
 * 지도 모양과 라벨 위치는 Natural Earth 공개 데이터로 만든 src/data/sk-map.json에 있다.
 */
export const REGIONS: Record<RegionId, RegionDef> = {
  capital: {
    id: "capital",
    name: "수도권",
    colorName: "파랑",
    pattern: "wave",
    patternName: "물결",
    description: "서울특별시·인천광역시·경기도가 있는 북서쪽 권역",
  },
  gangwon: {
    id: "gangwon",
    name: "강원",
    colorName: "초록",
    pattern: "mountain",
    patternName: "산",
    description: "산줄기와 동해 바다가 이어진 북동쪽 권역",
  },
  chungcheong: {
    id: "chungcheong",
    name: "충청",
    colorName: "노랑",
    pattern: "dot",
    patternName: "점",
    description: "충청북도·충청남도·대전광역시·세종특별자치시가 있는 가운데 권역",
  },
  jeolla: {
    id: "jeolla",
    name: "전라",
    colorName: "주황",
    pattern: "stripe",
    patternName: "줄무늬",
    description: "전북특별자치도·전라남도·광주광역시가 있는 서남쪽 권역",
  },
  gyeongsang: {
    id: "gyeongsang",
    name: "경상",
    colorName: "빨강",
    pattern: "diagonal",
    patternName: "대각선",
    description: "경상북도·경상남도·부산·대구·울산이 있는 동남쪽 권역",
  },
  jeju: {
    id: "jeju",
    name: "제주",
    colorName: "보라",
    pattern: "island",
    patternName: "섬",
    description: "남쪽 바다에 떠 있는 제주특별자치도 권역",
  },
};

export const REGION_LIST: RegionDef[] = REGION_IDS.map((id) => REGIONS[id]);

export function regionName(id: RegionId): string {
  return REGIONS[id].name;
}

export function regionPatternLabel(id: RegionId): string {
  return `${REGIONS[id].colorName} ${REGIONS[id].patternName} 무늬`;
}

export function regionLabelList(ids: RegionId[]): string {
  return ids.map((id) => REGIONS[id].name).join("·");
}

export const MAP_NOTICE = "지도는 학습용으로 단순화한 6권역 지도예요. 실제 행정 경계나 방언 분포와 다를 수 있어요.";
