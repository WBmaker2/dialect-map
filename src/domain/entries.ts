import {
  AUDIO_LICENSES,
  CATEGORY_IDS,
  REGION_IDS,
  type AudioLicense,
  type Category,
  type DialectEntry,
  type DialectPack,
  type RegionId,
  type ResolvedEntry,
  type Review,
  type Source,
} from "./types";
import { REGIONS, regionLabelList } from "./regions";

export const LIMITS = {
  word: 20,
  standard: 40,
  exampleDialect: 60,
  exampleStandard: 60,
  cultureNote: 100,
  hint: 80,
  reviewers: 60,
  reviewNote: 200,
  sourceTitle: 100,
  sourcePublisher: 60,
  speakerCredit: 80,
  maxAudioBytes: 30 * 1024,
  packTitle: 60,
  packDescription: 240,
  customEntries: 30,
  builtinEntries: 60,
  perRegion: 10,
} as const;

/** 내장 팩은 60개(권역별 10개) 또는 검수 후 확장한 120개(권역별 20개)를 받는다. */
export const BUILTIN_PACK_SIZES = [60, 120] as const;
/** 교사 팩에 넣을 수 있는 음원 최대 용량(바이트). */
export const MAX_AUDIO_BYTES = LIMITS.maxAudioBytes;

export const CATEGORY_LABELS: Record<Category, string> = {
  greeting: "인사",
  daily: "생활",
  food: "음식",
  nature: "자연",
  exclamation: "감탄",
  action: "행동",
  family: "가족",
};

export const LICENSE_LABELS: Record<AudioLicense, string> = {
  "CC0-1.0": "CC0 1.0",
  "CC-BY-4.0": "CC BY 4.0",
  "written-consent": "서면 동의",
};

export type ValidateDialectOptions = {
  /** builtin: 60개·권역별 10개 엄격 검증, custom: 교사 팩 1~30개 검증 */
  kind?: "builtin" | "custom";
  today?: string;
  existingIds?: Iterable<string>;
  existingPackIds?: Iterable<string>;
};

export type ValidateDialectResult =
  | { ok: true; pack: DialectPack }
  | { ok: false; errors: string[] };

/** 비하·차별·정치 편향·성적·폭력 표현과 방언을 비하하는 프레이밍을 걸러 낸다. */
export const BANNED_PATTERNS: { pattern: RegExp; label: string }[] = [
  { pattern: /사투리/, label: '비하 프레이밍("사투리")' },
  { pattern: /틀린\s*말|틀린말/, label: '비하 프레이밍("틀린 말")' },
  { pattern: /이상한\s*말|이상한말/, label: '비하 프레이밍("이상한 말")' },
  { pattern: /촌놈|촌년|촌사람|시골티/, label: "지역 비하 표현" },
  { pattern: /홍어충|라도충|전라디언|경상디언|깡패/, label: "지역 비하 표현" },
  { pattern: /좌빨|수꼴|빨갱이|종북|매국노|정치인|대통령/, label: "정치 편향 표현" },
  { pattern: /섹스|야동|음란|성인물|살인|자살|마약/, label: "성적·폭력 표현" },
];

export function charLength(value: string): number {
  return [...value].length;
}

export function localDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function isValidDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i += 1) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function primaryRegion(entry: DialectEntry): RegionId {
  return entry.acceptedRegions[0];
}

export function regionNames(ids: RegionId[]): string {
  return regionLabelList(ids);
}

export function sourceLine(source: Source): string {
  return `${source.title} · ${source.publisher} · ${source.retrievedAt} 조회`;
}

export function reviewLine(review: Review): string {
  return `${review.reviewers.join(", ")} · ${review.reviewedAt}`;
}

export function sourcesForEntry(entry: DialectEntry, sources: Source[]): Source[] {
  return entry.sources
    .map((id) => sources.find((source) => source.id === id))
    .filter((source): source is Source => Boolean(source));
}

export function resolveEntries(builtinPack: DialectPack, customPacks: DialectPack[]): ResolvedEntry[] {
  const out: ResolvedEntry[] = [];
  for (const entry of builtinPack.entries) {
    out.push({ entry, pack: builtinPack, isCustom: false });
  }
  for (const pack of customPacks) {
    for (const entry of pack.entries) {
      out.push({ entry, pack, isCustom: true });
    }
  }
  return out;
}

