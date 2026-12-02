import { sql } from 'drizzle-orm';
import {
  check,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { quizzes } from './quizzes.schema.js';

export const vocabularyWords = pgTable(
  'vocabulary_words',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    word: text('word').notNull(),
    reading: text('reading').notNull(),
    meaning: text('meaning').notNull(),
    example: text('example'),
    level: text('level').notNull(),
    category: text('category'),
    quizId: uuid('quiz_id').references(() => quizzes.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex('vocabulary_words_id_level_unique').on(table.id, table.level),
    index('vocabulary_words_level_idx').on(table.level, table.id),
    index('vocabulary_words_category_idx').on(table.category),
    index('vocabulary_words_quiz_id_idx').on(table.quizId),
    check(
      'vocabulary_words_level_check',
      sql`${table.level} IN ('N1', 'N2', 'N3', 'N4', 'N5')`,
    ),
  ],
);
