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

export const quizzes = pgTable(
  'quizzes',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    ownerId: uuid('owner_id').references(() => users.id, {
      onDelete: 'restrict',
    }),
    visibility: text('visibility').notNull().default('private'),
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
    index('quizzes_admin_created_idx').on(table.createdAt, table.id),

    uniqueIndex('quizzes_id_owner_unique').on(table.id, table.ownerId),
    index('quizzes_type_status_idx').on(table.quizType, table.status),
    index('quizzes_category_idx').on(table.category),
    index('quizzes_title_trgm_idx').using(
      'gin',
      table.title.op('gin_trgm_ops'),
    ),
    index('quizzes_description_trgm_idx').using(
      'gin',
      table.description.op('gin_trgm_ops'),
    ),
    index('quizzes_category_trgm_idx').using(
      'gin',
      table.category.op('gin_trgm_ops'),
    ),
    index('quizzes_owner_created_idx').on(
      table.ownerId,
      table.createdAt,
      table.id,
    ),
    check(
      'quizzes_visibility_check',
      sql`${table.visibility} IN ('private', 'public')`,
    ),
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
