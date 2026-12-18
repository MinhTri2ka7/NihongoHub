"use client";

import { useState } from "react";
import { retryCount } from "../../learning/word-mastery";
import type { CustomQuizQuestion, QuizAnswerLabel } from "../types/quiz.types";
import {
  applyAnswer,
  learningPolicy,
  type WordLearningState,
} from "../learning-policy";

function makeQueue(
  ids: string[],
  repeats: number,
  separators: string[] = [],
  previousId?: string,
) {
  const queue: string[] = [];
  let previous = previousId;
  for (let round = 0; round < repeats; round += 1) {
    for (const id of ids) {
      if (previous === id) {
        const separator = [...ids, ...separators].find(
          (candidate) => candidate !== id && candidate !== previous,
        );
        if (separator) {
          queue.push(separator);
          previous = separator;
        }
      }
      queue.push(id);
      previous = id;
    }
  }
  return queue;
}

export function useCustomQuiz(questions: CustomQuizQuestion[]) {
  const firstStage = questions.slice(0, learningPolicy.wordsPerStage);
  const [queue, setQueue] = useState(() =>
    makeQueue(
      firstStage.map(({ id }) => id),
      learningPolicy.initialQuestionsPerWord,
    ),
  );
  const [index, setIndex] = useState(0);
  const [activeStage, setActiveStage] = useState(0);
  const [progress, setProgress] = useState<Record<string, WordLearningState>>(
    {},
  );
  const [answeredCount, setAnsweredCount] = useState(0);
  const [correctCount, setCorrectCount] = useState(0);
  const [selected, setSelected] = useState<QuizAnswerLabel | null>(null);
  const [checked, setChecked] = useState(false);
  const [finished, setFinished] = useState(false);
  const currentId = queue[index];
  const current = questions.find((question) => question.id === currentId);
  const isCorrect = selected === current?.correctAnswer;
  const currentProgress = current
    ? (progress[current.id] ?? {
        score: 50,
        status: "LEARNING" as const,
        consecutiveWrong: 0,
      })
    : undefined;
  const masteredCount = questions.filter(
    (question) => progress[question.id]?.status === "MASTERED",
  ).length;
  const stageQuestions = questions.slice(
    activeStage * learningPolicy.wordsPerStage,
    (activeStage + 1) * learningPolicy.wordsPerStage,
  );
  const stageTarget = Math.min(
    learningPolicy.masteredWordsToAdvance,
    stageQuestions.length,
  );

  function checkAnswer() {
    if (checked || !current || !selected) return;
    setAnsweredCount((count) => count + 1);
    if (isCorrect) setCorrectCount((count) => count + 1);
    setProgress((previous) => {
      const state = previous[current.id] ?? {
        score: 50,
        status: "LEARNING" as const,
        consecutiveWrong: 0,
      };
      return { ...previous, [current.id]: applyAnswer(state, isCorrect) };
    });
    if (!isCorrect) {
      const prior = progress[current.id] ?? {
        score: 50,
        status: "LEARNING" as const,
        consecutiveWrong: 0,
      };
      const retries = retryCount(prior);
      const unlockedThrough = Math.min(
        questions.length,
        (activeStage + 1) * learningPolicy.wordsPerStage,
      );
      const separators = questions
        .slice(0, unlockedThrough)
        .filter(
          (question) =>
            question.id !== current.id &&
            progress[question.id]?.status !== "MASTERED",
        )
        .map(({ id }) => id);
      setQueue((previous) => [
        ...previous,
        ...makeQueue([current.id], retries, separators, previous.at(-1)),
      ]);
    }
    setChecked(true);
  }

  function next() {
    if (!checked || !current) return;
    if (masteredCount >= questions.length) {
      setFinished(true);
      return;
    }
    let nextIndex = index + 1;
    while (
      nextIndex < queue.length &&
      progress[queue[nextIndex]]?.status === "MASTERED"
    )
      nextIndex += 1;
    if (nextIndex < queue.length) {
      setIndex(nextIndex);
    } else {
      const unlockedThrough = Math.min(
        questions.length,
        (activeStage + 1) * learningPolicy.wordsPerStage,
      );
      const learningIds = questions
        .slice(0, unlockedThrough)
        .filter((question) => progress[question.id]?.status !== "MASTERED")
        .map(({ id }) => id);
      const stageMastered = stageQuestions.filter(
        (question) => progress[question.id]?.status === "MASTERED",
      ).length;
      const canAdvance =
        stageMastered >= stageTarget &&
        (activeStage + 1) * learningPolicy.wordsPerStage < questions.length;
      if (canAdvance) {
        const nextStage = activeStage + 1;
        const nextQuestions = questions.slice(
          nextStage * learningPolicy.wordsPerStage,
          (nextStage + 1) * learningPolicy.wordsPerStage,
        );
        setActiveStage(nextStage);
        setQueue([
          ...learningIds,
          ...makeQueue(
            nextQuestions.map(({ id }) => id),
            learningPolicy.initialQuestionsPerWord,
          ),
        ]);
        setIndex(0);
      } else if (learningIds.length > 0) {
        setQueue(makeQueue(learningIds, 1));
        setIndex(0);
      } else {
        setFinished(true);
        return;
      }
    }
    setSelected(null);
    setChecked(false);
  }

  function restart() {
    setQueue(
      makeQueue(
        firstStage.map(({ id }) => id),
        learningPolicy.initialQuestionsPerWord,
      ),
    );
    setIndex(0);
    setActiveStage(0);
    setProgress({});
    setAnsweredCount(0);
    setCorrectCount(0);
    setSelected(null);
    setChecked(false);
    setFinished(false);
  }

  return {
    index,
    current,
    selected,
    setSelected,
    checked,
    checkAnswer,
    isCorrect,
    next,
    score: currentProgress?.score ?? 50,
    status: currentProgress?.status ?? "LEARNING",
    masteredCount,
    percentage: questions.length
      ? Math.round((masteredCount / questions.length) * 100)
      : 0,
    activeStage: activeStage + 1,
    willFinish: checked && masteredCount >= questions.length,
    finished,
    answeredCount,
    correctCount,
    restart,
    total: questions.length,
  };
}
