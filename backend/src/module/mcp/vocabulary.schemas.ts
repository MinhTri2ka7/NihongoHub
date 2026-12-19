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

export const word = z.object({
  word: title,
  reading: title,
  meaning: z.string().min(1).max(2000).regex(/\S/),
  example: z.string().max(4000).nullable().optional(),
  level: level.nullable().optional(),
  category: z.string().max(100).nullable().optional(),
});
export const topic = z.object({
  slug: z
    .string()
    .min(1)
    .max(100)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  name: title,
  description,
  orderIndex: order,
  status: status.default('draft'),
});
export const stage = z.object({
  title,
  description,
  level,
  stageNumber: position,
  status: status.default('draft'),
  wordIds: z.array(id).max(1000),
});
