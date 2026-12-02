'use client';

import { z } from 'zod';
import { getProtectedApiClient } from '../../auth/services/auth-client.ts';
import type { CustomQuizQuestion } from '../types/quiz.types';

const answerLabelSchema = z.enum(['A', 'B', 'C', 'D']);
const customQuizSchema = z.object({
  id: z.string().uuid(),
  title: z.string(),
  description: z.string().nullable(),
  category: z.string().nullable(),
  questionCount: z.number().int().nonnegative(),
});
const customQuizListSchema = z.object({ items: z.array(customQuizSchema) });
const questionSchema = z.object({
  id: z.string().uuid(),
  prompt: z.string(),
  options: z.array(z.object({ id: answerLabelSchema, text: z.string() })).length(4),
  correctAnswer: answerLabelSchema,
  explanation: z.string().nullable(),
});
const questionListSchema = z.object({ quizId: z.string().uuid(), items: z.array(questionSchema) });

export type PublishedCustomQuiz = z.infer<typeof customQuizSchema>;

export async function listCustomQuizzes() {
  const response = await getProtectedApiClient().get('/quizzes');
  return customQuizListSchema.parse(response.data).items;
}

export async function getCustomQuizQuestions(quizId: string): Promise<CustomQuizQuestion[]> {
  const response = await getProtectedApiClient().get(`/quizzes/${encodeURIComponent(quizId)}/questions`);
  const result = questionListSchema.parse(response.data);
  if (result.quizId !== quizId) throw new Error('QUIZ_RESPONSE_MISMATCH');
  return result.items.map((question) => ({ ...question, explanation: question.explanation ?? '' }));
}
