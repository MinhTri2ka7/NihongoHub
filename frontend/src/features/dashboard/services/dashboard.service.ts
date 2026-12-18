"use client";

import { listGrammarTopics } from "@/features/grammar/services/grammar.service";
import { listCustomQuizzes } from "@/features/quiz/services/custom-quiz.service";
import {
  mapCustomQuizToItem,
  mapVocabularyQuizToItem,
} from "@/features/quiz/quiz-mappers";
import { listVocabularyQuizzes } from "@/features/quiz/services/vocabulary-quiz.service";
import type { QuizItem } from "@/features/quiz/types/quiz.types";

export type DashboardLesson = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  level: string;
};

export type DashboardQuizResult = {
  items: QuizItem[];
  partialError: boolean;
};

export async function listDashboardLessons(
  signal?: AbortSignal,
): Promise<DashboardLesson[]> {
  const topics = await listGrammarTopics(signal);
  return topics.items.map(({ id, slug, title, description, jlptLevel }) => ({
    id,
    slug,
    title,
    description,
    level: jlptLevel,
  }));
}

export async function listDashboardQuizzes(
  signal?: AbortSignal,
): Promise<DashboardQuizResult> {
  const [vocabularyResult, customResult] = await Promise.allSettled([
    listVocabularyQuizzes(signal),
    listCustomQuizzes(signal),
  ]);

  if (
    vocabularyResult.status === "rejected" &&
    customResult.status === "rejected"
  ) {
    throw new AggregateError(
      [vocabularyResult.reason, customResult.reason],
      "Unable to load dashboard quizzes",
    );
  }

  const vocabularyItems =
    vocabularyResult.status === "fulfilled"
      ? vocabularyResult.value.items.map(mapVocabularyQuizToItem)
      : [];
  const customItems =
    customResult.status === "fulfilled"
      ? customResult.value.items.map(mapCustomQuizToItem)
      : [];

  const items = Array.from(
    { length: Math.max(vocabularyItems.length, customItems.length) },
    (_, index) => [vocabularyItems[index], customItems[index]],
  )
    .flat()
    .filter((quiz): quiz is QuizItem => quiz !== undefined);

  return {
    items,
    partialError:
      vocabularyResult.status === "rejected" ||
      customResult.status === "rejected",
  };
}
