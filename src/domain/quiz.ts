import {
  QUIZ_MODES,
  REGION_IDS,
  type DialectEntry,
  type QuizAnswer,
  type QuizChoice,
  type QuizMode,
  type QuizQuestion,
  type QuizSession,
  type RegionId,
  type Source,
} from "./types";
import { REGIONS, regionLabelList } from "./regions";
import { fnv1a, primaryRegion, sourceLine, reviewLine } from "./entries";

export type QuizSessionOptions = {
  mode: QuizMode | "mixed";
  region: RegionId | "all";
  count: number;
  seed?: number;
  now?: number;
  /** true면 지도·예문 문제의 힌트를 먼저 숨긴다. */
  challenge?: boolean;
};

export const QUIZ_MODE_LABELS: Record<QuizMode | "mixed", string> = {
  map: "지도에서 찾기",
  meaning: "뜻 고르기",
  example: "예문 채우기",
  mixed: "섞어서",
};

export function quizModeLabel(mode: QuizMode | "mixed"): string {
  return QUIZ_MODE_LABELS[mode];
}

/** mulberry32: 시드가 같으면 같은 순서를 만든다. */
export function createRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffle<T>(items: readonly T[], rng: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

function pickEntries(
  entries: DialectEntry[],
  region: RegionId | "all",
  count: number,
  rng: () => number,
  startShift: number,
): DialectEntry[] {
  const limit = Math.max(0, Math.floor(count));
  if (limit === 0) return [];

  if (region !== "all") {
    const pool = shuffle(
      entries.filter((entry) => primaryRegion(entry) === region),
      rng,
    );
    return pool.slice(0, limit);
  }

  // 전체: 6권역을 번갈아 뽑아 권역이 고르게 섞이도록 한다.
  const groups = REGION_IDS.map((id) =>
    shuffle(
      entries.filter((entry) => primaryRegion(entry) === id),
      rng,
    ),
  );
  const selected: DialectEntry[] = [];
  const start = ((startShift % groups.length) + groups.length) % groups.length;
  while (selected.length < limit) {
    let addedInRound = false;
    for (let offset = 0; offset < groups.length && selected.length < limit; offset += 1) {
      const group = groups[(start + offset) % groups.length]!;
      const next = group.shift();
      if (next) {
        selected.push(next);
        addedInRound = true;
      }
    }
    if (!addedInRound) break;
  }
  return selected;
}

function labelLength(label: string): number {
  return [...label].length;
}

/**
 * 오답 3개를 고른다.
 * 1순위: 같은 분류 + 정답과 권역이 겹치지 않는 표현
 * 2순위: 같은 분류
 * 3순위: 다른 권역의 다른 표현
 * 같은 우선순위 안에서는 글자 길이가 비슷한 순서로, 동률이면 시드에 따른 순서로 고른다.
 */
export function pickDistractors(
  target: DialectEntry,
  pool: DialectEntry[],
  labelOf: (entry: DialectEntry) => string,
  rng: () => number,
  count = 3,
  exclude?: (entry: DialectEntry) => boolean,
): DialectEntry[] {
  const targetLabel = labelOf(target);
  const targetLength = labelLength(targetLabel);
  const targetRegions = new Set(target.acceptedRegions);
  const usedLabels = new Set<string>([targetLabel]);

  const candidates = shuffle(
    pool.filter((entry) => {
      if (entry.id === target.id) return false;
      if (exclude?.(entry)) return false;
      const label = labelOf(entry);
      return Boolean(label) && label !== targetLabel;
    }),
    rng,
  );

  const scored = candidates
    .map((entry) => {
      const label = labelOf(entry);
      const overlaps = entry.acceptedRegions.some((region) => targetRegions.has(region));
      const sameCategory = entry.category === target.category;
      let priority = 3;
      if (sameCategory && !overlaps) priority = 0;
      else if (sameCategory) priority = 1;
      else if (!overlaps) priority = 2;
      const lengthGap = Math.abs(labelLength(label) - targetLength);
      return { entry, label, priority, lengthGap };
    })
    .sort((a, b) => a.priority - b.priority || a.lengthGap - b.lengthGap);

  const picked: DialectEntry[] = [];
  for (const item of scored) {
    if (picked.length >= count) break;
    if (usedLabels.has(item.label)) continue;
    usedLabels.add(item.label);
    picked.push(item.entry);
  }
  return picked;
}

export function blankOutStandard(entry: DialectEntry, blank = "_____"): string {
  if (!entry.standard) return entry.exampleStandard;
  return entry.exampleStandard.replace(entry.standard, blank);
}

function buildQuestion(
  entry: DialectEntry,
  mode: QuizMode,
  pool: DialectEntry[],
  rng: () => number,
): QuizQuestion {
  if (mode === "map") {
    const choices: QuizChoice[] = REGION_IDS.map((id) => ({
      id,
      label: REGIONS[id].name,
    }));
    return {
      entryId: entry.id,
      mode,
      prompt: entry.word,
      ...(entry.hint ? { hint: entry.hint } : {}),
      choices,
      correctIds: [...entry.acceptedRegions],
    };
  }

  if (mode === "meaning") {
    const distractors = pickDistractors(entry, pool, (item) => item.standard, rng);
    const choices = shuffle([entry, ...distractors], rng).map((item) => ({
      id: item.id,
      label: item.standard,
    }));
    return {
      entryId: entry.id,
      mode,
      prompt: entry.word,
      choices,
      correctIds: [entry.id],
    };
  }

  // 예문 빈칸은 같은 뜻의 다른 지역 말(예: 그래이·그려·그래)이 함께 보기로 나오면
  // 정답이 둘 이상이 될 수 있다. 같은 표준어 뜻을 가진 표현은 오답 보기에서 빼고,
  // 대신 표준어 뜻을 힌트로 보여 주어 보기 가운데 답이 하나가 되게 한다.
  const distractors = pickDistractors(
    entry,
    pool,
    (item) => item.word,
    rng,
    3,
    (item) => item.standard === entry.standard,
  );
  const choices = shuffle([entry, ...distractors], rng).map((item) => ({
    id: item.id,
    label: item.word,
  }));
  return {
    entryId: entry.id,
    mode: "example",
    prompt: blankOutStandard(entry),
    hint: `이 지역 말의 뜻은 ‘${entry.standard}’예요.`,
    choices,
    correctIds: [entry.id],
  };
}

export function buildQuizSession(
  entries: DialectEntry[],
  opts: QuizSessionOptions,
): QuizSession {
  const count = Math.max(0, Math.floor(opts.count));
  const seed = (opts.seed ?? (Date.now() ^ Math.floor(Math.random() * 0xffffffff))) >>> 0;
  const rng = createRng(seed);
  const startedAt = opts.now ?? Date.now();
  const selected = pickEntries(entries, opts.region, count, rng, seed);

  const questions: QuizQuestion[] = selected.map((entry, index) => {
    const mode: QuizMode =
      opts.mode === "mixed" ? QUIZ_MODES[index % QUIZ_MODES.length]! : opts.mode;
    return buildQuestion(entry, mode, entries, rng);
  });

  return {
    id: `s-${seed.toString(36)}-${startedAt.toString(36)}`,
    mode: opts.mode,
    region: opts.region,
    questions,
    index: 0,
    answers: [],
    startedAt,
    ...(opts.challenge ? { challenge: true } : {}),
  };
}

export function gradeAnswer(question: QuizQuestion, pickedId: string): boolean {
  return question.correctIds.includes(pickedId);
}

export function buildExplanation(
  entry: DialectEntry,
  sources: Source[] = [],
): {
  regionsLabel: string;
  cultureNote: string;
  sourceLines: string[];
  reviewLine: string;
} {
  const sourceMap = new Map(sources.map((source) => [source.id, source]));
  const sourceLines = entry.sources
    .map((id) => sourceMap.get(id))
    .filter((source): source is Source => Boolean(source))
    .map(sourceLine);

  return {
    regionsLabel: regionLabelList(entry.acceptedRegions),
    cultureNote: entry.cultureNote,
    sourceLines,
    reviewLine: reviewLine(entry.review),
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isChoice(value: unknown): value is QuizChoice {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.label === "string"
  );
}

function isQuestion(value: unknown): value is QuizQuestion {
  if (!isRecord(value)) return false;
  return (
    typeof value.entryId === "string" &&
    (QUIZ_MODES as readonly string[]).includes(String(value.mode)) &&
    typeof value.prompt === "string" &&
    (value.hint === undefined || typeof value.hint === "string") &&
    Array.isArray(value.choices) &&
    value.choices.length > 0 &&
    value.choices.every(isChoice) &&
    Array.isArray(value.correctIds) &&
    value.correctIds.length > 0 &&
    value.correctIds.every((id) => typeof id === "string")
  );
}

function isAnswer(value: unknown): value is QuizAnswer {
  return (
    isRecord(value) &&
    typeof value.entryId === "string" &&
    Array.isArray(value.picked) &&
    value.picked.every((id) => typeof id === "string") &&
    typeof value.correct === "boolean"
  );
}

export function isQuizSession(value: unknown): value is QuizSession {
  if (!isRecord(value)) return false;
  if (typeof value.id !== "string" || typeof value.startedAt !== "number") return false;
  if (
    value.mode !== "mixed" &&
    !(QUIZ_MODES as readonly string[]).includes(String(value.mode))
  ) {
    return false;
  }
  if (value.region !== "all" && !(REGION_IDS as readonly string[]).includes(String(value.region))) {
    return false;
  }
  if (!Array.isArray(value.questions) || value.questions.length === 0) return false;
  if (!value.questions.every(isQuestion)) return false;
  if (value.challenge !== undefined && typeof value.challenge !== "boolean") return false;
  if (!Number.isInteger(value.index) || (value.index as number) < 0 || (value.index as number) >= value.questions.length) {
    return false;
  }
  if (!Array.isArray(value.answers) || !value.answers.every(isAnswer)) return false;
  if (value.answers.length > (value.index as number) + 1) return false;
  return true;
}

/** 같은 세션인지 구분하는 데 쓰는 짧은 키. */
export function sessionEntrySignature(session: QuizSession): string {
  return session.questions.map((question) => `${question.entryId}:${question.mode}`).join("|");
}

export function seedFor(input: string): number {
  return fnv1a(input);
}
