// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  buildWorksheetSheets,
  worksheetSummary,
} from "../../src/ui/print";
import { buildGuideContent } from "../../src/ui/guide";

describe("모둠 활동지 인쇄", () => {
  it("A4 2쪽 활동지를 만들고 1쪽에 6권역 진행표·기록 칸을 담는다", () => {
    const sheets = buildWorksheetSheets({ sampleNotice: "예시 데이터 · 검수 전" });
    expect(sheets).toHaveLength(2);
    expect(sheets.map((sheet) => sheet.getAttribute("aria-label"))).toEqual(["모둠 활동지 1쪽", "모둠 활동지 2쪽"]);

    const first = sheets[0]!;
    expect(first.classList.contains("print-sheet--worksheet")).toBe(true);
    expect(first.querySelectorAll(".ws-table tbody tr")).toHaveLength(6);
    expect([...first.querySelectorAll(".ws-region-cell strong")].map((node) => node.textContent)).toEqual([
      "수도권",
      "강원",
      "충청",
      "전라",
      "경상",
      "제주",
    ]);
    expect(first.querySelectorAll(".ws-section")).toHaveLength(3);
    expect(first.querySelector(".ws-foot")?.textContent).toContain("예시 데이터 · 검수 전");
    expect(first.querySelector(".ws-foot")?.textContent).toContain("1 / 2");
    // 1쪽 빈 기록 줄: 새로 알게 된 점 4줄 + 더 궁금한 점 3줄
    expect(first.querySelectorAll(".ws-line")).toHaveLength(7);
  });

  it("2쪽에 토론 질문 3개·존중 약속 3개·오늘의 한 줄을 담는다", () => {
    const sheets = buildWorksheetSheets();
    const second = sheets[1]!;
    expect(second.querySelectorAll(".ws-discussion")).toHaveLength(3);
    expect(second.querySelectorAll(".ws-discussion .ws-line")).toHaveLength(6);
    expect(second.querySelectorAll(".ws-promises li")).toHaveLength(3);
    expect(second.querySelectorAll(".ws-section")).toHaveLength(3);
    expect(second.querySelectorAll(".ws-line")).toHaveLength(8);
    expect(second.querySelector(".ws-foot")?.textContent).toContain("2 / 2");
    // 안내 문구가 없으면 기본 존중 문구를 쓴다.
    expect(second.textContent).not.toContain("undefined");
    expect(sheets[0]!.textContent).not.toContain("undefined");
  });

  it("활동지 요약은 예시 데이터 여부에 따라 안내를 덧붙인다", () => {
    expect(worksheetSummary(true)).toContain("A4 2장");
    expect(worksheetSummary(true)).toContain("예시 데이터 안내 포함");
    expect(worksheetSummary(false)).toContain("A4 2장");
    expect(worksheetSummary(false)).not.toContain("예시 데이터");
  });
});

describe("수업 가이드 흐름", () => {
  it("40분 흐름과 10~15분 짧은 활동 흐름, 토론 질문·존중 약속을 함께 보여 준다", () => {
    const guide = buildGuideContent();
    const text = guide.textContent ?? "";
    expect(text).toContain("40분 수업 흐름");
    expect(text).toContain("10~15분 짧은 활동 흐름");
    expect(text).toContain("오늘의 방언");
    expect(text).toContain("지도 퀴즈 3~5문제");
    expect(guide.querySelectorAll(".lesson-flow").length).toBe(2);
    expect(guide.querySelectorAll(".discussion-list li")).toHaveLength(5);
    expect(guide.querySelectorAll(".promise-list li")).toHaveLength(3);
    expect(guide.textContent).toContain("발표 모드");
  });
});
