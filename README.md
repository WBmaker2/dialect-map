# 방언 지도 — 말의 고향 찾기

지역 말을 보고, 지도에서 고향을 찾고, 뜻과 예문을 맞히며, **말 조각 도감**을 모으는 정적 웹 앱(PWA)입니다.
계정·서버·AI·외부 요청 없이 브라우저에서만 동작하고, 한 번 방문하면 오프라인에서도 텍스트 활동을 할 수 있습니다.

- **배포 주소**: https://wbmaker2.github.io/dialect-map/
- 설계 문서: [`docs/design/dialect-map.md`](docs/design/dialect-map.md)
- 구현 계획: [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md)
- 콘텐츠·검수 안내: [`docs/DATA_GUIDE.md`](docs/DATA_GUIDE.md)
- 지도 데이터 안내: [`docs/MAP_DATA.md`](docs/MAP_DATA.md)
- 업데이트 내역: [`docs/UPDATELOG.md`](docs/UPDATELOG.md)

## 지금 되는 것

- **홈**: 날짜 시드 오늘의 방언, 도감 진행 `N / 60`, 퀴즈·사전·인쇄·교사 팩·수업 가이드 진입
- **퀴즈 3모드**: 지도에서 찾기(Natural Earth 공개 데이터로 그린 대한민국 6권역 SVG 지도 + 같은 순서 권역 버튼 6개), 뜻 고르기(4지선다), 예문 채우기(4지선다). 혼합 모드, 권역 선택, 5문제 세션, 단일 문제(오늘의 방언·사전에서 도전)
- **해설 카드**: 항상 표시. 정오답, 정답 지역 지도 강조, 표준어 뜻, 예문 두 줄, 문화 메모, 복수 지역 안내, 출처·검토 정보, 음원 버튼(음원이 있을 때만)
- **말 조각 도감**: 6권역 × 10칸, 잠긴 칸은 "아직 만나지 못한 말", 권역 필터, 카드 다시 보기, 2차 확인 초기화
- **말 사전**: 검색·권역·분류 필터, 카드 보기. 사전 열람은 수집과 별개
- **교사 도구**: 40분 수업 가이드(모달·탭), 우리 지역 말 팩 JSON 가져오기/내보내기(최대 5팩 × 30표현, 실패 시 전체 거부), A4 4장/페이지 말 카드 인쇄(정답·해설 포함, 예문 빈칸, 미리보기, 인쇄 전용 화면)
- **오디오(선택)**: 클릭할 때만 재생, 한 번에 하나만, 재생 중 정지, 오류 안내. 첫 재생 성공 후 서비스 워커가 캐시해 오프라인 재생 지원
- **설정**: 글자 크기(기본/크게), 테마(밝게/어둡게), 모션 줄이기, 검수 정보 표시, 데이터 초기화, 출처·라이선스·검수 안내
- **PWA·접근성**: 앱 셸·텍스트 선캐시, 빌드 한정 CSP, 건너뛰기 링크, 48px 버튼, 키보드 지도 선택, `aria-live`, `prefers-reduced-motion`, 320px 대응
- **업데이트 내역**: 홈 아래 안내 띠와 바닥글의 `업데이트 내역` 버튼으로 날짜별 변경 과정을 팝업 창에서 확인

## 콘텐츠·음원 상태 (중요)

