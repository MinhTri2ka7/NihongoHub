'use client';

import { z } from 'zod';
import { getProtectedApiClient } from '../../auth/services/auth-client.ts';

const quizSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  description: z.string().nullable(),
  category: z.string().nullable(),
  levels: z.array(z.enum(['N1', 'N2', 'N3', 'N4', 'N5'])),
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
const quizWordsSchema = z.object({ quizId: z.string().uuid(), items: z.array(wordSchema) });

export type PublishedVocabularyQuiz = z.infer<typeof quizSchema>;
export type VocabularyQuizWord = z.infer<typeof wordSchema>;

export async function listVocabularyQuizzes() {
  const response = await getProtectedApiClient().get('/vocabulary/quizzes');
  return quizListSchema.parse(response.data).items;
}

export async function getVocabularyQuizWords(quizId: string) {
  const response = await getProtectedApiClient().get(`/vocabulary/quizzes/${quizId}/words`);
  return quizWordsSchema.parse(response.data).items;
}
