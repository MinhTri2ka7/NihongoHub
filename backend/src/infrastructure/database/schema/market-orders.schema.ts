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

export const marketOrders = pgTable(
  'market_orders',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    paymentCode: text('payment_code'),
    paymentMethod: text('payment_method').notNull().default('BANK_TRANSFER'),
    totalAmountVnd: integer('total_amount_vnd').notNull(),
    status: text('status').notNull().default('PENDING_PAYMENT'),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    paidAt: timestamp('paid_at', { withTimezone: true }),
  },
  (table) => [
    index('market_orders_admin_created_idx').on(table.createdAt, table.id),
    uniqueIndex('market_orders_payment_code_unique').on(table.paymentCode),
    index('market_orders_user_created_idx').on(table.userId, table.createdAt),
    index('market_orders_pending_expiry_idx')
      .on(table.expiresAt)
      .where(sql`${table.status} = 'PENDING_PAYMENT'`),
    check(
      'market_orders_total_amount_check',
      sql`${table.totalAmountVnd} >= 0`,
    ),
    check(
      'market_orders_status_check',
      sql`${table.status} IN ('PENDING_PAYMENT', 'PAID', 'EXPIRED', 'CANCELLED')`,
    ),
    check(
      'market_orders_payment_method_check',
      sql`${table.paymentMethod} IN ('BANK_TRANSFER', 'WALLET')`,
    ),
    check(
      'market_orders_payment_details_check',
      sql`(${table.paymentMethod} = 'BANK_TRANSFER' AND ${table.paymentCode} IS NOT NULL) OR (${table.paymentMethod} = 'WALLET' AND ${table.paymentCode} IS NULL AND ${table.expiresAt} IS NULL)`,
    ),
    check(
      'market_orders_paid_at_check',
      sql`(${table.status} = 'PAID' AND ${table.paidAt} IS NOT NULL) OR (${table.status} <> 'PAID' AND ${table.paidAt} IS NULL)`,
    ),
  ],
);
