import { sql } from 'drizzle-orm';
import { check, pgTable, primaryKey, integer, uuid } from 'drizzle-orm/pg-core';
import { users } from './users.schema.js';
import { vocabularyWords } from './vocabulary-words.schema.js';

export const userWordProgress = pgTable(
  'user_word_progress',
  {
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    wordId: uuid('word_id')
      .notNull()
      .references(() => vocabularyWords.id, { onDelete: 'cascade' }),
    masteryLevel: integer('mastery_level').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.userId, table.wordId] }),
    check(
      'user_word_progress_mastery_level_check',
      sql`${table.masteryLevel} BETWEEN 1 AND 5`,
    ),
  ],
);
