import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  integer,
  pgTable,
  primaryKey,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { vocabularyLessons } from './vocabulary-lessons.schema.js';
import { vocabularyWords } from './vocabulary-words.schema.js';

export const lessonWords = pgTable(
  'lesson_words',
  {
    lessonId: uuid('lesson_id').notNull(),
    wordId: uuid('word_id').notNull(),
    level: text('level').notNull(),
    wordOrder: integer('word_order').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.lessonId, table.wordId] }),
    foreignKey({
      columns: [table.lessonId, table.level],
      foreignColumns: [vocabularyLessons.id, vocabularyLessons.level],
      name: 'lesson_words_lesson_level_fkey',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.wordId, table.level],
      foreignColumns: [vocabularyWords.id, vocabularyWords.level],
      name: 'lesson_words_word_level_fkey',
    }).onDelete('cascade'),
    uniqueIndex('lesson_words_lesson_word_order_unique').on(
      table.lessonId,
      table.wordOrder,
    ),
    check(
      'lesson_words_word_order_check',
      sql`${table.wordOrder} BETWEEN 1 AND 10`,
    ),
  ],
);
