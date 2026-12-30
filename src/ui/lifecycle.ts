const pageCleanups: Array<() => void> = [];

/** 화면이 다시 그려지거나 다른 경로로 이동할 때 실행할 정리 작업(오디오 구독 해제 등)을 등록한다. */
export function registerCleanup(fn: () => void): void {
  pageCleanups.push(fn);
}

export function runPageCleanups(): void {
  while (pageCleanups.length > 0) {
    const fn = pageCleanups.pop();
    try {
      fn?.();
    } catch {
      // 정리 중 오류가 나도 다음 화면 렌더링은 계속한다.
    }
  }
}
