"use client";

import { z } from "zod";
import { getProtectedApiClient } from "../../auth/services/auth-client.ts";

const quizSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  description: z.string().nullable(),
  category: z.string().nullable(),
  levels: z.array(z.enum(["N1", "N2", "N3", "N4", "N5"])),
  wordCount: z.number().int().nonnegative(),
});

const wordSchema = z.object({
  id: z.string().uuid(),
  word: z.string(),
  reading: z.string(),
  meaning: z.string(),
  example: z.string().nullable(),
});

const quizListSchema = z.object({ items: z.array(quizSchema) });
const quizPageSchema = quizListSchema.extend({
  limit: z.number().int().min(1).max(30),
  hasMore: z.boolean(),
  nextCursor: z.string().nullable(),
});
const quizWordsSchema = z.object({
  quizId: z.string().uuid(),
  items: z.array(wordSchema),
});

export type PublishedVocabularyQuiz = z.infer<typeof quizSchema>;
export type VocabularyQuizWord = z.infer<typeof wordSchema>;

export async function listVocabularyQuizzes(
  signal?: AbortSignal,
  cursor?: string | null,
  filters?: { search?: string; level?: string },
) {
  const response = await getProtectedApiClient().get("/vocabulary/quizzes", {
    signal,
    params: {
      ...(cursor ? { cursor } : {}),
      ...(filters?.search ? { search: filters.search } : {}),
      ...(filters?.level ? { level: filters.level } : {}),
    },
  });
  return quizPageSchema.parse(response.data);
}

export async function findVocabularyQuizById(
  quizId: string,
  signal?: AbortSignal,
) {
  let cursor: string | null = null;
  do {
    const page = await listVocabularyQuizzes(signal, cursor);
    const found = page.items.find((quiz) => quiz.id === quizId);
    if (found) return found;
    cursor = page.hasMore ? page.nextCursor : null;
  } while (cursor);
  return null;
}

export async function getVocabularyQuizWords(quizId: string) {
  const response = await getProtectedApiClient().get(
    `/vocabulary/quizzes/${quizId}/words`,
  );
  return quizWordsSchema.parse(response.data).items;
}
