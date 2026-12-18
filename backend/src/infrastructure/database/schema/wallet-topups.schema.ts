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
import { users } from './users.schema.js';

export const walletTopups = pgTable(
  'wallet_topups',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    amountVnd: integer('amount_vnd').notNull(),
    paymentCode: text('payment_code').notNull(),
    status: text('status').notNull().default('PENDING'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    paidAt: timestamp('paid_at', { withTimezone: true }),
  },
  (table) => [
    uniqueIndex('wallet_topups_payment_code_unique').on(table.paymentCode),
    index('wallet_topups_user_created_idx').on(table.userId, table.createdAt),
    check('wallet_topups_amount_check', sql`${table.amountVnd} > 0`),
    check(
      'wallet_topups_status_check',
      sql`${table.status} IN ('PENDING', 'PAID', 'REVIEW_REQUIRED')`,
    ),
    check(
      'wallet_topups_paid_at_check',
      sql`(${table.status} = 'PAID' AND ${table.paidAt} IS NOT NULL) OR (${table.status} <> 'PAID' AND ${table.paidAt} IS NULL)`,
    ),
  ],
);
