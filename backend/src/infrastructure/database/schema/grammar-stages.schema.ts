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
import { sql } from 'drizzle-orm';
import { grammarTopics } from './grammar-topics.schema.js';

export const grammarStages = pgTable(
  'grammar_stages',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    topicId: uuid('topic_id')
      .notNull()
      .references(() => grammarTopics.id, { onDelete: 'cascade' }),
    stageNumber: integer('stage_number').notNull(),
    title: text('title').notNull(),
    description: text('description'),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex('grammar_stages_topic_stage_unique').on(
      table.topicId,
      table.stageNumber,
    ),
    index('grammar_stages_topic_order_idx').on(
      table.topicId,
      table.stageNumber,
      table.id,
    ),
    check('grammar_stages_stage_number_check', sql`${table.stageNumber} > 0`),
  ],
);
