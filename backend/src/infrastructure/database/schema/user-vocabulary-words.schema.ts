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
import { users } from './users.schema.js';

export const userVocabularyWords = pgTable(
  'user_vocabulary_words',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    word: text('word').notNull(),
    reading: text('reading').notNull(),
    meaning: text('meaning').notNull(),
    example: text('example'),
    level: text('level'),
    category: text('category'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex('user_vocabulary_words_id_user_unique').on(
      table.id,
      table.userId,
    ),
    index('user_vocabulary_words_user_created_idx').on(
      table.userId,
      table.createdAt,
      table.id,
    ),
    check(
      'user_vocabulary_words_word_nonempty',
      sql`length(btrim(${table.word})) > 0`,
    ),
    check(
      'user_vocabulary_words_reading_nonempty',
      sql`length(btrim(${table.reading})) > 0`,
    ),
    check(
      'user_vocabulary_words_meaning_nonempty',
      sql`length(btrim(${table.meaning})) > 0`,
    ),
    check(
      'user_vocabulary_words_level_check',
      sql`${table.level} IN ('N1','N2','N3','N4','N5')`,
    ),
  ],
);
