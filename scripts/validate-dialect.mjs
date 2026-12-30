#!/usr/bin/env node
/**
 * 방언 지도 콘텐츠 팩 검증 스크립트.
 * 사용:
 *   node scripts/validate-dialect.mjs
 *   node scripts/validate-dialect.mjs --production
 *
 * --production 은 예시 데이터(isSample: true)를 배포 팩으로 거부한다.
 * 실제 배포 전에는 docs/DATA_GUIDE.md 에 따라 사람 검수를 마치고 isSample: false 로 바꿔야 한다.
 */
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const production = process.argv.includes("--production");

const REGION_IDS = ["capital", "gangwon", "chungcheong", "jeolla", "gyeongsang", "jeju"];
const REGION_NAMES = {
  capital: "수도권",
  gangwon: "강원",
  chungcheong: "충청",
  jeolla: "전라",
  gyeongsang: "경상",
  jeju: "제주",
};
const CATEGORY_IDS = ["greeting", "daily", "food", "nature", "exclamation", "action", "family"];
const LICENSES = ["CC0-1.0", "CC-BY-4.0", "written-consent"];
const BANNED = [
  { re: /사투리/, label: '비하 프레이밍("사투리")' },
  { re: /틀린\s*말|틀린말/, label: '비하 프레이밍("틀린 말")' },
  { re: /이상한\s*말|이상한말/, label: '비하 프레이밍("이상한 말")' },
  { re: /촌놈|촌년|촌사람|시골티/, label: "지역 비하 표현" },
  { re: /홍어충|라도충|전라디언|경상디언|깡패/, label: "지역 비하 표현" },
  { re: /좌빨|수꼴|빨갱이|종북|매국노|정치인|대통령/, label: "정치 편향 표현" },
  { re: /섹스|야동|음란|성인물|살인|자살|마약/, label: "성적·폭력 표현" },
];

const errors = [];
const warnings = [];

function len(value) {
  return [...String(value ?? "")].length;
}

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isValidDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function checkBanned(path, value) {
  if (typeof value !== "string" || !value) return;
  for (const { re, label } of BANNED) {
    if (re.test(value)) errors.push(`${path}: 쓸 수 없는 표현 (${label})`);
  }
}

function checkText(path, value, max, required = true) {
  if (typeof value !== "string" || (required && !value.trim())) {
    if (required) errors.push(`${path}: 꼭 필요한 문자열이에요.`);
    return;
  }
  if (len(value.trim()) > max) {
    errors.push(`${path}: ${max}자 이하로 써 주세요. (현재 ${len(value.trim())}자)`);
  }
  checkBanned(path, value.trim());
}

function validateSources(pack, prefix = "") {
  if (!Array.isArray(pack.sources) || pack.sources.length === 0) {
    errors.push(`${prefix}sources: 출처 목록이 1개 이상 있어야 해요.`);
    return new Map();
  }
  const map = new Map();
  pack.sources.forEach((source, index) => {
    const p = `${prefix}sources[${index}]`;
    if (!isRecord(source)) {
      errors.push(`${p}: 객체여야 해요.`);
      return;
    }
    if (typeof source.id !== "string" || !/^[a-z0-9][a-z0-9-]{1,59}$/.test(source.id)) {
      errors.push(`${p}.id: 영문 소문자·숫자·하이픈 2~60자여야 해요.`);
    } else if (map.has(source.id)) {
      errors.push(`${p}.id: 출처 id가 겹쳐요.`);
    } else {
      map.set(source.id, source);
    }
    checkText(`${p}.title`, source.title, 100);
    checkText(`${p}.publisher`, source.publisher, 60);
    if (source.url !== undefined && source.url !== "") {
      if (typeof source.url !== "string" || !/^https:\/\/[^\s]+$/.test(source.url)) {
        errors.push(`${p}.url: https 주소만 넣을 수 있어요.`);
      }
    }
    if (!isValidDate(source.retrievedAt)) {
      errors.push(`${p}.retrievedAt: YYYY-MM-DD 형식의 실제 날짜여야 해요.`);
    }
  });
  return map;
}

