import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { grammarPoints } from './grammar-points.schema.js';

export type GrammarTheoryBlock =
  | { type: 'text'; text: string }
  | { type: 'pattern'; pattern: string; note?: string }
  | {
      type: 'example';
      japanese: string;
      reading: string;
      meaning: string;
    };

export const grammarPointSections = pgTable(
  'grammar_point_sections',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    grammarPointId: uuid('grammar_point_id')
      .notNull()
      .references(() => grammarPoints.id, { onDelete: 'cascade' }),
    title: text('title').notNull(),
    sectionOrder: integer('section_order').notNull(),
    theoryContent: jsonb('theory_content')
      .$type<GrammarTheoryBlock[]>()
      .notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex('grammar_point_sections_point_order_unique').on(
      table.grammarPointId,
      table.sectionOrder,
    ),
    index('grammar_point_sections_point_order_idx').on(
      table.grammarPointId,
      table.sectionOrder,
      table.id,
    ),
    check('grammar_point_sections_order_check', sql`${table.sectionOrder} > 0`),
    check(
      'grammar_point_sections_content_array_check',
      sql`jsonb_typeof(${table.theoryContent}) = 'array'`,
    ),
  ],
);