/** 같은 날짜면 모든 기기에서 같은 내장 표현을 고른다. */
export function todayEntry(entries: DialectEntry[], localDate: string): DialectEntry {
  if (entries.length === 0) throw new Error("오늘의 방언을 고를 표현이 없습니다.");
  const index = fnv1a(localDate) % entries.length;
  return entries[index]!;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function checkBanned(
  errors: string[],
  path: string,
  value: string,
): void {
  for (const { pattern, label } of BANNED_PATTERNS) {
    if (pattern.test(value)) {
      errors.push(`${path}: 쓸 수 없는 표현이 들어 있어요 (${label}).`);
    }
  }
}

function validateLength(
  errors: string[],
  path: string,
  value: string,
  max: number,
  options: { required?: boolean; label?: string } = {},
): string {
  const trimmed = value.trim();
  const label = options.label ?? path;
  if (options.required !== false && !trimmed) {
    errors.push(`${label}: 꼭 필요한 내용이에요.`);
    return "";
  }
  if (trimmed && charLength(trimmed) > max) {
    errors.push(`${label}: ${max}자 이하로 써 주세요. (현재 ${charLength(trimmed)}자)`);
  }
  checkBanned(errors, label, trimmed);
  return trimmed;
}

function validateSource(
  errors: string[],
  raw: unknown,
  index: number,
): Source | null {
  const label = `출처 ${index + 1}`;
  if (!isRecord(raw)) {
    errors.push(`${label}: 형식이 올바르지 않아요.`);
    return null;
  }
  const id = text(raw.id);
  if (!/^[a-z0-9][a-z0-9-]{1,59}$/.test(id)) {
    errors.push(`${label}: id는 영문 소문자·숫자·하이픈으로 2~60자여야 해요.`);
  }
  const title = validateLength(errors, "source.title", text(raw.title), LIMITS.sourceTitle, {
    label: `${label} 자료명`,
  });
  const publisher = validateLength(errors, "source.publisher", text(raw.publisher), LIMITS.sourcePublisher, {
    label: `${label} 기관`,
  });
  let url: string | undefined;
  if (raw.url !== undefined && raw.url !== "") {
    const candidate = text(raw.url);
    if (!/^https:\/\/[^\s]+$/.test(candidate)) {
      errors.push(`${label}: URL은 https로 시작하는 주소만 넣을 수 있어요.`);
    } else {
      url = candidate;
    }
  }
  const retrievedAt = text(raw.retrievedAt);
  if (!isValidDateString(retrievedAt)) {
    errors.push(`${label}: 조회일은 YYYY-MM-DD 형식의 실제 날짜여야 해요.`);
  }
  return {
    id,
    title,
    publisher,
    ...(url ? { url } : {}),
    retrievedAt,
  };
}

function base64ByteLength(base64: string): number | null {
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64) || base64.length % 4 !== 0) return null;
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return (base64.length / 4) * 3 - padding;
}

/**
 * 음원 메타 검증.
 * - 내장 팩: 번들 파일 경로(audio/dialect/...)만 허용
 * - 교사 팩: 번들 경로 또는 30KB 이하의 data:audio/mpeg·ogg (교사가 기기에서 붙인 음원)
 */