- 내장 표현 60개(6권역 × 10개)는 **`isSample: true` 예시 데이터**입니다. 형식과 존중 표현을 편집 검토했을 뿐, **지역 화자·국어 교사의 사람 검수를 받지 않았습니다.** 화면·인쇄물마다 `예시 데이터` 배지가 붙습니다.
- 내장 예시 팩에는 **녹음 음원이 없습니다.** TTS·합성음으로 대신하지 않았습니다.
- `npm run validate:dialect`는 예시 데이터 경고와 함께 구조를 검증합니다.
- `npm run validate:dialect:production`은 예시 데이터를 배포 팩으로 거부하도록 **일부러 실패**합니다. `docs/DATA_GUIDE.md`에 따라 실제 검수·음원 동의를 마치고 `isSample: false`로 바꾼 뒤 통과시키세요.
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
- `npm test`: 7개 파일, 88개 단위 테스트 통과
- `npm run build`: 통과. 초기 전송량은 JS 44.7KB + CSS 13.9KB(gzip) 수준으로 130KB 목표 이내
- `npm run build:map`: Natural Earth 원본에서 6권역 지도 경로 921개 좌표 생성 (17개 행정구역 → 6개 권역, 먼/작은 섬 9개 폴리곤 생략)
- 실제 브라우저 QA: 이 작업 환경의 규칙에 따라 Chromium headless 대신 **ego-browser**로 수행
  - 홈·오늘의 방언·단일 문제, 지도/뜻/예문 3모드, 5문제 결과와 틀린 표현 다시 보기
  - 복수 지역 정답, 해설 포커스·스크롤, 새 문제 이동 시 맨 위·질문 제목 포커스
  - 사전 검색·필터·카드, 도감 필터·새로고침 유지·초기화 2차 확인
  - 교사 팩 정상 가져오기·잘못된 팩 전체 거부·내보내기·삭제, 수업 가이드, 설정(테마·모션·데이터 초기화)
  - 오디오 모킹(재생 전 요청 0건, 클릭 재생/정지), 없는 음원 오류 안내, 서비스 워커 오디오 캐시·오프라인 재생
  - 오프라인 새로고침·텍스트 기능·외부 요청 0건, 키보드만으로 지도 퀴즈 5문제 완료
  - 서비스 워커 새 버전 갱신: 열린 탭이 있으면 새 버전이 기다리고, 탭을 닫고 다시 열면 새 버전이 활성화되며 이전 캐시를 한 번 더 남겨 옛 화면이 깨지지 않음
  - 320px 폭 전 화면 가로 넘침 없음, 다크 테마, 인쇄 미디어 15쪽 × 4장·내용 넘침 0건, A4 PDF 16쪽(교사 팩 1개 포함) 생성 확인
  - 새 대한민국 지도: 홈·지도 퀴즈·해설 미니 지도·모바일에서 6권역 이름·패턴·정답/오답 표시가 겹치지 않고 읽히는지 확인
- `tests/e2e/dialect-map.spec.ts`에 Playwright E2E 명세를 작성해 두었습니다. 이 환경에서는 브라우저 자동화에 ego-browser를 쓰는 규칙 때문에 Playwright 실행은 하지 않았습니다. `npx playwright install chromium` 후 `npm run test:e2e`로 실행할 수 있습니다.
- GitHub Actions 배포: `.github/workflows/deploy.yml`이 `npm ci` → `npm run check` → Pages 업로드·배포 → 배포 주소 스모크 테스트(홈·CSP·서비스 워커·매니페스트·예시 JSON·JS 자산)를 실행합니다. 첫 배포 실행과 지도 교체 후 재배포 모두에서 build·deploy·smoke 작업이 통과했습니다. 배포 주소는 https://wbmaker2.github.io/dialect-map/ 이며, 배포 후 실제 주소에서 홈·단일 퀴즈·해설·새 6권역 지도·업데이트 내역·출처 안내·오프라인 새로고침을 ego-browser로 확인했습니다.

## 구조

