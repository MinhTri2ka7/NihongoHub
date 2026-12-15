"use client";

import { useRef, useState } from "react";
import {
  applyWordAnswer,
  initialWordState,
  type WordLearningState,
} from "../../learning/word-mastery";
import { learningPolicy } from "../../learning/learning-policy";
import {
  buildReviewQueue,
  updateReviewDebt,
  type StageWord,
} from "../stage-games";

export function useStageSession(words: StageWord[]) {
  const current = useRef<{
    progress: Record<string, WordLearningState>;
    debts: Record<string, number>;
  }>({ progress: {}, debts: {} });
  const [progress, setProgress] = useState<Record<string, WordLearningState>>(
    {},
  );
  const [completed, setCompleted] = useState<string[]>([]);
  const [skipped, setSkipped] = useState<string[]>([]);
  const [answeredCount, setAnsweredCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  function answer(id: string, correct: boolean) {
    setAnsweredCount((count) => count + 1);
    if (correct) setCorrectCount((count) => count + 1);
    const previous = current.current.progress[id] ?? initialWordState();
    const next = applyWordAnswer(
      previous,
      correct,
      learningPolicy.masteryThreshold,
    );
    current.current = {
      progress: { ...current.current.progress, [id]: next },
      debts: {
        ...current.current.debts,
        [id]: updateReviewDebt(
          previous,
          current.current.debts[id] ?? 0,
          correct,
        ),
      },
    };
    setProgress(current.current.progress);
    return { previous, next };
  }
  function completeActivity(id: string, skip = false) {
    setCompleted((previous) =>
      previous.includes(id) ? previous : [...previous, id],
    );
    if (skip) setSkipped((previous) => [...previous, id]);
  }
  return {
    progress,
    completed,
    skipped,
    answeredCount,
    correctCount,
    answer,
    completeActivity,
    mastered: words.filter((word) => progress[word.id]?.status === "MASTERED")
      .length,
    reviewQueue: () =>
      buildReviewQueue(words, current.current.progress, current.current.debts),
  };
}
