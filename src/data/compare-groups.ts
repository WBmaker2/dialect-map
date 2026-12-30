import type { CompareGroup } from "../domain/compare";

/**
 * ‘같은 뜻, 다른 지역 말’ 비교 묶음.
 * 내장 예시 팩의 표현 id를 가리키며, 묶음 설명은 예시 데이터 수준의 안내다.
 * quiz가 붙은 묶음은 두 표현이 같은 표준어 뜻을 가져 비교 퀴즈에 쓸 수 있다.
 */
export const COMPARE_GROUPS: CompareGroup[] = [
  {
    id: "geurae",
    title: "‘그래’라고 대답하는 말",
    standardLabel: "그래",
    description: "강원에서는 ‘그래이’, 충청에서는 ‘그려’라고 해요. 짧은 대답 하나도 지역마다 다르게 들려요.",
    entryIds: ["gangwon-01", "chungcheong-01"],
    quiz: { prompt: "‘그래’라는 뜻을 가진 지역 말 두 가지를 골라 보세요." },
  },
  {
    id: "geureotji",
    title: "‘그렇지’라고 맞장구치는 말",
    standardLabel: "그렇지",
    description: "수도권에서는 ‘그러게’, 전라에서는 ‘그라제’라고 맞장구쳐요. 상대의 말에 동의할 때 쓰는 말이에요.",
    entryIds: ["capital-01", "jeolla-03"],
    quiz: { prompt: "‘그렇지’라는 뜻을 가진 지역 말 두 가지를 골라 보세요." },
  },
  {
    id: "very",
    title: "‘매우·아주’를 강조하는 말",
    standardLabel: "매우 · 아주",
    description: "경상 ‘억수로’와 전라 ‘왕’은 둘 다 정도가 아주 심하다는 뜻을 강조할 때 써요.",
    entryIds: ["gyeongsang-08", "jeolla-09"],
    quiz: { prompt: "‘매우’나 ‘아주’라는 뜻을 가진 지역 말 두 가지를 골라 보세요." },
  },
  {
    id: "surprise",
    title: "놀라거나 감탄할 때",
    standardLabel: "어머 · 아이고",
    description: "전라 ‘오매’와 충청 ‘아유’는 놀라거나 안타까울 때 자연스럽게 나오는 말이에요.",
    entryIds: ["jeolla-04", "chungcheong-10"],
    quiz: { prompt: "놀라거나 감탄할 때 쓰는 지역 말 두 가지를 골라 보세요." },
  },
  {
    id: "samchun",
    title: "같은 표기, 다른 뜻 — ‘삼춘’",
    standardLabel: "삼촌 / 이웃 어른",
    description: "수도권에서는 ‘삼촌’을 정답게 부르는 말이지만, 제주에서는 친척이 아닌 이웃 어른도 ‘삼춘’이라고 불러요.",
    entryIds: ["capital-05", "jeju-05"],
  },
  {
    id: "potato",
    title: "감자인데 ‘감저’? — 감자와 고구마",
    standardLabel: "감자 / 고구마",
    description: "강원 ‘감재’와 제주 ‘지슬’은 감자, 제주 ‘감저’는 고구마예요. 비슷하게 들려도 뜻이 달라요.",
    entryIds: ["gangwon-03", "jeju-08", "jeju-09"],
  },
  {
    id: "welcome",
    title: "손님을 맞이하는 인사",
    standardLabel: "환영 인사",
    description: "제주 ‘혼저 옵서예’, 전라 ‘이리 오소’, 제주 ‘수고허우다’는 손님을 반갑게 맞이할 때 건네는 말이에요.",
    entryIds: ["jeju-01", "jeolla-02", "jeju-02"],
  },
  {
    id: "family",
    title: "가족을 부르는 말",
    standardLabel: "가족 호칭",
    description: "제주 ‘하르방·어멍’, 전라 ‘어무니·할매’처럼 가족을 부르는 말도 지역마다 다르게 들려요.",
    entryIds: ["jeju-03", "jeju-04", "jeolla-06", "jeolla-07"],
  },
];
