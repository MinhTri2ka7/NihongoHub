import { sql } from 'drizzle-orm';
import {
  check,
  integer,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import { walletTopups } from './wallet-topups.schema.js';

export const walletPaymentEvents = pgTable(
  'wallet_payment_events',
  {
    sepayTransactionId: text('sepay_transaction_id').primaryKey(),
    topupId: uuid('topup_id').references(() => walletTopups.id, {
      onDelete: 'set null',
    }),
    outcome: text('outcome').notNull(),
    amountVnd: integer('amount_vnd').notNull(),
    paymentCode: text('payment_code'),
    referenceCode: text('reference_code'),
    transferType: text('transfer_type').notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    check(
      'wallet_payment_events_outcome_check',
      sql`${table.outcome} IN ('CREDITED', 'UNMATCHED', 'REVIEW_REQUIRED', 'IGNORED')`,
    ),
    check('wallet_payment_events_amount_check', sql`${table.amountVnd} >= 0`),
  ],
);
