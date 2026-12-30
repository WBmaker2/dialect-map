import {
  DEFAULT_SETTINGS,
  type DialectEntry,
  type DialectPack,
  type QuizMode,
  type QuizResult,
  type QuizSession,
  type RegionId,
  type ResolvedEntry,
  type Settings,
} from "../domain/types";
import { builtinPack as builtinPackData } from "../data/dialect-pack";
import {
  collect,
  normalizeCollection,
} from "../domain/collection";
import {
  localDateString,
  resolveEntries,
  todayEntry,
} from "../domain/entries";
import {
  buildQuizSession,
  gradeAnswer,
  isQuizSession,
} from "../domain/quiz";
import {
  importCustomPack as validateAndImportCustomPack,
  type ImportPackResult,
} from "../domain/custom-pack";
import {
  createBackup,
  validateBackup,
} from "../domain/backup";
import {
  clearAllLocal,
  clearSession,
  loadCollection,
  loadCustomPacks,
  loadReviewList,
  loadSession,
  loadSettings,
  saveCollection,
  saveCustomPacks,
  saveReviewList,
  saveSession,
  saveSettings,
  sanitizeSettings,
} from "../storage/local";
import { parseRoute, type Route } from "./router";

export type StartQuizOptions = {
  mode: QuizMode | "mixed";
  region: RegionId | "all";
  count: number;
  seed?: number;
  challenge?: boolean;
};

export type ImportBackupResult =
  | { ok: true }
  | { ok: false; errors: string[] };

export function applySettingsToDocument(settings: Settings): void {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.dataset.theme = settings.theme;
  root.dataset.fontSize = settings.fontSize;
  root.dataset.reducedMotion = String(settings.reducedMotion);
}

/**
 * 앱의 단일 상태 저장소.
 * 상태가 바뀌면 구독한 화면 렌더러에게 알리고, 영속화가 필요한 값만 저장소에 기록한다.
 * 퀴즈 결과(맞힌 개수)는 메모리에만 둔다.
 */
export class AppStore {
  readonly builtinPack: DialectPack;
  collection: string[];
  reviewList: string[];
  settings: Settings;
  customPacks: DialectPack[];
  allEntries: ResolvedEntry[] = [];
  quizSession: QuizSession | null = null;
  quizResult: QuizResult | null = null;
  route: Route = parseRoute("#/home");

  private entryMap = new Map<string, ResolvedEntry>();
  private readonly listeners = new Set<() => void>();