function validateEntries(pack, sourceMap, { kind, prefix = "" }) {
  const BUILTIN_SIZES = [60, 120];
  if (!Array.isArray(pack.entries)) {
    errors.push(`${prefix}entries: 표현 목록이 필요해요.`);
    return [];
  }
  const builtinSizeValid = BUILTIN_SIZES.includes(pack.entries.length);
  const perRegion = kind === "builtin" && builtinSizeValid ? pack.entries.length / 6 : null;
  if (kind === "builtin" && !builtinSizeValid) {
    errors.push(`내장 팩은 표현이 60개 또는 120개여야 해요. (현재 ${pack.entries.length}개)`);
  }
  if (kind === "custom") {
    if (pack.entries.length === 0) errors.push(`${prefix}entries: 표현이 1개 이상 있어야 해요.`);
    if (pack.entries.length > 30) errors.push(`${prefix}entries: 표현은 30개 이하여야 해요. (현재 ${pack.entries.length}개)`);
  }

  const ids = new Set();
  const wordKeys = new Set();
  const regionCounts = Object.fromEntries(REGION_IDS.map((id) => [id, 0]));
  const entries = [];

  pack.entries.forEach((entry, index) => {
    const p = `${prefix}entries[${index}]${isRecord(entry) && entry.id ? `(${entry.id})` : ""}`;
    if (!isRecord(entry)) {
      errors.push(`${p}: 객체여야 해요.`);
      return;
    }
    if (typeof entry.id !== "string" || !/^[a-z0-9][a-z0-9-]{1,59}$/.test(entry.id)) {
      errors.push(`${p}.id: 영문 소문자·숫자·하이픈 2~60자여야 해요.`);
    } else if (ids.has(entry.id)) {
      errors.push(`${p}.id: id가 겹쳐요.`);
    } else {
      ids.add(entry.id);
    }

    checkText(`${p}.word`, entry.word, 20);
    checkText(`${p}.standard`, entry.standard, 40);
    checkText(`${p}.exampleDialect`, entry.exampleDialect, 60);
    checkText(`${p}.exampleStandard`, entry.exampleStandard, 60);
    checkText(`${p}.cultureNote`, entry.cultureNote, 100);
    if (entry.hint !== undefined && entry.hint !== "") checkText(`${p}.hint`, entry.hint, 80, false);

    if (
      typeof entry.standard === "string" &&
      entry.standard.trim() &&
      typeof entry.exampleStandard === "string" &&
      !entry.exampleStandard.includes(entry.standard.trim())
    ) {
      errors.push(`${p}.exampleStandard: 표준어 뜻이 예문에 그대로 들어 있어야 빈칸 문제를 만들 수 있어요.`);
    }
    if (
      kind === "builtin" &&
      typeof entry.word === "string" &&
      entry.word.trim() &&
      typeof entry.exampleDialect === "string" &&
      !entry.exampleDialect.includes(entry.word.trim())
    ) {
      warnings.push(`${p}.exampleDialect: 지역 말 표기(${entry.word})가 예문에 그대로 보이지 않아요.`);
    }

    if (!Array.isArray(entry.acceptedRegions) || entry.acceptedRegions.length < 1 || entry.acceptedRegions.length > 3) {
      errors.push(`${p}.acceptedRegions: 1~3개의 권역이 필요해요.`);
    } else {
      const seen = new Set();
      for (const region of entry.acceptedRegions) {
        if (!REGION_IDS.includes(region)) {
          errors.push(`${p}.acceptedRegions: 알 수 없는 권역 ${region}`);
        } else if (seen.has(region)) {
          errors.push(`${p}.acceptedRegions: 같은 권역이 겹쳐요 (${region}).`);
        }
        seen.add(region);
      }
      const primary = entry.acceptedRegions[0];
      if (REGION_IDS.includes(primary)) regionCounts[primary] += 1;
      if (typeof entry.word === "string" && REGION_IDS.includes(primary)) {
        const key = `${primary}|${entry.word.trim().replace(/\s+/g, " ").toLowerCase()}`;
        if (wordKeys.has(key)) errors.push(`${p}.word: 같은 권역에 같은 표현이 이미 있어요.`);
        wordKeys.add(key);
      }
    }

    if (!CATEGORY_IDS.includes(entry.category)) {
      errors.push(`${p}.category: 알 수 없는 분류 ${entry.category}`);
    }

    if (!Array.isArray(entry.sources) || entry.sources.length === 0) {
      errors.push(`${p}.sources: 출처가 1개 이상 필요해요.`);
    } else {
      for (const sourceId of entry.sources) {
        if (typeof sourceId !== "string" || !sourceMap.has(sourceId)) {
          errors.push(`${p}.sources: 팩에 없는 출처 id ${sourceId}`);
        }
      }
      if (new Set(entry.sources).size !== entry.sources.length) {
        errors.push(`${p}.sources: 같은 출처가 겹쳐요.`);
      }
    }

    if (!isRecord(entry.review)) {
      errors.push(`${p}.review: 검토 정보가 필요해요.`);
    } else {
      if (!Array.isArray(entry.review.reviewers) || entry.review.reviewers.length < 1) {
        errors.push(`${p}.review.reviewers: 검토자 역할이 1명 이상 필요해요.`);
      } else {
        entry.review.reviewers.forEach((reviewer, i) => {
          if (typeof reviewer !== "string" || !reviewer.trim()) {
            errors.push(`${p}.review.reviewers[${i}]: 빈 값은 넣을 수 없어요.`);
          } else {
            checkText(`${p}.review.reviewers[${i}]`, reviewer, 60);
          }
        });
      }
      if (!isValidDate(entry.review.reviewedAt)) {
        errors.push(`${p}.review.reviewedAt: YYYY-MM-DD 형식의 실제 날짜여야 해요.`);
      }
      if (entry.review.note !== undefined && entry.review.note !== "") {
        checkText(`${p}.review.note`, entry.review.note, 200, false);
      }
    }

    if (entry.reviewStatus !== "reviewed") {
      errors.push(`${p}.reviewStatus: reviewed만 배포·가져오기 팩에 넣을 수 있어요. (현재 ${JSON.stringify(entry.reviewStatus)})`);
    }

    if (entry.audio !== undefined) {
      validateAudio(entry.audio, `${p}.audio`, kind);
    }
    entries.push(entry);
  });

  if (kind === "builtin" && perRegion !== null) {
    for (const regionId of REGION_IDS) {
      if (regionCounts[regionId] !== perRegion) {
        errors.push(`${REGION_NAMES[regionId]} 권역 표현이 ${perRegion}개여야 해요. (현재 ${regionCounts[regionId]}개)`);
      }
    }
  }
  return entries;
}

