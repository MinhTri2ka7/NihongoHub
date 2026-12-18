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

export const grammarTopics = pgTable(
  'grammar_topics',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    description: text('description'),
    category: text('category').notNull().default('Chưa phân loại'),
    jlptLevel: text('jlpt_level').notNull(),
    orderIndex: integer('order_index').notNull(),
    status: text('status').notNull().default('published'),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .notNull()
      .defaultNow()
      .$onUpdate(() => new Date()),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex('grammar_topics_slug_unique').on(table.slug),
    index('grammar_topics_level_order_idx').on(
      table.jlptLevel,
      table.orderIndex,
      table.id,
    ),
    index('grammar_topics_category_order_idx').on(
      table.category,
      table.orderIndex,
      table.id,
    ),
    index('grammar_topics_title_trgm_idx').using(
      'gin',
      table.title.op('gin_trgm_ops'),
    ),
    index('grammar_topics_description_trgm_idx').using(
      'gin',
      table.description.op('gin_trgm_ops'),
    ),
    index('grammar_topics_category_trgm_idx').using(
      'gin',
      table.category.op('gin_trgm_ops'),
    ),
    check(
      'grammar_topics_level_check',
      sql`${table.jlptLevel} IN ('N1','N2','N3','N4','N5')`,
    ),
    check(
      'grammar_topics_status_check',
      sql`${table.status} IN ('draft','published')`,
    ),
  ],
);
