"use client";

import { useState } from "react";
import { retryCount as getRetryCount } from "../../learning/word-mastery";
import type { VocabularyQuizWord } from "../services/vocabulary-quiz.service";
import {
  applyAnswer,
  learningPolicy,
  makeMultipleChoiceOptions,
  type WordLearningState,
} from "../learning-policy";

function normalizeAnswer(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLocaleLowerCase();
}

function repeatWithoutNeighbors(
  ids: string[],
  count: number,
  separators: string[] = [],
  previousId?: string,
) {
  const result: string[] = [];
  let lastId = previousId;
  for (let round = 0; round < count; round += 1) {
    for (const id of ids) {
      if (lastId === id) {
        const other = [...ids, ...separators].find(
          (candidate) => candidate !== id && candidate !== lastId,
        );
        if (other) {
          result.push(other);
          lastId = other;
        }
      }
      result.push(id);
      lastId = id;
    }
  }
  return result;
}

export function useVocabularyQuiz(words: VocabularyQuizWord[]) {
  const firstStage = words.slice(0, learningPolicy.wordsPerStage);
  const [queue, setQueue] = useState(() =>
    repeatWithoutNeighbors(
      firstStage.map((word) => word.id),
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
  const [selected, setSelected] = useState<string | null>(null);
  const [response, setResponse] = useState("");
  const [checked, setChecked] = useState(false);
  const [finished, setFinished] = useState(false);
  const currentId = queue[index];
  const current = words.find((word) => word.id === currentId);
  const mode = index % 2 === 0 ? "multiple-choice" : "free-response";
  const correct =
    mode === "multiple-choice"
      ? selected === current?.meaning
      : normalizeAnswer(response) === normalizeAnswer(current?.meaning ?? "");
  const wordProgress = current
    ? (progress[current.id] ?? {
        score: 50,
        status: "LEARNING" as const,
        consecutiveWrong: 0,
      })
    : undefined;
  const masteredCount = words.filter(
    (word) => progress[word.id]?.status === "MASTERED",
  ).length;
  const currentStageWords = words.slice(
    activeStage * learningPolicy.wordsPerStage,
    (activeStage + 1) * learningPolicy.wordsPerStage,
  );
  const stageTarget = Math.min(
    learningPolicy.masteredWordsToAdvance,
    currentStageWords.length,
  );

  function checkAnswer() {
    if (
      checked ||
      !current ||
      (mode === "multiple-choice" ? !selected : !response.trim())
    )
      return;
    setAnsweredCount((count) => count + 1);
    if (correct) setCorrectCount((count) => count + 1);
    setProgress((previous) => {
      const state = previous[current.id] ?? {
        score: 50,
        status: "LEARNING" as const,
        consecutiveWrong: 0,
      };
      return { ...previous, [current.id]: applyAnswer(state, correct) };
    });
    if (!correct) {
      const currentState = progress[current.id] ?? {
        score: 50,
        status: "LEARNING" as const,
        consecutiveWrong: 0,
      };
      const retryCount = getRetryCount(currentState);
      const unlockedThrough = Math.min(
        words.length,
        (activeStage + 1) * learningPolicy.wordsPerStage,
      );
      const separators = words
        .slice(0, unlockedThrough)
        .filter(
          (word) =>
            word.id !== current.id && progress[word.id]?.status !== "MASTERED",
        )
        .map((word) => word.id);
      setQueue((previous) => [
        ...previous,
        ...repeatWithoutNeighbors(
          [current.id],
          retryCount,
          separators,
          previous.at(-1),
        ),
      ]);
    }
    setChecked(true);
  }

  function next() {
    if (!checked || !current) return;
    if (masteredCount >= words.length) {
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
        words.length,
        (activeStage + 1) * learningPolicy.wordsPerStage,
      );
      const unlockedWords = words.slice(0, unlockedThrough);
      const learningIds = unlockedWords
        .filter((word) => progress[word.id]?.status !== "MASTERED")
        .map((word) => word.id);
      const stageMastered = currentStageWords.filter(
        (word) => progress[word.id]?.status === "MASTERED",
      ).length;
      const canAdvance =
        stageMastered >= stageTarget &&
        (activeStage + 1) * learningPolicy.wordsPerStage < words.length;
      if (canAdvance) {
        const nextStage = activeStage + 1;
        const stageWords = words.slice(
          nextStage * learningPolicy.wordsPerStage,
          (nextStage + 1) * learningPolicy.wordsPerStage,
        );
        const nextQueue = [
          ...learningIds,
          ...repeatWithoutNeighbors(
            stageWords.map((word) => word.id),
            learningPolicy.initialQuestionsPerWord,
          ),
        ];
        setActiveStage(nextStage);
        setQueue(nextQueue);
        setIndex(0);
      } else if (learningIds.length > 0) {
        setQueue(repeatWithoutNeighbors(learningIds, 1));
        setIndex(0);
      } else {
        setFinished(true);
        return;
      }
    }
    setSelected(null);
    setResponse("");
    setChecked(false);
  }

  function restart() {
    setQueue(
      repeatWithoutNeighbors(
        firstStage.map((word) => word.id),
        learningPolicy.initialQuestionsPerWord,
      ),
    );
    setIndex(0);
    setActiveStage(0);
    setProgress({});
    setAnsweredCount(0);
    setCorrectCount(0);
    setSelected(null);
    setResponse("");
    setChecked(false);
    setFinished(false);
  }

  const unlockedThrough = Math.min(
    words.length,
    (activeStage + 1) * learningPolicy.wordsPerStage,
  );
  const options = current
    ? makeMultipleChoiceOptions(
        words.slice(0, unlockedThrough).map((word) => word.meaning),
        current.meaning,
        index,
      )
    : [];
  const percentage = words.length
    ? Math.round((masteredCount / words.length) * 100)
    : 0;
  return {
    mode,
    index,
    current,
    options,
    selected,
    setSelected,
    response,
    setResponse,
    checked,
    checkAnswer,
    isCorrect: correct,
    next,
    finished,
    restart,
    total: words.length,
    answeredCount,
    correctCount,
    masteredCount,
    percentage,
    activeStage: activeStage + 1,
    score: wordProgress?.score ?? 50,
    status: wordProgress?.status ?? "LEARNING",
  };
}
