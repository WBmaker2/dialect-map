export const REGION_IDS = [
  "capital",
  "gangwon",
  "chungcheong",
  "jeolla",
  "gyeongsang",
  "jeju",
] as const;

export type RegionId = (typeof REGION_IDS)[number];

export const CATEGORY_IDS = [
  "greeting",
  "daily",
  "food",
  "nature",
  "exclamation",
  "action",
  "family",
] as const;

export type Category = (typeof CATEGORY_IDS)[number];

export const QUIZ_MODES = ["map", "meaning", "example"] as const;
export type QuizMode = (typeof QUIZ_MODES)[number];

export const AUDIO_LICENSES = ["CC0-1.0", "CC-BY-4.0", "written-consent"] as const;
export type AudioLicense = (typeof AUDIO_LICENSES)[number];

export type ReviewStatus = "reviewed" | "draft";

export type Source = {
  id: string;
  title: string;
  publisher: string;
  url?: string;
  retrievedAt: string;
};

export type Review = {
  reviewers: string[];
  reviewedAt: string;
  note?: string;
};

export type AudioMeta = {
  src: string;
  durationSec: number;
  speakerCredit: string;
  license: AudioLicense;
};

export type DialectEntry = {
  id: string;
  word: string;
  standard: string;
  exampleDialect: string;
  exampleStandard: string;
  acceptedRegions: RegionId[];
  category: Category;
  cultureNote: string;
  hint?: string;
  sources: string[];
  review: Review;
  audio?: AudioMeta;
  reviewStatus: ReviewStatus;
};

export type DialectPack = {
  format: "dialect-pack";
  version: 1;
  packId: string;
  title: string;
  description: string;
  isSample: boolean;
  publishedAt: string;
  sources: Source[];
  entries: DialectEntry[];
};

export type QuizChoice = {
  id: string;
  label: string;
};

export type QuizQuestion = {
  entryId: string;
  mode: QuizMode;
  prompt: string;
  hint?: string;
  choices: QuizChoice[];
  correctIds: string[];
};

export type QuizAnswer = {
  entryId: string;
  picked: string[];
  correct: boolean;
};

export type QuizSession = {
  id: string;
  mode: QuizMode | "mixed";
  region: RegionId | "all";
  questions: QuizQuestion[];
  index: number;
  answers: QuizAnswer[];
  startedAt: number;
  /** true면 지도·예문 문제의 힌트를 먼저 숨기고, 필요할 때 펼친다. */
  challenge?: boolean;
};

export type Settings = {
  fontSize: "md" | "lg";
  theme: "light" | "dark";
  reducedMotion: boolean;
  showReviewInfo: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  fontSize: "md",
  theme: "light",
  reducedMotion: false,
  showReviewInfo: true,
};

/** 저장소·백업에서 읽은 설정을 안전한 기본값과 함께 되살린다. */
export function sanitizeSettings(raw: unknown): Settings {
  const source = typeof raw === "object" && raw !== null ? (raw as Record<string, unknown>) : {};
  return {
    fontSize: source.fontSize === "lg" ? "lg" : "md",
    theme: source.theme === "dark" ? "dark" : "light",
    reducedMotion:
      typeof source.reducedMotion === "boolean"
        ? source.reducedMotion
        : DEFAULT_SETTINGS.reducedMotion,
    showReviewInfo:
      typeof source.showReviewInfo === "boolean"
        ? source.showReviewInfo
        : DEFAULT_SETTINGS.showReviewInfo,
  };
}

export type QuizResult = {
  total: number;
  correctCount: number;
  pieceCount: number;
  wrongEntryIds: string[];
  mode: QuizMode | "mixed";
  region: RegionId | "all";
};

export type ResolvedEntry = {
  entry: DialectEntry;
  pack: DialectPack;
  isCustom: boolean;
};
