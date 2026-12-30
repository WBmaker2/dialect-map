import { REGION_IDS, type RegionId } from "./types";

export type RegionDef = {
  id: RegionId;
  name: string;
  colorName: string;
  pattern: "wave" | "mountain" | "dot" | "stripe" | "diagonal" | "island";
  patternName: string;
  description: string;
  label: { x: number; y: number };
  shape: string;
};

/**
 * 학습용으로 단순화한 6권역. 실제 행정 경계나 방언 분포의 정확한 경계가 아니다.
 * 지도 좌표는 viewBox 0 0 600 540 기준.
 */
export const REGIONS: Record<RegionId, RegionDef> = {
  capital: {
    id: "capital",
    name: "수도권",
    colorName: "파랑",
    pattern: "wave",
    patternName: "물결",
    description: "서울과 경기도, 인천이 있는 북서쪽 권역",
    label: { x: 226, y: 124 },
    shape: "M150 112 C158 82 190 61 231 57 C264 54 296 62 314 80 L326 122 C312 144 303 163 290 178 C259 190 219 188 184 176 C160 162 148 138 150 112 Z",
  },
  gangwon: {
    id: "gangwon",
    name: "강원",
    colorName: "초록",
    pattern: "mountain",
    patternName: "산",
    description: "산줄기와 동해 바다가 이어진 북동쪽 권역",
    label: { x: 380, y: 126 },
    shape: "M318 78 C353 66 396 70 430 92 C460 112 480 146 486 180 C477 201 454 213 428 217 C397 222 364 210 336 190 C328 178 320 158 317 140 C310 120 310 96 318 78 Z",
  },
  chungcheong: {
    id: "chungcheong",
    name: "충청",
    colorName: "노랑",
    pattern: "dot",
    patternName: "점",
    description: "한반도 가운데에 자리한 권역",
    label: { x: 262, y: 244 },
    shape: "M182 180 C216 193 254 193 290 180 C320 172 344 175 364 190 C371 214 365 242 350 264 C328 284 306 300 278 308 C246 306 216 294 190 274 C168 252 164 214 182 180 Z",
  },
  jeolla: {
    id: "jeolla",
    name: "전라",
    colorName: "주황",
    pattern: "stripe",
    patternName: "줄무늬",
    description: "서남쪽 바다와 들판이 만나는 권역",
    label: { x: 240, y: 360 },
    shape: "M190 273 C220 294 252 306 284 308 C304 309 322 304 340 314 C353 334 360 358 356 381 C350 405 326 424 296 436 C262 445 226 440 193 423 C160 405 139 374 134 345 C144 314 164 290 190 273 Z",
  },
  gyeongsang: {
    id: "gyeongsang",
    name: "경상",
    colorName: "빨강",
    pattern: "diagonal",
    patternName: "대각선",
    description: "동남쪽 바다를 마주한 권역",
    label: { x: 408, y: 290 },
    shape: "M363 192 C390 196 416 210 436 218 C463 239 490 269 508 306 C512 334 502 363 482 386 C453 402 417 405 383 395 C357 386 337 369 326 347 C322 333 330 315 340 314 C330 300 330 284 342 270 C352 254 366 238 371 216 C370 207 365 199 363 192 Z",
  },
  jeju: {
    id: "jeju",
    name: "제주",
    colorName: "보라",
    pattern: "island",
    patternName: "섬",
    description: "남쪽 바다에 떠 있는 섬 권역",
    label: { x: 282, y: 492 },
    shape: "M206 484 C225 465 257 458 288 460 C318 462 344 472 355 488 C343 504 314 514 282 514 C250 514 221 504 206 484 Z",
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
