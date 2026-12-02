import { sql } from 'drizzle-orm';
import {
  check,
  index,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { vocabularyLessons } from './vocabulary-lessons.schema.js';
import { users } from './users.schema.js';

export const userLessonProgress = pgTable(
  'user_lesson_progress',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    lessonId: uuid('lesson_id')
      .notNull()
      .references(() => vocabularyLessons.id, { onDelete: 'cascade' }),
    status: text('status').notNull().default('in_progress'),
    startedAt: timestamp('started_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.lessonId] }),
    index('user_lesson_progress_user_status_idx').on(
      table.userId,
      table.status,
    ),
    check(
      'user_lesson_progress_status_check',
      sql`${table.status} IN ('in_progress', 'completed')`,
    ),
    check(
      'user_lesson_progress_completed_at_check',
      sql`(${table.status} = 'completed' AND ${table.completedAt} IS NOT NULL) OR (${table.status} = 'in_progress' AND ${table.completedAt} IS NULL)`,
    ),
  ],
);
