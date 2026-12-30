# 방언 지도 — 말의 고향 찾기

지역 말을 보고, 지도에서 고향을 찾고, 뜻과 예문을 맞히며, **말 조각 도감**을 모으는 정적 웹 앱(PWA)입니다.
계정·서버·AI·외부 요청 없이 브라우저에서만 동작하고, 한 번 방문하면 오프라인에서도 텍스트 활동을 할 수 있습니다.

- **배포 주소**: https://wbmaker2.github.io/dialect-map/
- 설계 문서: [`docs/design/dialect-map.md`](docs/design/dialect-map.md)
- 구현 계획: [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md)
- 개선 구현 계획: [`docs/IMPROVEMENT_PLAN.md`](docs/IMPROVEMENT_PLAN.md)
- 콘텐츠·검수 안내: [`docs/DATA_GUIDE.md`](docs/DATA_GUIDE.md)
- 지도 데이터 안내: [`docs/MAP_DATA.md`](docs/MAP_DATA.md)
- 업데이트 내역: [`docs/UPDATELOG.md`](docs/UPDATELOG.md)

## 지금 되는 것

- **홈**: 날짜 시드 오늘의 방언, 도감 진행, 비교·다시 볼 말·짝짓기·발표 모드·교사 도구 타일, `지도 자세히 보기`
- **퀴즈 3모드 + 도전 모드**: 지도에서 찾기(Natural Earth 공개 데이터로 그린 대한민국 6권역 SVG 지도 + 같은 순서 권역 버튼 6개), 뜻 고르기(4지선다), 예문 채우기(4지선다). 혼합 모드, 권역 선택, 5문제 세션, 단일 문제. `힌트 없이 도전하기`를 켜면 지도·예문 문제의 힌트를 처음에는 숨기고 문제 카드의 `힌트 보기`로 필요할 때 엽니다.
- **해설 카드**: 응답 뒤 항상 표시. 정오답, 정답 지역 지도 강조, 표준어 뜻, 예문 두 줄, 문화 메모, 복수 지역 안내, 출처·검토 정보, 음원 버튼(음원이 있을 때만), `지도 자세히 보기`
- **같은 뜻 비교 (`#/compare`)**: 8개 묶음의 비교 카드와 4문제 비교 퀴즈. 네 보기에서 같은 뜻의 지역 말 두 개를 골라요.
- **다시 볼 말 (`#/review`)**: 퀴즈에서 틀린 표현을 기기에 자동 저장. 낱개로 빼기·전체 비우기·카드 보기·그 말로 문제 풀기·홈/결과 화면 개수 표시
- **짝짓기 퍼즐 (`#/match`)**: 지역 말과 표준어 12쌍(24장) 뒤집기. 타이머 없이 뒤집은 횟수와 찾은 짝만 표시하고 저장하지 않음
- **수업 발표 모드 (`#/present`)**: 오늘의 방언(뜻·지역 보기) → 날짜 시드 지도 문제 3개 → 토론 질문 2개 → 존중 약속. 이전/다음, ←/→·PageUp/PageDown·Home/End 키, 전체 화면
- **말 조각 도감·말 사전**: 6권역 도감(만난 말/잠긴 말, 권역 필터, 카드 다시 보기, 2차 확인 초기화)과 검색·권역·분류 필터가 있는 사전. 사전 열람은 수집과 별개
- **교사 도구 (`#/teacher`)**
  - **인쇄**: A4 4장/페이지 말 카드(정답·해설 포함, 예문 빈칸, 미리보기, 인쇄 전용 화면)와 A4 2쪽 모둠 활동지(6권역 진행표, 새로 알게 된 점, 궁금한 점, 토론 질문 기록, 존중 수업 약속, 오늘의 한 줄)
  - **지역 말 팩**: JSON 가져오기·내보내기·삭제(최대 5팩 × 30표현, 실패 시 전체 거부, 최대 2MB). 교사가 읽기 쉬운 오류 문구
  - **팩 만들기**: JSON 없이 화면에서 팩 정보·여러 출처·표현을 넣고 저장. 표현마다 동의받은 mp3/ogg 음원(3초 이하·30KB 이하)을 붙여 data URL로 팩에 포함
  - **수업 가이드**: 40분 수업 흐름, 10~15분 짧은 활동 흐름, 토론 질문 5가지, 존중 수업 약속
