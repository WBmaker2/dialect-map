import { h } from "./dom";
import { dialogHeader, nextDialogId, showDialog } from "./overlay";

type UpdateGroup = {
  heading: string;
  items: string[];
};

type UpdateDay = {
  date: string;
  title: string;
  groups: UpdateGroup[];
};

/**
 * docs/UPDATELOG.md를 바탕으로 한 업데이트 내역.
 * 처음 날짜부터 지금까지 순서대로 보여 준다. 내용을 바꿀 때는 UPDATELOG.md와 함께 고친다.
 */
const UPDATES: UpdateDay[] = [
  {
    date: "2026-12-30",
    title: "설계 초안에서 첫 구현까지",
    groups: [
      {
        heading: "설계 문서 초안",
        items: [
          "6권역 표현 카드·출처/검수 스키마, 지도 퀴즈 3종, 말 조각 도감, 교사 팩·말 카드 인쇄 흐름을 정리했습니다.",
        ],
      },
      {
        heading: "앱 구현",
        items: [
          "날짜 시드 오늘의 방언, 3가지 퀴즈 모드(지도·뜻·예문)와 섞어서 모드, 단일 문제, 해설 카드, 틀린 표현 다시 보기를 만들었습니다.",
          "6권역 60칸 말 조각 도감과 검색·필터가 있는 말 사전을 만들었습니다.",
          "수업 가이드, 교사 팩 JSON 가져오기·내보내기, A4 4장/페이지 말 카드 인쇄를 만들었습니다.",
          "설정(글자 크기·테마·모션 줄이기·검수 정보·데이터 초기화), 클릭할 때만 재생되는 오디오, 오프라인에서 동작하는 PWA를 넣었습니다.",
          "키보드 지도 선택, 해설 제목으로 포커스 이동, 320px 대응, 다크 테마, 모션 줄이기를 적용했습니다.",
        ],
      },
      {
        heading: "지도 다시 그리기",
        items: [
          "손으로 그린 권역 모양을 Natural Earth의 1:10m 행정구역 데이터(퍼블릭 도메인)로 다시 그렸습니다. 대한민국 17개 행정구역을 6개 권역으로 묶고, 제주와 주요 섬을 남긴 채 단순화했습니다.",
          "권역 이름과 정답 표시가 지도 안에 자연스럽게 들어가도록 라벨과 표시 위치를 조정했고, 설정의 출처 안내에 지도 데이터 출처를 밝혔습니다.",
        ],
      },
      {
        heading: "콘텐츠와 안내",
        items: [
          "내장 60개 표현은 지역 화자·국어 교사 검수 전 예시 데이터로 넣었고, 화면·인쇄물마다 예시 데이터 배지를 표시했습니다.",
          "콘텐츠 조사·검수·음원 동의·예시 팩 교체 절차를 docs/DATA_GUIDE.md에 정리했습니다.",
        ],
      },
      {
        heading: "검증",
        items: [
          "단위 테스트 84개, 콘텐츠 검증, 빌드, 실제 브라우저 점검(키보드·오프라인·인쇄·320px·다크 테마·오디오)을 마쳤습니다.",
        ],
      },
      {
        heading: "배포",
        items: [
          "GitHub Pages 자동 배포를 더해 https://wbmaker2.github.io/dialect-map/ 에 공개했습니다.",
          "내장 표현은 예시 데이터 배지를 표시한 채 공개하며, 사람 검수와 음원 녹음은 다음 데이터 작업으로 남겨 두었습니다.",
        ],
      },
    ],
  },
];

export function buildUpdatesContent(): HTMLElement {
  return h(
    "div",
    { class: "updates-content" },
    h(
      "p",
      { class: "inline-note" },
      "처음 설계 초안을 만든 날부터 지금까지, 어떤 기능이 어떻게 더해졌는지 날짜별로 정리했어요.",
    ),
    h(
      "ol",
      { class: "updates-timeline" },
      ...UPDATES.map((day) =>
        h(
          "li",
          { class: "update-day" },
          h(
            "div",
            { class: "update-day__head" },
            h("time", { class: "update-day__date", datetime: day.date }, day.date),
            h("h3", { class: "update-day__title" }, day.title),
          ),
          ...day.groups.map((group) =>
            h(
              "section",
              { class: "update-group" },
              h("h4", {}, group.heading),
              h("ul", {}, ...group.items.map((item) => h("li", {}, item))),
            ),
          ),
        ),
      ),
    ),
    h(
      "p",
      { class: "updates-footnote" },
      "자세한 기록은 프로젝트의 docs/UPDATELOG.md에 있어요.",
    ),
  );
}

export function openUpdatesDialog(): void {
  const titleId = nextDialogId("updates-title");
  showDialog({
    className: "dialog--updates",
    labelledBy: titleId,
    build: (close) => [
      dialogHeader("업데이트 내역", close, {
        eyebrow: "방언 지도",
        titleId,
        closeLabel: "업데이트 내역 닫기",
      }),
      h("div", { class: "dialog__body updates-dialog__body" }, buildUpdatesContent()),
    ],
  });
}