function validateAudio(
  errors: string[],
  raw: unknown,
  path: string,
  kind: "builtin" | "custom",
): DialectEntry["audio"] | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (!isRecord(raw)) {
    errors.push(`${path}: 음원 정보 형식이 올바르지 않아요.`);
    return undefined;
  }
  const durationSec = raw.durationSec;
  if (typeof durationSec !== "number" || !Number.isFinite(durationSec) || durationSec <= 0 || durationSec > 3) {
    errors.push(`${path}: 음원 길이는 0초보다 길고 3초 이하여야 해요.`);
  }
  const src = text(raw.src);
  const isBundlePath = /^(?:\/)?audio\/dialect\/[a-z0-9][a-z0-9_-]*\.(?:mp3|ogg)$/i.test(src);
  const dataMatch = /^data:audio\/(mpeg|ogg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(src);
  if (kind === "builtin") {
    if (!isBundlePath) {
      errors.push(`${path}: 음원 경로는 audio/dialect/ 아래의 mp3 또는 ogg 파일이어야 해요.`);
    }
  } else if (!isBundlePath) {
    if (!dataMatch) {
      errors.push(`${path}: 음원은 audio/dialect/ 아래 파일이거나 30KB 이하의 data:audio/mpeg·ogg 형식이어야 해요.`);
    } else {
      const bytes = base64ByteLength(dataMatch[2] ?? "");
      if (bytes === null) {
        errors.push(`${path}: 음원 데이터가 올바른 base64 형식이 아니에요.`);
      } else if (bytes > MAX_AUDIO_BYTES) {
        errors.push(`${path}: 음원 파일은 30KB 이하여야 해요. (현재 ${Math.round(bytes / 1024)}KB)`);
      }
    }
  }
  const speakerCredit = validateLength(errors, "audio.speakerCredit", text(raw.speakerCredit), LIMITS.speakerCredit, {
    label: `${path} 화자 표기`,
  });
  const license = text(raw.license);
  if (!(AUDIO_LICENSES as readonly string[]).includes(license)) {
    errors.push(`${path}: 음원 라이선스는 CC0-1.0, CC-BY-4.0, written-consent 중 하나여야 해요.`);
  }
  return {
    src,
    durationSec: typeof durationSec === "number" ? durationSec : 0,
    speakerCredit,
    license: (AUDIO_LICENSES as readonly string[]).includes(license)
      ? (license as AudioLicense)
      : "written-consent",
  };
}

function validateReview(errors: string[], raw: unknown): Review | null {
  if (!isRecord(raw)) {
    errors.push("review: 검토 정보가 필요해요.");
    return null;
  }
  const reviewers = Array.isArray(raw.reviewers)
    ? raw.reviewers.map((item) => text(item)).filter(Boolean)
    : [];
  if (reviewers.length === 0) {
    errors.push("review.reviewers: 검토자 역할을 1명 이상 적어 주세요.");
  }
  if (reviewers.length > 4) {
    errors.push("review.reviewers: 검토자는 4명 이하로 적어 주세요.");
  }
  reviewers.forEach((reviewer, index) => {
    if (charLength(reviewer) > LIMITS.reviewers) {
      errors.push(`review.reviewers[${index}]: ${LIMITS.reviewers}자 이하로 써 주세요.`);
    }
    checkBanned(errors, `review.reviewers[${index}]`, reviewer);
  });
  const reviewedAt = text(raw.reviewedAt);
  if (!isValidDateString(reviewedAt)) {
    errors.push("review.reviewedAt: 검토일은 YYYY-MM-DD 형식의 실제 날짜여야 해요.");
  }
  let note: string | undefined;
  if (raw.note !== undefined && raw.note !== "") {
    note = validateLength(errors, "review.note", text(raw.note), LIMITS.reviewNote, {
      label: "review.note",
    });
  }
  return { reviewers, reviewedAt, ...(note ? { note } : {}) };
}