- **지도 자세히 보기**: 큰 지도, 6권역 행정구역 이름, 생략한 섬 안내, 권역별 확대·전체 보기
- **오디오(선택)**: 클릭할 때만 재생, 한 번에 하나만, 재생 중 정지, 오류 안내. 번들 음원은 첫 재생 성공 후 서비스 워커가 캐시하고, 교사 팩에 붙인 data URL 음원은 오프라인에서도 재생
- **설정**: 글자 크기(기본/크게), 테마(밝게/어둡게), 모션 줄이기, 검수 정보 표시, 출처·라이선스·검수 안내, **기기 데이터 백업·복원**(도감·다시 볼 말·설정·교사 팩, 2차 확인), 데이터 초기화
- **PWA·업데이트**: 앱 셸·텍스트 선캐시, 빌드 한정 CSP, 새 버전이 준비되면 `새 버전이 준비됐어요` 안내 → 누를 때만 `새로고침`. 건너뛰기 링크, 48px 버튼, 키보드 지도 선택, `aria-live`, `prefers-reduced-motion`, 320px 대응
- **업데이트 내역**: 홈 아래 안내 띠와 바닥글의 `업데이트 내역` 버튼으로 날짜별 변경 과정을 팝업 창에서 확인

## 콘텐츠·음원 상태 (중요)

- 내장 표현 60개(6권역 × 10개)는 **`isSample: true` 예시 데이터**입니다. 형식과 존중 표현을 편집 검토했을 뿐, **지역 화자·국어 교사의 사람 검수를 받지 않았습니다.** 화면·인쇄물마다 `예시 데이터` 배지가 붙습니다.
- 내장 예시 팩에는 **녹음 음원이 없습니다.** TTS·합성음으로 대신하지 않았습니다. 음원이 없으면 듣기 버튼을 만들지 않습니다.
- `npm run validate:dialect`는 예시 데이터 경고와 함께 구조를 검증합니다. 내장 팩은 60개(권역별 10개)와 검수 후 확장할 120개(권역별 20개)를 모두 검증할 수 있습니다.
- `npm run validate:dialect:production`은 예시 데이터를 배포 팩으로 거부하도록 **일부러 실패**합니다. `docs/DATA_GUIDE.md`에 따라 실제 검수·음원 동의를 마치고 `isSample: false`로 바꾼 뒤 통과시키세요.
- 교사가 만든 팩은 `교사 추가 팩` 배지로 구분되며, 검토자·검토일을 입력해야 저장됩니다. 내장 예시 데이터와 섞이지 않습니다.
- 교사 팩의 음원은 ① `public/audio/dialect/`에 넣어 빌드에 포함하는 번들 경로 또는 ② 제작 마법사에서 붙인 30KB 이하의 `data:audio/mpeg·ogg`만 허용합니다. TTS·합성음은 넣지 않습니다.
- 교사 팩 JSON 형식 예시: [`public/examples/custom-pack-example.json`](public/examples/custom-pack-example.json)

## 실행

Node.js 22.12+ 또는 24 권장(개발·검증은 Node 24에서 수행).

```bash
npm install
npm run dev        # 개발 서버
npm run build      # 타입 검사 + 정적 빌드 + sw.js 생성
npm run preview    # dist 미리보기 (127.0.0.1:4173)
```

### 검증 명령

```bash
npm run build:map                    # Natural Earth 원본 → src/data/sk-map.json (6권역 지도)
npm run validate:dialect             # 콘텐츠·교사 팩 예시 검증 (예시 데이터 경고)
npm run validate:dialect:production  # 실제 배포 팩 검증 (예시 데이터면 실패)
npm test                             # Vitest 단위 테스트
npm run test:e2e                     # Playwright E2E 명세 (브라우저 설치 필요)
npm run check                         # validate + test + build
```

## 검증 현황

- `npm run validate:dialect`: 통과 (예시 데이터 경고 1건)
- `npm test`: 11개 파일, **131개 단위 테스트 통과**
  - 비교 묶음·비교 퀴즈, 짝짓기 덱, 백업 생성·검증·복원, 제작 마법사 id·출처 연결, 음원 data URL 검증(정상·30KB 초과·형식 오류), 내장 팩 120개 검증, 쉬운 오류 문구, 다시 볼 말, 도전 모드, 모둠 활동지·수업 가이드
