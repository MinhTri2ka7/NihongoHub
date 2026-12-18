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

export const vocabularyWords = pgTable(
  'vocabulary_words',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    word: text('word').notNull(),
    reading: text('reading').notNull(),
    meaning: text('meaning').notNull(),
    example: text('example'),
    level: text('level'),
    category: text('category'),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('vocabulary_words_admin_word_idx').on(table.word, table.id),

    uniqueIndex('vocabulary_words_id_level_unique').on(table.id, table.level),
    index('vocabulary_words_level_idx').on(table.level, table.id),
    index('vocabulary_words_category_idx').on(table.category),
    check(
      'vocabulary_words_word_nonempty',
      sql`length(btrim(${table.word})) > 0`,
    ),
    check(
      'vocabulary_words_reading_nonempty',
      sql`length(btrim(${table.reading})) > 0`,
    ),
    check(
      'vocabulary_words_meaning_nonempty',
      sql`length(btrim(${table.meaning})) > 0`,
    ),
    check(
      'vocabulary_words_level_check',
      sql`${table.level} IN ('N1', 'N2', 'N3', 'N4', 'N5')`,
    ),
  ],
);
