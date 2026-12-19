import { z } from 'zod';
import {
  description,
  id,
  level,
  order,
  position,
  status,
  title,
} from './content.schemas.js';

export const text = z.string().min(1).max(2000).regex(/\S/);
export const topic = z.object({
  slug: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  title,
  description,
  category: z.string().min(1).max(100),
  jlptLevel: level,
  orderIndex: order,
  status: status.default('draft'),
});
export const stage = z.object({ title, description, stageNumber: position });
export const point = z.object({
  title,
  pattern: text,
  explanation: z.string().min(1).max(10000),
  orderIndex: order,
});
export const block = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('text'),
    text: z.string().min(1).max(10000),
    note: text.optional(),
  }),
  z.object({
    type: z.literal('pattern'),
    pattern: text,
    note: text.optional(),
  }),
  z.object({
    type: z.literal('example'),
    japanese: text,
    reading: z.string().max(2000).optional(),
    meaning: text,
    note: text.optional(),
  }),
]);
export const section = z.object({
  title,
  sectionOrder: position,
  theoryContent: z.array(block).min(1).max(100),
});
export const question = z.object({
  grammarPointId: id.nullable().optional(),
  sectionId: id.nullable().optional(),
  typeKey: z.enum([
    'CHOOSE_PATTERN',
    'DIALOGUE_GAP',
    'REORDER_SENTENCE',
    'REWRITE_SENTENCE',
  ]),
  prompt: z.string().min(1).max(4000),
  context: z.string().max(4000),
  explanation: z.string().max(10000),
  questionOrder: position,
  status: status.default('draft'),
  options: z.array(z.string().min(1).max(1000)).max(6),
  correctOption: z.number().int().min(0).max(5),
  items: z.array(z.string().min(1).max(500)).max(30),
  answers: z.array(text).max(20),
});
