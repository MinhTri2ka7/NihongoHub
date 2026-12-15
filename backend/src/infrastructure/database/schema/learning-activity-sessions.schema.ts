import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { users } from './users.schema.js';

export const learningActivitySessions = pgTable(
  'learning_activity_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    clientSessionId: uuid('client_session_id').notNull(),
    activityType: text('activity_type').notNull(),
    durationSeconds: integer('duration_seconds').notNull(),
    answeredCount: integer('answered_count').notNull(),
    correctCount: integer('correct_count').notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex('learning_activity_sessions_user_client_unique').on(
      table.userId,
      table.clientSessionId,
    ),
    index('learning_activity_sessions_user_completed_idx').on(
      table.userId,
      table.completedAt,
    ),
    check(
      'learning_activity_sessions_type_check',
      sql`${table.activityType} IN ('vocabulary_games','vocabulary_quiz','custom_quiz','grammar_stage')`,
    ),
    check(
      'learning_activity_sessions_duration_check',
      sql`${table.durationSeconds} BETWEEN 0 AND 86400`,
    ),
    check(
      'learning_activity_sessions_counts_check',
      sql`${table.answeredCount} BETWEEN 0 AND 100000 AND ${table.correctCount} BETWEEN 0 AND ${table.answeredCount}`,
    ),
  ],
);
