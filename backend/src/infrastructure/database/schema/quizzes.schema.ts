import { sql } from 'drizzle-orm';
import {
  check,
  index,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';

export const quizzes = pgTable(
  'quizzes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    title: text('title').notNull(),
    description: text('description'),
    category: text('category'),
    quizType: text('quiz_type').notNull(),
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
    index('quizzes_type_status_idx').on(table.quizType, table.status),
    index('quizzes_category_idx').on(table.category),
    check(
      'quizzes_type_check',
      sql`${table.quizType} IN ('vocabulary', 'custom')`,
    ),
    check(
      'quizzes_status_check',
      sql`${table.status} IN ('draft', 'published')`,
    ),
  ],
);
