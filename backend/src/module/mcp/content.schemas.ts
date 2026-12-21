import { z } from 'zod';

export const id = z.string().uuid();
export const level = z.enum(['N1', 'N2', 'N3', 'N4', 'N5']);
export const status = z.enum(['draft', 'published']);
export const title = z.string().min(1).max(200).regex(/\S/);
export const description = z.string().max(2000);
export const order = z.number().int().min(0).max(1000000);
export const position = order.min(1);
export const contentQuery = z.object({
  page: z.number().int().min(1).max(10000).optional(),
  pageSize: z.number().int().min(1).max(100).optional(),
  search: z.string().max(100).optional(),
  status: status.optional(),
  level: level.optional(),
  quizType: z.enum(['custom', 'vocabulary']).optional(),
});
export const updatedAt = z.iso.datetime({ offset: true });