function validateEntry(
  errors: string[],
  raw: unknown,
  index: number,
  sourceIds: Set<string>,
  seenIds: Set<string>,
  seenWords: Set<string>,
  existingIds: Set<string>,
  kind: "builtin" | "custom",
  pathPrefix: string,
): DialectEntry | null {
  const fallbackLabel = `${pathPrefix} ${index + 1}번 표현`;
  if (!isRecord(raw)) {
    errors.push(`${fallbackLabel}: 형식이 올바르지 않아요.`);
    return null;
  }
  const rawId = text(raw.id);
  const idLabel = rawId || fallbackLabel;
  const before = errors.length;

  if (!/^[a-z0-9][a-z0-9-]{1,59}$/.test(rawId)) {
    errors.push(`${fallbackLabel}: id는 영문 소문자·숫자·하이픈으로 2~60자여야 해요.`);
  }
  if (rawId && seenIds.has(rawId)) {
    errors.push(`${idLabel}: 팩 안에서 id가 겹쳐요.`);
  }
  if (rawId && existingIds.has(rawId)) {
    errors.push(`${idLabel}: 이미 있는 표현 id와 겹쳐요.`);
  }
  if (rawId) seenIds.add(rawId);

  const word = validateLength(errors, "word", text(raw.word), LIMITS.word, {
    label: `${idLabel} word`,
  });
  const standard = validateLength(errors, "standard", text(raw.standard), LIMITS.standard, {
    label: `${idLabel} standard`,
  });
  const exampleDialect = validateLength(errors, "exampleDialect", text(raw.exampleDialect), LIMITS.exampleDialect, {
    label: `${idLabel} exampleDialect`,
  });
  const exampleStandard = validateLength(errors, "exampleStandard", text(raw.exampleStandard), LIMITS.exampleStandard, {
    label: `${idLabel} exampleStandard`,
  });
  const cultureNote = validateLength(errors, "cultureNote", text(raw.cultureNote), LIMITS.cultureNote, {
    label: `${idLabel} cultureNote`,
  });

  let hint: string | undefined;
  if (raw.hint !== undefined && raw.hint !== "") {
    hint = validateLength(errors, "hint", text(raw.hint), LIMITS.hint, {
      label: `${idLabel} hint`,
    });
  }

  if (standard && exampleStandard && !exampleStandard.includes(standard)) {
    errors.push(`${idLabel}: 표준어 예문에 표준어 뜻(${standard})이 그대로 들어 있어야 빈칸 문제를 만들 수 있어요.`);
  }

  const acceptedRegions: RegionId[] = [];
  if (!Array.isArray(raw.acceptedRegions) || raw.acceptedRegions.length === 0) {
    errors.push(`${idLabel}: acceptedRegions에는 지역이 1개 이상 있어야 해요.`);
  } else {
    if (raw.acceptedRegions.length > 3) {
      errors.push(`${idLabel}: acceptedRegions는 3개 이하로 적어 주세요.`);
    }
    const regionSeen = new Set<string>();
    raw.acceptedRegions.forEach((region, regionIndex) => {
      if (typeof region !== "string" || !(REGION_IDS as readonly string[]).includes(region)) {
        errors.push(`${idLabel}: acceptedRegions[${regionIndex}]에 알 수 없는 권역이 있어요.`);
        return;
      }
      if (regionSeen.has(region)) {
        errors.push(`${idLabel}: acceptedRegions에 같은 권역이 겹쳐요.`);
        return;
      }
      regionSeen.add(region);
      acceptedRegions.push(region as RegionId);
    });
  }

  const rawCategory = text(raw.category);
  if (!(CATEGORY_IDS as readonly string[]).includes(rawCategory)) {
    errors.push(`${idLabel}: category는 ${CATEGORY_IDS.join(", ")} 중 하나여야 해요.`);
  }
  const category = ((CATEGORY_IDS as readonly string[]).includes(rawCategory)
    ? rawCategory
    : "daily") as Category;

  const sources: string[] = [];
  if (!Array.isArray(raw.sources) || raw.sources.length === 0) {
    errors.push(`${idLabel}: 출처를 1개 이상 적어 주세요.`);
  } else {
    const sourceSeen = new Set<string>();
    raw.sources.forEach((sourceId, sourceIndex) => {
      if (typeof sourceId !== "string" || !sourceIds.has(sourceId)) {
        errors.push(`${idLabel}: sources[${sourceIndex}]가 팩의 출처 목록에 없어요.`);
        return;
      }
      if (sourceSeen.has(sourceId)) {
        errors.push(`${idLabel}: sources에 같은 출처가 겹쳐요.`);
        return;
      }
      sourceSeen.add(sourceId);
      sources.push(sourceId);
    });
  }

  const review = validateReview(errors, raw.review);
  const rawStatus = text(raw.reviewStatus);
  if (rawStatus === "draft") {
    errors.push(`${idLabel}: reviewStatus가 draft인 표현은 배포·가져오기 팩에 넣을 수 없어요.`);
  } else if (rawStatus !== "reviewed") {
    errors.push(`${idLabel}: reviewStatus는 reviewed여야 해요.`);
  }
  const audio = validateAudio(errors, raw.audio, `${idLabel} audio`, kind);

  if (acceptedRegions.length > 0 && word) {
    const key = `${acceptedRegions[0]}|${word.replace(/\s+/g, " ").toLowerCase()}`;
    if (seenWords.has(key)) {
      errors.push(`${idLabel}: 같은 권역에 같은 표현이 이미 있어요.`);
    }
    seenWords.add(key);
  }

  if (errors.length > before || !review) return null;

  return {
    id: rawId,
    word,
    standard,
    exampleDialect,
    exampleStandard,
    acceptedRegions,
    category,
    cultureNote,
    ...(hint ? { hint } : {}),
    sources,
    review,
    ...(audio ? { audio } : {}),
    reviewStatus: "reviewed",
  };
}