- `npm run check`: 콘텐츠 검증·단위 테스트·타입 검사·빌드 통과
- `npm run build:map`: Natural Earth 원본에서 6권역 지도 경로 921개 좌표 생성 (17개 행정구역 → 6개 권역, 먼/작은 섬 9개 폴리곤 생략)
- **ego-browser 실제 브라우저 QA** (이 작업 환경의 규칙에 따라 Chromium headless·Playwright 실행 대신 사용)
  - 홈·새 기능 타일·지도 자세히 보기(행정구역 6개, 제주 확대 viewBox, 전체 보기, Escape 닫기)
  - 비교 카드 8묶음, 비교 퀴즈 선택 2개 제한·정답 피드백·다음 문제
  - 도전 모드 힌트 숨김·펼침, 오답 저장 → 다시 볼 말 자동 추가·낱개 빼기·빈 상태
  - 짝짓기 24장(6열→모바일 3열), 맞춤·틀림 처리, 횟수·찾은 짝 표시, 새로 섞기
  - 발표 모드 6장, 뜻·지역 펼치기, 지도 문제 정오답, ←/→·Home/End 이동, 답변 후 피드백 포커스
  - 제작 마법사: 빈 입력 쉬운 오류, 출처 추가·삭제, 65KB 음원 거부, 4초 음원 거부, 2초·6KB mp3 붙이기, 표현 추가, 팩 저장, 새로고침 후 유지, 말 사전 카드에서 data URL 음원 재생(`재생 중이에요`), CSP 위반 없음
  - 설정 백업 다운로드(JSON에 결과 없음), 잘못된 백업 거부, 2차 확인 후 복원, 복원 후 설정 대화상자 닫힘
  - 말 카드 61장(교사 팩 포함) 미리보기, 모둠 활동지 미리보기 2쪽(넘침 없음), 인쇄 미디어에서 `#print-root` 2쪽, PDF 2페이지
  - 320px 폭 새 화면 전체 가로 넘침 없음, 세로 48px 버튼 기준 확인, 다크 테마, 모션 줄이기
  - 서비스 워커 새 버전이 기다릴 때 `새 버전이 준비됐어요` 안내, `새로고침` 클릭 후 새 자산으로 교체
  - 오프라인 새로고침 뒤 텍스트 기능과 외부 요청 0건
  - 기존 지도: 홈·지도 퀴즈·해설 미니 지도·모바일에서 6권역 이름·패턴·정답/오답 표시 겹침 없음
- `tests/e2e/dialect-map.spec.ts`에 Playwright E2E 명세 **19개**를 작성해 두었고 `npx playwright test --list`로 나열되는 것을 확인했습니다. 이 환경에서는 브라우저 자동화에 ego-browser를 쓰는 규칙 때문에 Playwright 실행은 하지 않았습니다. `npx playwright install chromium` 후 `npm run test:e2e`로 실행할 수 있습니다.
- **배포**: `main` 푸시(`77ee181`) 시 `.github/workflows/deploy.yml`이 `npm ci` → `npm run check` → Pages 배포 → 스모크 테스트를 실행했고 build·deploy·smoke 모두 통과했습니다. 배포 주소는 https://wbmaker2.github.io/dialect-map/ 입니다. 실제 주소에서 새 자산(`index--lmvA89U.js`, `style-H9ck4kD6.css`), 새 기능 타일 9개, 업데이트 내역 새 항목, 비교 카드 8묶음, 지도 자세히 보기, 발표 모드, 서비스 워커 등록을 ego-browser로 확인했습니다. 이전 버전 서비스 워커가 남아 있는 기기는 탭을 모두 닫았다가 다시 열면 새 버전을 받습니다(이후 업데이트부터는 ‘새 버전이 준비됐어요’ 안내로 적용).

## 구조

```text
dialect-map/
├── .github/workflows/deploy.yml    # 검증·빌드 → GitHub Pages 배포 → 스모크 테스트
├── index.html
├── scripts/
│   ├── validate-dialect.mjs        # 콘텐츠 팩 검증 (내장 60/120, 교사 팩)
│   ├── build-map.mjs               # 6권역 SVG 지도 생성
│   └── map-data/                   # Natural Earth에서 추출한 대한민국 행정구역 원본(퍼블릭 도메인)
├── public/
│   ├── audio/dialect/README.md     # 검수된 번들 음원만 두는 곳 (현재 음원 없음)
│   ├── examples/custom-pack-example.json
│   ├── icons/ · favicon.svg · manifest.webmanifest
├── src/
│   ├── app/          store.ts, router.ts
│   ├── domain/       types, regions, entries(검증), quiz, collection, custom-pack,
│   │                 compare, match, backup, pack-builder
│   ├── data/         dialect-pack.json(예시 60개), compare-groups.ts, sk-map.json, dialect-pack.ts, sk-map.ts
│   ├── audio/        player.ts (단일 재생·상태 구독, data URL 지원)
│   ├── storage/      local.ts (localStorage/sessionStorage 래퍼)
│   ├── ui/           dom, map, map-dialog, home, quiz, explanation, dictionary, collection,
│   │                 compare, review, match, present, teacher, pack-maker, print, guide,
│   │                 settings, overlay, shell, updates, lifecycle, quiz-actions, audio-control, entry-card
│   ├── styles/       main.css, print.css
│   └── main.ts
├── tests/
│   ├── unit/         11개 테스트 파일 (131개)
│   └── e2e/          dialect-map.spec.ts (19개 명세)
└── docs/
    ├── design/dialect-map.md
    ├── IMPLEMENTATION_PLAN.md
    ├── IMPROVEMENT_PLAN.md
    ├── DATA_GUIDE.md
    ├── MAP_DATA.md
    └── UPDATELOG.md
```