```text
dialect-map/
├── .github/workflows/deploy.yml    # 테스트·빌드 → GitHub Pages 배포 → 스모크 테스트
├── index.html
├── scripts/
│   ├── validate-dialect.mjs        # 콘텐츠 팩 검증
│   ├── build-map.mjs               # 6권역 SVG 지도 생성
│   └── map-data/                   # Natural Earth에서 추출한 대한민국 행정구역 원본(퍼블릭 도메인)
├── public/
│   ├── audio/dialect/README.md     # 검수된 음원만 두는 곳 (현재 음원 없음)
│   ├── examples/custom-pack-example.json
│   ├── icons/ · favicon.svg · manifest.webmanifest
├── src/
│   ├── app/          store.ts, router.ts
│   ├── domain/       types, regions, entries(검증), quiz, collection, custom-pack
│   ├── data/         dialect-pack.json(예시 60개), sk-map.json(6권역 지도 경로)
│   ├── audio/        player.ts (단일 재생·상태 구독)
│   ├── storage/      local.ts (localStorage/sessionStorage 래퍼)
│   ├── ui/           dom, map, home, quiz, explanation, dictionary, collection, teacher, print, guide, settings, shell …
│   ├── styles/       main.css, print.css
│   └── main.ts
├── tests/
│   ├── unit/         entries, quiz, collection, custom-pack, storage, audio, map
│   └── e2e/          dialect-map.spec.ts
└── docs/
    ├── design/dialect-map.md
    ├── IMPLEMENTATION_PLAN.md
    ├── DATA_GUIDE.md
    ├── MAP_DATA.md
    └── UPDATELOG.md
```

## 기술 메모

- Vite + TypeScript, Vanilla DOM, 외부 UI 프레임워크·폰트·CDN·분석 도구 없음
- 지도: **Natural Earth 1:10m Admin 1 – States, Provinces(퍼블릭 도메인)**의 대한민국 17개 행정구역을 6개 권역으로 묶어 단순화했습니다. 빌드 타임에만 `d3-geo`·`topojson-*`로 `src/data/sk-map.json`을 만들며, 앱 런타임에는 이 정적 데이터만 씁니다. 자세한 출처·가공·제외한 섬은 [`docs/MAP_DATA.md`](docs/MAP_DATA.md)에 있습니다.
- `vite.config.ts`의 빌드 훅이 `dist/sw.js`를 생성합니다. 앱 셸·텍스트·예시 JSON·아이콘 9개 파일은 설치 시 선캐시하고, `audio/`는 첫 재생 때 런타임 캐시합니다.
- 서비스 워커는 새 버전 설치 시 바로 활성화하지 않고 기다립니다. 이전 버전 캐시는 한 번 더 남겨 두어, 새 서비스 워커가 열린 페이지를 넘겨받아도 옛 `index.html`이 찾는 옛 자산을 계속 내줄 수 있게 합니다. 캐시 버전 해시에는 파일 목록뿐 아니라 파일 내용도 들어가므로 `index.html`·`public` 파일만 바뀌어도 갱신됩니다.
- 빌드 결과 `index.html`에만 CSP 메타 태그를 넣습니다(`connect-src 'none'` 포함). 개발 서버의 HMR은 막지 않습니다.
- `base: "./"`라서 GitHub Pages 같은 하위 경로에 `dist/`를 올려도 동작합니다. 해시 라우팅(`#/home`, `#/quiz`, `#/dictionary`, `#/collection`, `#/teacher`)을 씁니다.
## 배포

- **배포 주소**: https://wbmaker2.github.io/dialect-map/
- `main` 브랜치에 푸시하면 `.github/workflows/deploy.yml`이 `npm ci` → `npm run check` → Pages 업로드·배포 → 배포 주소 스모크 테스트를 실행합니다. `workflow_dispatch`로 수동 실행할 수도 있습니다.
- 배포본은 **예시 데이터 배지를 표시한 데모**입니다. 실제 검수 팩과 음원으로 바꾸면 같은 파이프라인으로 다시 배포하면 됩니다. 실제 배포 팩 검증은 `npm run validate:dialect:production`으로 별도 확인합니다.
- 배포 파이프라인은 콘텐츠 검증·단위 테스트·빌드까지만 실행합니다. Playwright E2E 명세(`npm run test:e2e`)는 브라우저 설치가 필요한 별도 검증으로 남겨 두었습니다.
