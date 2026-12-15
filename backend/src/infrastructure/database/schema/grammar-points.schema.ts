import {
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { grammarStages } from './grammar-stages.schema.js';

export const grammarPoints = pgTable(
  'grammar_points',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    stageId: uuid('stage_id')
      .notNull()
      .references(() => grammarStages.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    pattern: text('pattern').notNull(),
    explanation: text('explanation').notNull(),
    orderIndex: integer('order_index').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('grammar_points_stage_order_idx').on(
      table.stageId,
      table.orderIndex,
      table.id,
    ),
  ],
);
