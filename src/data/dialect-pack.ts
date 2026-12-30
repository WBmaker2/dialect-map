import packJson from "./dialect-pack.json";
import type { DialectPack } from "../domain/types";

/**
 * 내장 예시 팩. src/data/dialect-pack.json 이 단일 원본이며
 * scripts/validate-dialect.mjs 가 같은 파일을 검사한다.
 */
export const builtinPack = packJson as unknown as DialectPack;
