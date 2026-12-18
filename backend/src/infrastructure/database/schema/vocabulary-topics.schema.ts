import { sql } from 'drizzle-orm';
import {
  check,
  index,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  integer,
} from 'drizzle-orm/pg-core';

export const vocabularyTopics = pgTable(
  'vocabulary_topics',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    slug: text('slug').notNull(),
    name: text('name').notNull(),
    description: text('description'),
    orderIndex: integer('order_index').notNull(),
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
    index('vocabulary_topics_admin_status_idx').on(
      table.status,
      table.orderIndex,
      table.id,
    ),

    check(
      'vocabulary_topics_status_check',
      sql`${table.status} IN ('draft','published')`,
    ),
    uniqueIndex('vocabulary_topics_slug_unique').on(table.slug),
    index('vocabulary_topics_order_idx').on(table.orderIndex, table.id),
    index('vocabulary_topics_name_trgm_idx').using(
      'gin',
      table.name.op('gin_trgm_ops'),
    ),
    index('vocabulary_topics_description_trgm_idx').using(
      'gin',
      table.description.op('gin_trgm_ops'),
    ),
  ],
);