/**
 * 팩 하나를 검증한다.
 * - builtin: 60개, 대표 권역별 10개, 네트워크 없이 구조·출처·검토·금칙어·길이를 검사한다.
 * - custom: 1~30개. 파일·음원 용량 같은 파일 시스템 검사는 validate-dialect.mjs가 맡는다.
 */
export function validateDialectPack(
  raw: unknown,
  options: ValidateDialectOptions = {},
): ValidateDialectResult {
  const kind = options.kind ?? "builtin";
  const errors: string[] = [];
  if (!isRecord(raw)) return { ok: false, errors: ["팩은 JSON 객체여야 합니다."] };

  if (raw.format !== "dialect-pack") {
    errors.push('format은 "dialect-pack"이어야 해요.');
  }
  if (raw.version !== 1) {
    errors.push("version은 1이어야 해요.");
  }

  const title = validateLength(errors, "pack.title", text(raw.title), LIMITS.packTitle, {
    label: "팩 제목",
  });
  const description = validateLength(errors, "pack.description", text(raw.description), LIMITS.packDescription, {
    label: "팩 설명",
  });

  if (raw.isSample !== undefined && typeof raw.isSample !== "boolean") {
    errors.push("isSample은 true 또는 false여야 해요.");
  }
  const isSample = typeof raw.isSample === "boolean" ? raw.isSample : false;

  let publishedAt = text(raw.publishedAt);
  if (!publishedAt) {
    if (kind === "custom") {
      publishedAt = options.today && isValidDateString(options.today) ? options.today : localDateString();
    } else {
      errors.push("publishedAt: 공개일이 필요해요.");
    }
  } else if (!isValidDateString(publishedAt)) {
    errors.push("publishedAt: 공개일은 YYYY-MM-DD 형식의 실제 날짜여야 해요.");
  }

  // 출처
  const sources: Source[] = [];
  const sourceIds = new Set<string>();
  if (!Array.isArray(raw.sources) || raw.sources.length === 0) {
    errors.push("sources: 팩에 출처 목록이 1개 이상 있어야 해요.");
  } else {
    raw.sources.forEach((item, index) => {
      const source = validateSource(errors, item, index);
      if (!source) return;
      if (sourceIds.has(source.id)) {
        errors.push(`출처 ${index + 1}: id가 겹쳐요.`);
        return;
      }
      sourceIds.add(source.id);
      sources.push(source);
    });
  }

  // 표현
  const rawEntries = raw.entries;
  if (!Array.isArray(rawEntries)) {
    errors.push("entries: 표현 목록이 필요해요.");
    return { ok: false, errors };
  }
  const maxEntries = kind === "builtin" ? Math.max(...BUILTIN_PACK_SIZES) : LIMITS.customEntries;
  const validBuiltinSize = (BUILTIN_PACK_SIZES as readonly number[]).includes(rawEntries.length);
  if (kind === "builtin" && !validBuiltinSize) {
    errors.push(`내장 팩은 표현이 60개 또는 120개여야 해요. (현재 ${rawEntries.length}개)`);
  }
  if (kind === "custom" && rawEntries.length === 0) {
    errors.push("교사 팩에는 표현이 1개 이상 있어야 해요.");
  }
  if (rawEntries.length > maxEntries) {
    errors.push(
      kind === "custom"
        ? `교사 팩에는 표현을 ${LIMITS.customEntries}개까지 넣을 수 있어요. (현재 ${rawEntries.length}개)`
        : `내장 팩에는 표현을 ${maxEntries}개까지 넣을 수 있어요.`,
    );
  }

  const seenIds = new Set<string>();
  const seenWords = new Set<string>();
  const existingIds = new Set(options.existingIds ?? []);
  const entries: DialectEntry[] = [];
  rawEntries.forEach((item, index) => {
    const entry = validateEntry(
      errors,
      item,
      index,
      sourceIds,
      seenIds,
      seenWords,
      kind === "custom" ? existingIds : new Set(),
      kind,
      kind === "custom" ? "가져온 표현" : "내장 표현",
    );
    if (entry) entries.push(entry);
  });

  if (kind === "builtin" && validBuiltinSize) {
    const perRegion = rawEntries.length / REGION_IDS.length;
    for (const regionId of REGION_IDS) {
      const count = entries.filter((entry) => entry.acceptedRegions[0] === regionId).length;
      if (count !== perRegion) {
        errors.push(`${REGIONS[regionId].name} 권역 표현이 ${perRegion}개여야 해요. (현재 ${count}개)`);
      }
    }
  }

  // 팩 ID
  let packId = text(raw.packId);
  if (!packId) {
    if (kind === "builtin") {
      errors.push("packId: 팩 id가 필요해요.");
    } else {
      packId = `custom-${fnv1a(JSON.stringify({ title, ids: rawEntries.map((item) => (isRecord(item) ? text(item.id) : "")) })).toString(16)}`;
    }
  } else if (!/^[a-z0-9][a-z0-9-]{1,59}$/.test(packId)) {
    errors.push("packId는 영문 소문자·숫자·하이픈으로 2~60자여야 해요.");
  }
  if (kind === "custom" && options.existingPackIds) {
    const existingPackIds = new Set(options.existingPackIds);
    if (existingPackIds.has(packId)) {
      errors.push("packId: 이미 저장된 팩과 id가 겹쳐요. 다른 packId를 써 주세요.");
    }
  }

  if (errors.length > 0) return { ok: false, errors };

  return {
    ok: true,
    pack: {
      format: "dialect-pack",
      version: 1,
      packId,
      title,
      description,
      isSample,
      publishedAt,
      sources,
      entries,
    },
  };
}

