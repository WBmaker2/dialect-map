import {
  sanitizeSettings,
  type DialectPack,
  type Settings,
} from "./types";
import { isValidDateString, validateDialectPack } from "./entries";
import { MAX_CUSTOM_PACKS } from "./custom-pack";

export const BACKUP_FORMAT = "dialect-map-backup";
export const BACKUP_VERSION = 1;
export const MAX_BACKUP_FILE_BYTES = 5 * 1024 * 1024;

export type BackupData = {
  format: typeof BACKUP_FORMAT;
  version: typeof BACKUP_VERSION;
  exportedAt: string;
  collection: string[];
  reviewList: string[];
  settings: Settings;
  customPacks: DialectPack[];
};

export type BackupInput = {
  collection: string[];
  reviewList: string[];
  settings: Settings;
  customPacks: DialectPack[];
};

export type ValidateBackupOptions = {
  today?: string;
  existingIds?: Iterable<string>;
  existingPackIds?: Iterable<string>;
};

export type ValidateBackupResult =
  | { ok: true; backup: BackupData }
  | { ok: false; errors: string[] };

export function createBackup(input: BackupInput, exportedAt: string): string {
  const data: BackupData = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt,
    collection: [...new Set(input.collection)],
    reviewList: [...new Set(input.reviewList)],
    settings: sanitizeSettings(input.settings),
    customPacks: input.customPacks,
  };
  return JSON.stringify(data, null, 2) + "\n";
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function stringList(raw: unknown): string[] {
  return Array.isArray(raw) ? raw.filter((item): item is string => typeof item === "string") : [];
}

/**
 * 백업 JSON을 검증한다. 설정은 안전한 기본값으로 되살리고,
 * 교사 팩은 가져오기와 같은 규칙(출처·검토·길이·금칙어·음원)으로 다시 검증한다.
 */
export function validateBackup(
  raw: unknown,
  options: ValidateBackupOptions = {},
): ValidateBackupResult {
  const errors: string[] = [];
  if (!isRecord(raw)) return { ok: false, errors: ["백업 파일은 JSON 객체여야 해요."] };
  if (raw.format !== BACKUP_FORMAT) errors.push('백업 파일 형식이 올바르지 않아요. (format은 "dialect-map-backup")');
  if (raw.version !== BACKUP_VERSION) errors.push("지원하지 않는 백업 버전이에요.");

  let exportedAt = "2026-12-30";
  if (typeof raw.exportedAt === "string" && isValidDateString(raw.exportedAt)) {
    exportedAt = raw.exportedAt;
  } else if (raw.exportedAt !== undefined) {
    errors.push("백업 날짜(exportedAt)가 올바르지 않아요.");
  }

  if (!Array.isArray(raw.collection) || !raw.collection.every((item) => typeof item === "string")) {
    errors.push("도감 목록(collection)이 문자열 배열이 아니에요.");
  }
  if (!Array.isArray(raw.reviewList) || !raw.reviewList.every((item) => typeof item === "string")) {
    errors.push("다시 볼 말 목록(reviewList)이 문자열 배열이 아니에요.");
  }
  const settings = sanitizeSettings(raw.settings);

  const packs: DialectPack[] = [];
  if (!Array.isArray(raw.customPacks)) {
    errors.push("교사 팩 목록(customPacks)이 배열이 아니에요.");
  } else if (raw.customPacks.length > MAX_CUSTOM_PACKS) {
    errors.push(`백업에는 교사 팩을 최대 ${MAX_CUSTOM_PACKS}개까지 넣을 수 있어요.`);
  } else {
    const usedEntryIds = new Set(options.existingIds ?? []);
    const usedPackIds = new Set(options.existingPackIds ?? []);
    raw.customPacks.forEach((item, index) => {
      const result = validateDialectPack(item, {
        kind: "custom",
        today: options.today,
        existingIds: usedEntryIds,
        existingPackIds: usedPackIds,
      });
      if (!result.ok) {
        errors.push(`교사 팩 ${index + 1}: ${result.errors.join(" / ")}`);
        return;
      }
      packs.push(result.pack);
      usedPackIds.add(result.pack.packId);
      for (const entry of result.pack.entries) usedEntryIds.add(entry.id);
    });
  }

  if (errors.length > 0) return { ok: false, errors };
  return {
    ok: true,
    backup: {
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt,
      collection: stringList(raw.collection),
      reviewList: stringList(raw.reviewList),
      settings,
      customPacks: packs,
    },
  };
}

export function parseBackupText(
  text: string,
  options: ValidateBackupOptions = {},
): ValidateBackupResult {
  if (new TextEncoder().encode(text).length > MAX_BACKUP_FILE_BYTES) {
    return { ok: false, errors: ["백업 파일이 너무 커요. 5MB 이하의 파일을 올려 주세요."] };
  }
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, errors: ["백업 파일을 읽지 못했어요. 파일이 손상되지 않았는지 확인해 주세요."] };
  }
  return validateBackup(raw, options);
}
