import { describe, expect, it } from "vitest";
import {
  collect,
  entriesByPrimaryRegion,
  normalizeCollection,
  progressByRegion,
  totalProgress,
} from "../../src/domain/collection";
import { REGION_IDS } from "../../src/domain/types";
import { builtinPack } from "./helpers";

const entries = builtinPack.entries;

describe("collect", () => {
  it("처음 만난 말 조각을 더하고 원본 배열은 바꾸지 않는다", () => {
    const before: string[] = [];
    const after = collect(before, "jeju-01");
    expect(after).toEqual(["jeju-01"]);
    expect(before).toEqual([]);
  });

  it("이미 있는 말 조각은 중복해서 더하지 않는다", () => {
    const once = collect([], "jeju-01");
    const twice = collect(once, "jeju-01");
    expect(twice).toEqual(["jeju-01"]);
    expect(twice).not.toBe(once);
  });
});

describe("normalizeCollection", () => {
  it("문자열이 아닌 값·빈 값·중복을 걸러 낸다", () => {
    expect(normalizeCollection(["jeju-01", "jeju-01", "", 3, null, " gy eongsang-01 "])).toEqual([
      "jeju-01",
      " gy eongsang-01 ",
    ]);
    expect(normalizeCollection("not-an-array")).toEqual([]);
  });
});

describe("progressByRegion", () => {
  it("아무것도 모으지 않았을 때 권역별 0/10, 합계 60이다", () => {
    const progress = progressByRegion([], entries);
    for (const region of REGION_IDS) {
      expect(progress[region]).toEqual({ seen: 0, total: 10 });
    }
    expect(totalProgress([], entries)).toEqual({ seen: 0, total: 60 });
  });

  it("모은 표현을 대표 권역 칸에 센다", () => {
    const collection = ["jeju-01", "jeju-03", "gangwon-02", "capital-01"];
    const progress = progressByRegion(collection, entries);
    expect(progress.jeju).toEqual({ seen: 2, total: 10 });
    expect(progress.gangwon).toEqual({ seen: 1, total: 10 });
    expect(progress.capital).toEqual({ seen: 1, total: 10 });
    expect(progress.jeolla).toEqual({ seen: 0, total: 10 });
    expect(totalProgress(collection, entries)).toEqual({ seen: 4, total: 60 });
  });

  it("여러 지역에서 쓰는 표현은 대표 권역의 한 칸만 채운다", () => {
    // 무시(gyeongsang-10)는 경상·전라에서 쓰지만 대표 권역은 경상이다.
    const progress = progressByRegion(["gyeongsang-10"], entries);
    expect(progress.gyeongsang).toEqual({ seen: 1, total: 10 });
    expect(progress.jeolla).toEqual({ seen: 0, total: 10 });
    expect(totalProgress(["gyeongsang-10"], entries).seen).toBe(1);
  });

  it("알 수 없는 ID는 무시하고, 모든 항목을 모으면 권역별 10/10이 된다", () => {
    const withUnknown = progressByRegion(["unknown-id", "jeju-01"], entries);
    expect(withUnknown.jeju.seen).toBe(1);
    expect(totalProgress(["unknown-id", "jeju-01"], entries)).toEqual({ seen: 1, total: 60 });

    const allIds = entries.map((entry) => entry.id);
    const progress = progressByRegion(allIds, entries);
    for (const region of REGION_IDS) {
      expect(progress[region]).toEqual({ seen: 10, total: 10 });
    }
    expect(totalProgress(allIds, entries)).toEqual({ seen: 60, total: 60 });
  });

  it("초기화한 빈 배열은 0으로 돌아간다", () => {
    const before = progressByRegion(["jeju-01"], entries);
    expect(before.jeju.seen).toBe(1);
    expect(progressByRegion([], entries).jeju.seen).toBe(0);
  });
});

describe("entriesByPrimaryRegion", () => {
  it("대표 권역별 표현을 10개씩 돌려준다", () => {
    for (const region of REGION_IDS) {
      expect(entriesByPrimaryRegion(entries, region)).toHaveLength(10);
    }
    expect(entriesByPrimaryRegion(entries, "gyeongsang").some((entry) => entry.id === "gyeongsang-10")).toBe(true);
  });
});
