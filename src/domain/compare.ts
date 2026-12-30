import type { DialectEntry, QuizChoice } from "./types";
import { createRng, shuffle } from "./quiz";

export type CompareGroup = {
  id: string;
  title: string;
  standardLabel: string;
  description: string;
  entryIds: string[];
  /** 있으면 비교 퀴즈 문제로 쓴다. 같은 표준어 뜻을 가진 표현 두 개를 고르는 문제. */
  quiz?: { prompt: string };
};

export type CompareGroupView = {
  group: CompareGroup;
  entries: DialectEntry[];
};

export type CompareQuestion = {
  groupId: string;
  mode: "compare";
  prompt: string;
  choices: QuizChoice[];
  correctIds: string[];
};

export function resolveCompareGroups(
  groups: CompareGroup[],
  entries: DialectEntry[],
): CompareGroupView[] {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  return groups
    .map((group) => ({
      group,
      entries: group.entryIds
        .map((id) => byId.get(id))
        .filter((entry): entry is DialectEntry => Boolean(entry)),
    }))
    .filter((view) => view.entries.length > 0);
}

/**
 * 비교 퀴즈: 같은 뜻을 가진 표현 두 개를 네 보기에서 고른다.
 * quiz가 있는 묶음만 문제로 만들고, 오답 보기 2개는 다른 묶음·다른 표현에서 고른다.
 */
export function buildCompareQuestions(
  groups: CompareGroup[],
  entries: DialectEntry[],
  rng: () => number = createRng(Date.now() >>> 0),
): CompareQuestion[] {
  const byId = new Map(entries.map((entry) => [entry.id, entry]));
  const questions: CompareQuestion[] = [];

  for (const group of groups) {
    if (!group.quiz) continue;
    const groupEntries = group.entryIds
      .map((id) => byId.get(id))
      .filter((entry): entry is DialectEntry => Boolean(entry));
    if (groupEntries.length < 2) continue;
    const correct = groupEntries.slice(0, 2);
    const usedLabels = new Set(correct.map((entry) => entry.word));
    const groupIds = new Set(group.entryIds);
    const candidates = shuffle(
      entries.filter((entry) => !groupIds.has(entry.id) && !usedLabels.has(entry.word)),
      rng,
    );
    const distractors: DialectEntry[] = [];
    for (const candidate of candidates) {
      if (distractors.length >= 2) break;
      if (usedLabels.has(candidate.word)) continue;
      usedLabels.add(candidate.word);
      distractors.push(candidate);
    }
    if (distractors.length < 2) continue;

    const choices = shuffle([...correct, ...distractors], rng).map((entry) => ({
      id: entry.id,
      label: entry.word,
    }));
    questions.push({
      groupId: group.id,
      mode: "compare",
      prompt: group.quiz.prompt,
      choices,
      correctIds: correct.map((entry) => entry.id),
    });
  }
  return questions;
}

export function gradeCompareAnswer(question: CompareQuestion, pickedIds: string[]): boolean {
  if (pickedIds.length !== question.correctIds.length) return false;
  const picked = new Set(pickedIds);
  if (picked.size !== question.correctIds.length) return false;
  return question.correctIds.every((id) => picked.has(id));
}
