import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './users.schema.js';
import { quizzes } from './quizzes.schema.js';

export const quizAttempts = pgTable(
  'quiz_attempts',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    quizId: uuid('quiz_id')
      .notNull()
      .references(() => quizzes.id),
    status: text('status').notNull().default('in_progress'),
    totalQuestions: integer('total_questions').notNull(),
    correctCount: integer('correct_count').notNull().default(0),
    startedAt: timestamp('started_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
  },
  (table) => [
    index('quiz_attempts_user_started_idx').on(table.userId, table.startedAt),
    index('quiz_attempts_quiz_idx').on(table.quizId),
    check(
      'quiz_attempts_status_check',
      sql`${table.status} IN ('in_progress', 'submitted')`,
    ),
    check(
      'quiz_attempts_count_check',
      sql`${table.totalQuestions} > 0 AND ${table.correctCount} BETWEEN 0 AND ${table.totalQuestions}`,
    ),
    check(
      'quiz_attempts_submitted_check',
      sql`(${table.status} = 'submitted' AND ${table.submittedAt} IS NOT NULL) OR (${table.status} = 'in_progress' AND ${table.submittedAt} IS NULL)`,
    ),
  ],
);
