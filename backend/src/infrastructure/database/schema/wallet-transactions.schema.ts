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
import { marketOrders } from './market-orders.schema.js';
import { users } from './users.schema.js';
import { walletTopups } from './wallet-topups.schema.js';

export const walletTransactions = pgTable(
  'wallet_transactions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    type: text('type').notNull(),
    amountVnd: integer('amount_vnd').notNull(),
    balanceAfterVnd: integer('balance_after_vnd').notNull(),
    topupId: uuid('topup_id').references(() => walletTopups.id, {
      onDelete: 'restrict',
    }),
    marketOrderId: uuid('market_order_id').references(() => marketOrders.id, {
      onDelete: 'restrict',
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index('wallet_transactions_user_created_idx').on(
      table.userId,
      table.createdAt,
    ),
    uniqueIndex('wallet_transactions_topup_unique')
      .on(table.topupId)
      .where(sql`${table.topupId} IS NOT NULL`),
    uniqueIndex('wallet_transactions_order_unique')
      .on(table.marketOrderId)
      .where(sql`${table.marketOrderId} IS NOT NULL`),
    check(
      'wallet_transactions_type_check',
      sql`${table.type} IN ('CREDIT', 'DEBIT')`,
    ),
    check('wallet_transactions_amount_check', sql`${table.amountVnd} > 0`),
    check(
      'wallet_transactions_balance_check',
      sql`${table.balanceAfterVnd} >= 0`,
    ),
    check(
      'wallet_transactions_reference_check',
      sql`(${table.topupId} IS NOT NULL AND ${table.marketOrderId} IS NULL AND ${table.type} = 'CREDIT') OR (${table.topupId} IS NULL AND ${table.marketOrderId} IS NOT NULL AND ${table.type} = 'DEBIT')`,
    ),
  ],
);