/**
 * 검증 오류의 필드 이름을 교사가 읽기 쉬운 말로 바꾼다.
 * 저장·검증 결과 자체는 바꾸지 않고 화면에 보여 줄 때만 쓴다.
 */
export function humanizePackError(error: string): string {
  return error
    .replace(/review\.reviewers\[(\d+)\]/g, "검토자 $1")
    .replace(/acceptedRegions\[(\d+)\]/g, "주로 쓰는 지역 $1")
    .replace(/sources\[(\d+)\]/g, "출처 $1")
    .replace(/source\.title/g, "출처 자료명")
    .replace(/source\.publisher/g, "출처 기관")
    .replace(/review\.reviewedAt/g, "검토일")
    .replace(/review\.note/g, "검토 메모")
    .replace(/review\.reviewers/g, "검토자")
    .replace(/acceptedRegions/g, "주로 쓰는 지역")
    .replace(/reviewStatus/g, "검토 상태")
    .replace(/exampleDialect/g, "지역 말 예문")
    .replace(/exampleStandard/g, "표준어 예문")
    .replace(/cultureNote/g, "문화 메모")
    .replace(/publishedAt/g, "공개일")
    .replace(/speakerCredit/g, "화자 표기")
    .replace(/durationSec/g, "음원 길이")
    .replace(/packId/g, "팩 ID")
    .replace(/pack\.title/g, "팩 제목")
    .replace(/pack\.description/g, "팩 설명")
    .replace(/ audio 화자 표기/g, " 음원 화자 표기")
    .replace(/ audio: /g, " 음원: ")
    .replace(/\.word\b/g, " 지역 말")
    .replace(/\bword\b/g, "지역 말")
    .replace(/\bstandard\b/g, "표준어 뜻")
    .replace(/\bhint\b/g, "힌트")
    .replace(/\bsources\b/g, "출처")
    .replace(/\bentries\b/g, "표현")
    .replace(/\breviewers\b/g, "검토자")
    .replace(/\bpublisher\b/g, "출처 기관")
    .replace(/\bretrievedAt\b/g, "확인일")
    .replace(/\burl\b/g, "주소")
    .replace(/검토자: 검토자 역할/g, "검토자: 역할");
}