  constructor(builtin: DialectPack = builtinPackData) {
    this.builtinPack = builtin;
    this.collection = normalizeCollection(loadCollection());
    this.reviewList = normalizeCollection(loadReviewList());
    this.settings = loadSettings();
    this.customPacks = this.validateStoredCustomPacks(loadCustomPacks());
    this.rebuildIndex();
    this.quizSession = this.restoreSession(loadSession());
    applySettingsToDocument(this.settings);
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  notify(): void {
    for (const listener of this.listeners) listener();
  }

  setRoute(route: Route): void {
    this.route = route;
  }

  private validateStoredCustomPacks(packs: DialectPack[]): DialectPack[] {
    const builtinIds = new Set(this.builtinPack.entries.map((entry) => entry.id));
    const builtinPackIds = new Set([this.builtinPack.packId]);
    const valid: DialectPack[] = [];
    const usedEntryIds = new Set(builtinIds);
    const usedPackIds = new Set(builtinPackIds);
    for (const pack of packs) {
      if (valid.length >= 5) break;
      if (usedPackIds.has(pack.packId)) continue;
      if (pack.entries.some((entry) => usedEntryIds.has(entry.id))) continue;
      valid.push(pack);
      usedPackIds.add(pack.packId);
      for (const entry of pack.entries) usedEntryIds.add(entry.id);
    }
    return valid;
  }

  private rebuildIndex(): void {
    this.allEntries = resolveEntries(this.builtinPack, this.customPacks);
    const map = new Map<string, ResolvedEntry>();
    for (const resolved of this.allEntries) map.set(resolved.entry.id, resolved);
    this.entryMap = map;
  }

  getResolvedEntry(entryId: string): ResolvedEntry | undefined {
    return this.entryMap.get(entryId);
  }

  getEntry(entryId: string): DialectEntry | undefined {
    return this.entryMap.get(entryId)?.entry;
  }

  getEntries(): DialectEntry[] {
    return this.allEntries.map((resolved) => resolved.entry);
  }

  localDate(): string {
    return localDateString();
  }

  /** 홈을 열 때 오늘의 표현을 도감에 담는다. 렌더 중 재진입을 막기 위해 notify하지 않는다. */
  ensureTodayCollected(): ResolvedEntry {
    const entry = todayEntry(this.builtinPack.entries, this.localDate());
    this.collectSilently(entry.id);
    const resolved = this.getResolvedEntry(entry.id);
    if (!resolved) throw new Error("오늘의 표현을 찾을 수 없습니다.");
    return resolved;
  }

  private collectSilently(entryId: string): boolean {
    if (!this.entryMap.has(entryId)) return false;
    const next = collect(this.collection, entryId);
    if (next.length === this.collection.length) return false;
    this.collection = next;
    saveCollection(next);
    return true;
  }

  collectEntry(entryId: string): boolean {
    const changed = this.collectSilently(entryId);
    if (changed) this.notify();
    return changed;
  }

  /** 틀린 문제의 표현을 ‘다시 볼 말’에 조용히 담는다. */
  private addToReviewSilently(entryId: string): boolean {
    if (!this.entryMap.has(entryId) || this.reviewList.includes(entryId)) return false;
    this.reviewList = [...this.reviewList, entryId];
    saveReviewList(this.reviewList);
    return true;
  }

  removeFromReview(entryId: string): void {
    if (!this.reviewList.includes(entryId)) return;
    this.reviewList = this.reviewList.filter((id) => id !== entryId);
    saveReviewList(this.reviewList);
    this.notify();
  }

  clearReviewList(): void {
    if (this.reviewList.length === 0) return;
    this.reviewList = [];
    saveReviewList([]);
    this.notify();
  }

  exportBackupText(): string {
    return createBackup(
      {
        collection: this.collection,
        reviewList: this.reviewList,
        settings: this.settings,
        customPacks: this.customPacks,
      },
      this.localDate(),
    );
  }

  /**
   * 백업 파일을 검증하고 이 기기의 데이터를 백업 내용으로 바꾼다.
   * 도감·다시 볼 말은 지금 존재하는 표현만 남기고, 진행 중인 퀴즈는 정리한다.
   */
  importBackup(raw: unknown): ImportBackupResult {
    const result = validateBackup(raw, {
      today: this.localDate(),
      existingIds: this.builtinPack.entries.map((entry) => entry.id),
      existingPackIds: [this.builtinPack.packId],
    });
    if (!result.ok) return result;
    const { backup } = result;
    const validIds = new Set<string>([
      ...this.builtinPack.entries.map((entry) => entry.id),
      ...backup.customPacks.flatMap((pack) => pack.entries.map((entry) => entry.id)),
    ]);
    const collection = [...new Set(backup.collection.filter((id) => validIds.has(id)))];
    const reviewList = [...new Set(backup.reviewList.filter((id) => validIds.has(id)))];

    const previous = {
      customPacks: this.customPacks,
      collection: this.collection,
      reviewList: this.reviewList,
      settings: this.settings,
    };
    const saved =
      saveCustomPacks(backup.customPacks) &&
      saveCollection(collection) &&
      saveReviewList(reviewList) &&
      saveSettings(backup.settings);
    if (!saved) {
      // 저장 공간 부족 등으로 중간에 실패하면 이전 저장 값으로 되돌린다.
      saveCustomPacks(previous.customPacks);
      saveCollection(previous.collection);
      saveReviewList(previous.reviewList);
      saveSettings(previous.settings);
      return {
        ok: false,
        errors: ["이 기기의 저장 공간에 백업을 저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요."],
      };
    }

    this.customPacks = backup.customPacks;
    this.rebuildIndex();
    this.collection = collection;
    this.reviewList = reviewList;
    this.settings = backup.settings;
    this.quizSession = null;
    this.quizResult = null;
    clearSession();
    applySettingsToDocument(this.settings);
    this.notify();
    return { ok: true };
  }

  updateSettings(patch: Partial<Settings>): void {
    this.settings = sanitizeSettings({ ...this.settings, ...patch });
    saveSettings(this.settings);
    applySettingsToDocument(this.settings);
    this.notify();
  }

  resetCollection(): void {
    this.collection = [];
    saveCollection([]);
    this.notify();
  }

  resetAllData(): void {
    clearAllLocal();
    this.collection = [];
    this.reviewList = [];
    this.settings = { ...DEFAULT_SETTINGS };
    this.customPacks = [];
    this.quizSession = null;
    this.quizResult = null;
    this.rebuildIndex();
    applySettingsToDocument(this.settings);
    this.notify();
  }

  importCustomPack(raw: unknown): ImportPackResult {
    const existingIds = this.allEntries.map((resolved) => resolved.entry.id);
    const existingPackIds = [this.builtinPack.packId, ...this.customPacks.map((pack) => pack.packId)];
    const result = validateAndImportCustomPack(
      raw,
      this.customPacks,
      existingIds,
      this.localDate(),
      existingPackIds,
    );
    if (!result.ok) return result;

    const next = [...this.customPacks, result.pack];
    if (!saveCustomPacks(next)) {
      return {
        ok: false,
        errors: ["이 기기의 저장 공간에 팩을 저장하지 못했어요. 브라우저 저장 공간을 확인해 주세요."],
      };
    }
    this.customPacks = next;
    this.rebuildIndex();
    this.notify();
    return result;
  }

  deleteCustomPack(packId: string): void {
    const removedEntryIds = new Set(
      this.customPacks
        .filter((pack) => pack.packId === packId)
        .flatMap((pack) => pack.entries.map((entry) => entry.id)),
    );
    const next = this.customPacks.filter((pack) => pack.packId !== packId);
    if (next.length === this.customPacks.length) return;
    this.customPacks = next;
    saveCustomPacks(next);
    this.rebuildIndex();

    // 팩을 지우면 그 팩에서 모은 말 조각도 도감에서 함께 뺀다(삭제 안내와 같은 동작).
    const nextCollection = this.collection.filter((entryId) => !removedEntryIds.has(entryId));
    if (nextCollection.length !== this.collection.length) {
      this.collection = nextCollection;
      saveCollection(nextCollection);
    }
    const nextReview = this.reviewList.filter((entryId) => !removedEntryIds.has(entryId));
    if (nextReview.length !== this.reviewList.length) {
      this.reviewList = nextReview;
      saveReviewList(nextReview);
    }

    if (this.quizSession?.questions.some((question) => removedEntryIds.has(question.entryId))) {
      this.quizSession = null;
      clearSession();
    }
    if (this.quizResult?.wrongEntryIds.some((entryId) => removedEntryIds.has(entryId))) {
      this.quizResult = null;
    }
    this.notify();
  }

  startQuiz(options: StartQuizOptions): QuizSession {
    const session = buildQuizSession(this.getEntries(), {
      mode: options.mode,
      region: options.region,
      count: options.count,
      seed: options.seed,
      challenge: options.challenge,
    });
    this.quizResult = null;
    this.quizSession = session;
    if (session.questions.length > 0) saveSession(session);
    this.notify();
    return session;
  }

  startSingleQuiz(entryId: string, mode: QuizMode): QuizSession | null {
    const resolved = this.getResolvedEntry(entryId);
    if (!resolved) return null;
    const session = buildQuizSession([resolved.entry], {
      mode,
      region: resolved.entry.acceptedRegions[0] ?? "all",
      count: 1,
    });
    this.quizResult = null;
    this.quizSession = session;
    saveSession(session);
    this.notify();
    return session;
  }

  answerQuestion(pickedId: string): void {
    const session = this.quizSession;
    if (!session) return;
    const question = session.questions[session.index];
    if (!question) return;
    if (session.answers.length > session.index) return;
    if (!question.choices.some((choice) => choice.id === pickedId)) return;

    const correct = gradeAnswer(question, pickedId);
    const next: QuizSession = {
      ...session,
      answers: [
        ...session.answers,
        { entryId: question.entryId, picked: [pickedId], correct },
      ],
    };
    this.quizSession = next;
    this.collectSilently(question.entryId);
    if (!correct) this.addToReviewSilently(question.entryId);
    saveSession(next);
    this.notify();
  }

  nextQuestion(): void {
    const session = this.quizSession;
    if (!session) return;
    if (session.answers.length <= session.index) return;

    if (session.index + 1 >= session.questions.length) {
      this.finishQuiz(session);
      return;
    }
    const next: QuizSession = { ...session, index: session.index + 1 };
    this.quizSession = next;
    saveSession(next);
    this.notify();
  }

  private finishQuiz(session: QuizSession): void {
    const result: QuizResult = {
      total: session.questions.length,
      correctCount: session.answers.filter((answer) => answer.correct).length,
      pieceCount: new Set(session.questions.map((question) => question.entryId)).size,
      wrongEntryIds: session.answers
        .filter((answer) => !answer.correct)
        .map((answer) => answer.entryId),
      mode: session.mode,
      region: session.region,
    };
    this.quizSession = null;
    this.quizResult = result;
    clearSession();
    this.notify();
  }

  dismissQuizResult(): void {
    if (!this.quizResult) return;
    this.quizResult = null;
    this.notify();
  }

  /** 다른 화면으로 이동할 때 결과만 조용히 비운다. 결과는 저장하지 않는다. */
  clearQuizResultSilently(): void {
    this.quizResult = null;
  }

  abandonQuiz(): void {
    this.quizSession = null;
    this.quizResult = null;
    clearSession();
    this.notify();
  }

  private restoreSession(session: QuizSession | null): QuizSession | null {
    if (!session) return null;
    if (!isQuizSession(session)) {
      clearSession();
      return null;
    }
    const valid = session.questions.every((question) => this.entryMap.has(question.entryId));
    if (!valid) {
      clearSession();
      return null;
    }
    return session;
  }
}
