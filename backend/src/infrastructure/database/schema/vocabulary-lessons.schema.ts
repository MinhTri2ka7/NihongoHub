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
import { vocabularyTopics } from './vocabulary-topics.schema.js';

export const vocabularyLessons = pgTable(
  'vocabulary_lessons',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    topicId: uuid('topic_id')
      .notNull()
      .references(() => vocabularyTopics.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    description: text('description'),
    level: text('level').notNull(),
    stageNumber: integer('stage_number').notNull(),
    status: text('status').notNull().default('draft'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .notNull()
      .$onUpdate(() => new Date()),
  },
  (table) => [
    check(
      'vocabulary_lessons_status_check',
      sql`${table.status} IN ('draft','published')`,
    ),
    uniqueIndex('vocabulary_lessons_id_level_unique').on(table.id, table.level),
    uniqueIndex('vocabulary_lessons_topic_stage_unique').on(
      table.topicId,
      table.stageNumber,
    ),
    index('vocabulary_lessons_topic_level_stage_idx').on(
      table.topicId,
      table.level,
      table.stageNumber,
    ),
    check(
      'vocabulary_lessons_level_check',
      sql`${table.level} IN ('N1', 'N2', 'N3', 'N4', 'N5')`,
    ),
    check(
      'vocabulary_lessons_stage_number_check',
      sql`${table.stageNumber} > 0`,
    ),
  ],
);