## 저장소 키

| 키 | 내용 |
| --- | --- |
| `dialect-map:v1:collection` | 만난 표현 ID (도감) |
| `dialect-map:v1:review` | 다시 볼 말 표현 ID |
| `dialect-map:v1:settings` | 글자 크기·테마·모션 줄이기·검수 정보 표시 |
| `dialect-map:v1:customPacks` | 교사 추가 팩(최대 5개). 붙인 음원은 data URL로 포함 가능 |
| `dialect-map:v1:session` (sessionStorage) | 진행 중인 퀴즈 세션. 완료·결과·퍼즐·비교 퀴즈 횟수는 저장하지 않음 |

기기 백업 JSON은 위 도감·다시 볼 말·설정·교사 팩만 담고, 퀴즈 결과와 진행 중 세션은 담지 않습니다. 백업 형식은 `dialect-map-backup` 버전 1이고 최대 5MB입니다.

## 기술 메모

- Vite + TypeScript, Vanilla DOM, 외부 UI 프레임워크·폰트·CDN·분석 도구 없음
- 지도: **Natural Earth 1:10m Admin 1 – States, Provinces(퍼블릭 도메인)**의 대한민국 17개 행정구역을 6개 권역으로 묶어 단순화했습니다. 빌드 타임에만 `d3-geo`·`topojson-*`로 `src/data/sk-map.json`을 만들며, 앱 런타임에는 이 정적 데이터만 씁니다. 자세한 출처·가공·제외한 섬은 [`docs/MAP_DATA.md`](docs/MAP_DATA.md)에 있습니다.
- `vite.config.ts`의 빌드 훅이 `dist/sw.js`를 생성합니다. 앱 셸·텍스트·예시 JSON·아이콘 9개 파일은 설치 시 선캐시하고, `audio/` 번들 음원은 첫 재생 때 런타임 캐시합니다.
- 서비스 워커는 새 버전 설치 시 바로 활성화하지 않고 기다립니다. 앱은 페이지를 열 때와 탭으로 돌아올 때 새 버전을 확인해 `새 버전이 준비됐어요` 안내를 띄우고, 사용자가 `새로고침`을 누르면 `SKIP_WAITING` 메시지로 활성화한 뒤 한 번 새로고침합니다. 이전 버전 캐시는 한 번 더 남겨 두어 열린 탭이 깨지지 않게 합니다. 캐시 버전 해시에는 파일 목록뿐 아니라 파일 내용도 들어갑니다.
- 빌드 결과 `index.html`에만 CSP 메타 태그를 넣습니다(`connect-src 'none'`, `media-src 'self' data:`). `media-src`의 `data:`는 제작 마법사에서 붙인 짧은 음원을 오프라인 재생하기 위한 것입니다. 개발 서버의 HMR은 막지 않습니다.
- `base: "./"`라서 GitHub Pages 같은 하위 경로에 `dist/`를 올려도 동작합니다. 해시 라우팅(`#/home`, `#/quiz`, `#/dictionary`, `#/collection`, `#/compare`, `#/review`, `#/match`, `#/present`, `#/teacher?tab=print|pack|make|guide`)을 씁니다.
- 점수·등급·순위·연속 출석·타이머·압박 요소·계정·위치·서버는 없습니다. 비교 퀴즈·짝짓기·발표 모드의 맞힌 수·뒤집은 횟수는 화면에만 보여 주고 저장하지 않습니다.

## 배포

- **배포 주소**: https://wbmaker2.github.io/dialect-map/
- `main` 브랜치에 푸시하면 `.github/workflows/deploy.yml`이 `npm ci` → `npm run check` → Pages 업로드·배포 → 배포 주소 스모크 테스트를 실행합니다. `workflow_dispatch`로 수동 실행할 수도 있습니다.
- 배포본은 **예시 데이터 배지를 표시한 데모**입니다. 실제 검수 팩과 음원으로 바꾸면 같은 파이프라인으로 다시 배포하면 됩니다. 실제 배포 팩 검증은 `npm run validate:dialect:production`으로 별도 확인합니다.
- 배포 파이프라인은 콘텐츠 검증·단위 테스트·빌드까지만 실행합니다. Playwright E2E 명세(`npm run test:e2e`)는 브라우저 설치가 필요한 별도 검증으로 남겨 두었습니다.
