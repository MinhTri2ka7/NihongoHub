import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  pgTable,
  primaryKey,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { quizzes } from './quizzes.schema.js';
import { vocabularyWords } from './vocabulary-words.schema.js';

export const quizWords = pgTable(
  'quiz_words',
  {
    quizId: uuid('quiz_id')
      .notNull()
      .references(() => quizzes.id, { onDelete: 'cascade' }),
    wordId: uuid('word_id')
      .notNull()
      .references(() => vocabularyWords.id, { onDelete: 'restrict' }),
    position: integer('position').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.quizId, table.wordId] }),
    uniqueIndex('quiz_words_quiz_position_unique').on(
      table.quizId,
      table.position,
    ),
    index('quiz_words_word_idx').on(table.wordId),
    check('quiz_words_position_check', sql`${table.position} > 0`),
  ],
);
