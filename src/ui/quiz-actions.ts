import type { AppStore } from "../app/store";
import { openConfirmDialog } from "./overlay";

/**
 * 풀던 퀴즈가 있을 때 새 문제로 덮어쓰기 전에 묻는다.
 * 결과 화면만 남아 있는 경우에는 바로 새 문제를 시작할 수 있다.
 */
export async function confirmReplaceActiveQuiz(store: AppStore): Promise<boolean> {
  if (!store.quizSession) return true;
  return openConfirmDialog({
    title: "풀던 퀴즈가 있어요",
    message: "지금 새 문제를 시작하면 풀던 문제 세트는 사라져요. 이 말로 새 문제를 시작할까요?",
    confirmLabel: "새로 시작",
    cancelLabel: "계속 풀기",
  });
}
