import {
  DEFAULT_SETTINGS,
  type DialectPack,
  type QuizSession,
  type Settings,
} from "../domain/types";
import { normalizeCollection } from "../domain/collection";
import { validateDialectPack } from "../domain/entries";
import { isQuizSession } from "../domain/quiz";

export const STORAGE_KEYS = {
  collection: "dialect-map:v1:collection",
  settings: "dialect-map:v1:settings",
  customPacks: "dialect-map:v1:customPacks",
  session: "dialect-map:v1:session",
} as const;

export type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;

function getLocal(storage?: StorageLike | null): StorageLike | null {
  if (storage !== undefined) return storage;
  try {
    return typeof window !== "undefined" ? window.localStorage : null;
  } catch {
    return null;
  }
}

function getSession(storage?: StorageLike | null): StorageLike | null {
  if (storage !== undefined) return storage;
  try {
    return typeof window !== "undefined" ? window.sessionStorage : null;
  } catch {
    return null;
  }
}

function readFrom<T>(target: StorageLike | null, key: string, fallback: T): T {
  if (!target) return fallback;
  try {
    const raw = target.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeTo(target: StorageLike | null, key: string, value: unknown): boolean {
  if (!target) return false;
  try {
    target.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

export function readJson<T>(key: string, fallback: T, storage?: StorageLike | null): T {
  return readFrom(getLocal(storage), key, fallback);
}

export function writeJson(key: string, value: unknown, storage?: StorageLike | null): boolean {
  return writeTo(getLocal(storage), key, value);
}

export function removeKey(key: string, storage?: StorageLike | null): void {
  const target = getLocal(storage);
  if (!target) return;
  try {
    target.removeItem(key);
  } catch {
    // 저장소를 쓸 수 없어도 앱은 계속 동작해야 한다.
  }
}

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

export function loadSettings(storage?: StorageLike | null): Settings {
  return sanitizeSettings(readJson<unknown>(STORAGE_KEYS.settings, null, storage));
}

export function saveSettings(settings: Settings, storage?: StorageLike | null): boolean {
  return writeJson(STORAGE_KEYS.settings, settings, storage);
}

export function loadCollection(storage?: StorageLike | null): string[] {
  return normalizeCollection(readJson<unknown>(STORAGE_KEYS.collection, [], storage));
}

export function saveCollection(collection: string[], storage?: StorageLike | null): boolean {
  return writeJson(STORAGE_KEYS.collection, [...new Set(collection)], storage);
}

/**
 * 저장된 교사 팩을 다시 검증해 읽는다. 손상되었거나 형식이 맞지 않는 팩은 버린다.
 * 저장소에는 최대 5팩만 남긴다.
 */
export function loadCustomPacks(storage?: StorageLike | null): DialectPack[] {
  const raw = readJson<unknown>(STORAGE_KEYS.customPacks, [], storage);
  if (!Array.isArray(raw)) return [];
  const packs: DialectPack[] = [];
  const packIds: string[] = [];
  const entryIds: string[] = [];
  for (const item of raw) {
    if (packs.length >= 5) break;
    const result = validateDialectPack(item, {
      kind: "custom",
      existingIds: entryIds,
      existingPackIds: packIds,
    });
    if (!result.ok) continue;
    packs.push(result.pack);
    packIds.push(result.pack.packId);
    entryIds.push(...result.pack.entries.map((entry) => entry.id));
  }
  return packs;
}

export function saveCustomPacks(packs: DialectPack[], storage?: StorageLike | null): boolean {
  return writeJson(STORAGE_KEYS.customPacks, packs.slice(0, 5), storage);
}

export function loadSession(storage?: StorageLike | null): QuizSession | null {
  const raw = readFrom(getSession(storage), STORAGE_KEYS.session, null);
  return isQuizSession(raw) ? raw : null;
}

export function saveSession(session: QuizSession, storage?: StorageLike | null): boolean {
  return writeTo(getSession(storage), STORAGE_KEYS.session, session);
}

export function clearSession(storage?: StorageLike | null): void {
  const target = getSession(storage);
  if (!target) return;
  try {
    target.removeItem(STORAGE_KEYS.session);
  } catch {
    // 무시: 세션 저장소를 쓸 수 없어도 앱은 계속 동작한다.
  }
}

/** 테스트와 초기화 버튼에서 쓰는 전체 삭제. */
export function clearAllLocal(
  local: StorageLike | null = getLocal(),
  session: StorageLike | null = getSession(),
): void {
  removeKey(STORAGE_KEYS.collection, local);
  removeKey(STORAGE_KEYS.settings, local);
  removeKey(STORAGE_KEYS.customPacks, local);
  clearSession(session);
}

export function storageSession(): StorageLike | null {
  return getSession();
}
