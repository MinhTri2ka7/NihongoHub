import { z } from 'zod';
import { id, status, title, description } from './content.schemas.js';

export const option = z.string().min(1).max(1000).regex(/\S/);
export const question = z.object({
  id: id.optional(),
  questionText: z.string().min(1).max(4000).regex(/\S/),
  optionA: option,
  optionB: option,
  optionC: option,
  optionD: option,
  correctAnswer: z.enum(['A', 'B', 'C', 'D']),
  explanation: z.string().max(4000),
});

export const quiz = z.object({
  title,
  description,
  category: z.string().max(100),
  quizType: z.enum(['custom', 'vocabulary']),
  status: status.default('draft'),
  questions: z.array(question).max(200),
  wordIds: z.array(id).max(1000),
});
