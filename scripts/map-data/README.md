# 지도 원본 데이터

`ne_10m_admin_1_kor.geojson`은 대한민국 6권역 SVG 지도를 만들기 위한 원본 경계 데이터입니다.

| 항목 | 내용 |
| --- | --- |
| 원본 | Natural Earth 1:10m Admin 1 – States, Provinces |
| 원본 페이지 | https://www.naturalearthdata.com/downloads/10m-cultural-vectors/10m-admin-1-states-provinces/ |
| 원본 파일 | https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_10m_admin_1_states_provinces.geojson |
| 원본 저장소 | https://github.com/nvkelso/natural-earth-vector |
| 라이선스 | **Public domain** (Natural Earth Terms of Use: https://www.naturalearthdata.com/about/terms-of-use/) |
| 받은 날 | 2026-12-30 |
| 크기 | 17개 행정구역(대한민국, `adm0_a3 = KOR`) |

## 가공 내용

- 원본에서 `adm0_a3 = "KOR"`인 17개 피처만 추출했습니다.
- 속성은 `name`, `name_local`, `iso_3166_2`, `type_en`, `latitude`, `longitude`만 남겼습니다.
- 좌표는 소수점 넷째 자리(약 11m)로 반올림했습니다. 그 밖의 지오메트리 변경은 없습니다.
- `metadata`에 출처·라이선스·받은 날을 적었습니다.

## 6권역 지도 만들기

```bash
npm run build:map
```

`scripts/build-map.mjs`가 이 파일을 읽어 다음을 수행하고 `src/data/sk-map.json`을 만듭니다.

1. 학습용으로 멀리 떨어졌거나 너무 작은 섬(백령도 등 서해 끝의 섬, 울릉도 등)을 덜어 냅니다.
2. 17개 행정구역을 수도권·강원·충청·전라·경상·제주 6개 권역으로 묶습니다.
3. TopoJSON 토폴로지에서 권역별로 인접 경계를 합치고 단순화합니다.
4. Mercator 투영으로 600×660 SVG 좌표계의 path와 라벨 위치를 만듭니다.

지도 데이터의 라이선스와 가공 원칙은 `docs/MAP_DATA.md`에 더 자세히 적었습니다.