function base64ByteLength(base64) {
  if (typeof base64 !== "string" || !/^[A-Za-z0-9+/]+={0,2}$/.test(base64) || base64.length % 4 !== 0) return null;
  const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
  return (base64.length / 4) * 3 - padding;
}

function validateAudio(audio, p, kind) {
  if (!isRecord(audio)) {
    errors.push(`${p}: 객체여야 해요.`);
    return;
  }
  if (typeof audio.durationSec !== "number" || !(audio.durationSec > 0) || audio.durationSec > 3) {
    errors.push(`${p}.durationSec: 0초보다 길고 3초 이하여야 해요.`);
  }
  const isBundlePath = typeof audio.src === "string" && /^(?:\/)?audio\/dialect\/[a-z0-9][a-z0-9_-]*\.(?:mp3|ogg)$/i.test(audio.src);
  const dataMatch = typeof audio.src === "string" ? /^data:audio\/(mpeg|ogg);base64,([A-Za-z0-9+/]+={0,2})$/.exec(audio.src) : null;
  if (kind === "builtin") {
    if (!isBundlePath) {
      errors.push(`${p}.src: audio/dialect/ 아래의 mp3 또는 ogg 파일이어야 해요.`);
    } else {
      const file = resolve(root, "public", audio.src.replace(/^\/+/, ""));
      if (!existsSync(file)) {
        errors.push(`${p}.src: 음원 파일이 없어요 (${audio.src}).`);
      } else if (statSync(file).size > 30 * 1024) {
        errors.push(`${p}.src: 음원 파일이 30KB를 넘어요 (${statSync(file).size} bytes).`);
      }
    }
  } else if (!isBundlePath) {
    if (!dataMatch) {
      errors.push(`${p}.src: 음원은 audio/dialect/ 아래 파일이거나 30KB 이하의 data:audio/mpeg·ogg 형식이어야 해요.`);
    } else {
      const bytes = base64ByteLength(dataMatch[2]);
      if (bytes === null) {
        errors.push(`${p}.src: 음원 데이터가 올바른 base64 형식이 아니에요.`);
      } else if (bytes > 30 * 1024) {
        errors.push(`${p}.src: 음원 파일이 30KB를 넘어요 (${bytes} bytes).`);
      }
    }
  }
  checkText(`${p}.speakerCredit`, audio.speakerCredit, 80);
  if (!LICENSES.includes(audio.license)) {
    errors.push(`${p}.license: ${LICENSES.join(", ")} 중 하나여야 해요.`);
  }
}

