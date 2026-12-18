import { sql } from 'drizzle-orm';
import {
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  primaryKey,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { quizzes } from './quizzes.schema.js';
import { userVocabularyWords } from './user-vocabulary-words.schema.js';

export const userQuizWords = pgTable(
  'user_quiz_words',
  {
    quizId: uuid('quiz_id').notNull(),
    wordId: uuid('word_id').notNull(),
    userId: uuid('user_id').notNull(),
    position: integer('position').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.quizId, table.wordId] }),
    foreignKey({
      name: 'user_quiz_words_quiz_owner_fkey',
      columns: [table.quizId, table.userId],
      foreignColumns: [quizzes.id, quizzes.ownerId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'user_quiz_words_word_owner_fkey',
      columns: [table.wordId, table.userId],
      foreignColumns: [userVocabularyWords.id, userVocabularyWords.userId],
    }).onDelete('restrict'),
    uniqueIndex('user_quiz_words_quiz_position_unique').on(
      table.quizId,
      table.position,
    ),
    index('user_quiz_words_word_idx').on(table.wordId),
    check('user_quiz_words_position_check', sql`${table.position} > 0`),
  ],
);
