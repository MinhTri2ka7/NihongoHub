import { sql } from 'drizzle-orm';
import {
  check,
  integer,
  pgTable,
  primaryKey,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { vocabularyLessons } from './vocabulary-lessons.schema.js';
import { vocabularyWords } from './vocabulary-words.schema.js';

export const lessonWords = pgTable(
  'lesson_words',
  {
    lessonId: uuid('lesson_id')
      .notNull()
      .references(() => vocabularyLessons.id, { onDelete: 'cascade' }),
    wordId: uuid('word_id')
      .notNull()
      .references(() => vocabularyWords.id, { onDelete: 'cascade' }),
    wordOrder: integer('word_order').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.lessonId, table.wordId] }),
    uniqueIndex('lesson_words_lesson_word_order_unique').on(
      table.lessonId,
      table.wordOrder,
    ),
    check('lesson_words_word_order_check', sql`${table.wordOrder} > 0`),
  ],
);