function validateCommon(pack, prefix = "") {
  if (!isRecord(pack)) {
    errors.push(`${prefix}팩은 JSON 객체여야 해요.`);
    return false;
  }
  if (pack.format !== "dialect-pack") errors.push(`${prefix}format은 "dialect-pack"이어야 해요.`);
  if (pack.version !== 1) errors.push(`${prefix}version은 1이어야 해요.`);
  checkText(`${prefix}title`, pack.title, 60);
  checkText(`${prefix}description`, pack.description, 240);
  if (typeof pack.isSample !== "boolean") errors.push(`${prefix}isSample은 true 또는 false여야 해요.`);
  if (!isValidDate(pack.publishedAt)) errors.push(`${prefix}publishedAt: YYYY-MM-DD 형식의 실제 날짜여야 해요.`);
  return true;
}

// 1) 내장 팩
const builtinPath = resolve(root, "src/data/dialect-pack.json");
let builtin;
try {
  builtin = JSON.parse(readFileSync(builtinPath, "utf8"));
} catch (error) {
  errors.push(`내장 팩을 읽지 못했어요: ${error.message}`);
}

if (builtin) {
  if (validateCommon(builtin)) {
    if (typeof builtin.packId !== "string" || !/^[a-z0-9][a-z0-9-]{1,59}$/.test(builtin.packId)) {
      errors.push("packId: 영문 소문자·숫자·하이픈 2~60자여야 해요.");
    }
    const sourceMap = validateSources(builtin);
    validateEntries(builtin, sourceMap, { kind: "builtin" });
    if (builtin.isSample === true) {
      if (production) {
        errors.push(
          "배포 팩 검증 실패: 내장 팩이 예시 데이터(isSample: true)입니다. docs/DATA_GUIDE.md 에 따라 지역 화자·국어 교사 검수를 마치고 실제 팩으로 교체해 주세요.",
        );
      } else {
        warnings.push(
          "내장 팩은 예시 데이터(isSample: true)입니다. 화면·인쇄물에 예시 데이터 배지가 표시되며, 실제 배포 전 사람 검수가 필요합니다.",
        );
      }
    }
  }
}

// 2) 교사 팩 형식 예시
const examplePath = resolve(root, "public/examples/custom-pack-example.json");
if (!existsSync(examplePath)) {
  errors.push("public/examples/custom-pack-example.json 예시 파일이 없어요.");
} else {
  try {
    const example = JSON.parse(readFileSync(examplePath, "utf8"));
    if (validateCommon(example, "예시 팩: ")) {
      const sourceMap = validateSources(example, "예시 팩: ");
      const entries = validateEntries(example, sourceMap, { kind: "custom", prefix: "예시 팩: " });
      if (entries.length > 30) errors.push("예시 팩: 표현이 30개를 넘어요.");
    }
  } catch (error) {
    errors.push(`교사 팩 예시를 읽지 못했어요: ${error.message}`);
  }
}

for (const warning of warnings) console.warn(`⚠️  ${warning}`);
if (errors.length > 0) {
  console.error(`\n❌ 콘텐츠 검증 실패 (${errors.length}개)`);
  for (const error of errors) console.error(`  - ${error}`);
  process.exit(1);
}

const countByRegion = Object.fromEntries(REGION_IDS.map((id) => [id, 0]));
if (builtin) {
  for (const entry of builtin.entries) countByRegion[entry.acceptedRegions[0]] += 1;
}
console.log("✅ 콘텐츠 검증 통과");
console.log(`   - 내장 팩: ${len(builtin.title)}자 제목, 표현 ${builtin.entries.length}개`);
console.log(
  `   - 권역별: ${REGION_IDS.map((id) => `${REGION_NAMES[id]} ${countByRegion[id]}개`).join(" · ")}`,
);
console.log(`   - 출처 ${builtin.sources.length}개 · 음원 ${builtin.entries.filter((e) => e.audio).length}개`);
console.log(`   - 모드: ${production ? "배포 팩 검증" : "예시 데이터 포함 검증"}`);
