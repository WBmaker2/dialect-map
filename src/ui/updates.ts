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
      {
        heading: "배움의 깊이",
        items: [
          "퀴즈 설정에 ‘힌트 없이 도전하기’를 더했습니다. 지도·예문 문제의 힌트를 처음에는 숨기고, 필요할 때 문제 카드의 ‘힌트 보기’로 열어요.",
          "같은 뜻, 다른 지역 말을 8개 묶음으로 나란히 보는 비교 카드와 4문제 비교 퀴즈를 만들었습니다.",
          "틀린 문제의 표현을 이 기기에만 모으는 ‘다시 볼 말’을 만들었습니다. 낱개로 빼기·전체 비우기·그 말로 문제 풀기를 할 수 있어요.",
          "지역 말과 표준어 12쌍(24장)을 뒤집어 맞히는 짝짓기 퍼즐을 만들었습니다. 타이머 없이 뒤집은 횟수와 찾은 짝만 보여 주고 저장하지 않아요.",
        ],
      },
      {
        heading: "교사 도구",
        items: [
          "JSON 없이 화면에서 팩 정보·여러 출처·표현을 넣어 교사 팩을 만드는 제작 마법사를 만들었습니다.",
          "표현마다 동의받은 mp3·ogg 음원(3초 이하·30KB 이하)을 붙이고 화자 표기·라이선스를 적을 수 있어요. 붙인 음원은 팩 JSON에 함께 담겨 다른 기기에서도 오프라인으로 재생됩니다.",
          "팩 가져오기 오류의 word·reviewers·acceptedRegions 같은 필드 이름을 ‘지역 말·검토자·주로 쓰는 지역’처럼 쉬운 말로 바꿔 보여 줍니다.",
          "오늘의 방언 → 날짜 시드 지도 문제 3개 → 토론 질문·존중 약속 순서로 넘기는 수업 발표 모드(전체 화면·←/→ 키)를 만들었습니다.",
          "설정에서 도감·다시 볼 말·설정·교사 팩을 JSON으로 백업하고, 검증과 2차 확인을 거쳐 복원할 수 있습니다. 맞힌 개수와 진행 중인 퀴즈는 백업하지 않아요.",
          "수업 가이드에 10~15분 짧은 활동 흐름을 더하고, 6권역 진행표·기록·토론·존중 약속을 담은 A4 2쪽 모둠 활동지를 인쇄할 수 있게 했습니다.",
        ],
      },
      {
        heading: "지도·업데이트",
        items: [
          "홈·퀴즈·해설의 지도에서 ‘지도 자세히 보기’를 열어 6권역 행정구역 안내와 권역별 확대 보기, 생략한 섬 안내를 볼 수 있습니다.",
          "새 버전이 준비되면 ‘새 버전이 준비됐어요’ 안내가 뜨고, ‘새로고침’을 누를 때만 새 버전으로 바뀝니다.",
        ],
      },
      {
        heading: "검증과 준비",
        items: [
          "내장 팩 검증기가 60개(권역별 10개)와 120개(권역별 20개)를 모두 받도록 준비했습니다. 실제 120개 데이터는 사람 검수 뒤에 넣습니다.",
          "교사 팩 파일은 2MB까지, 음원 1개는 30KB까지 허용하며, data URL 음원 재생을 위해 빌드 CSP의 media-src에 data:를 허용했습니다.",
          "단위 테스트 131개와 Playwright E2E 명세 19개를 두었고, ego-browser로 새 화면·음원 붙이기·백업·활동지 인쇄·320px·다크 테마·오프라인·서비스 워커 업데이트를 점검했습니다.",
          "내장 60개 표현은 계속 예시 데이터이며, 사람 검수·실제 음원 녹음·교실 파일럿은 완료된 것으로 표시하지 않았습니다.",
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
