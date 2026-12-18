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
import { marketProducts } from './market-products.schema.js';

export const marketImageUploads = pgTable(
  'market_image_uploads',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    productId: text('product_id').references(() => marketProducts.id, {
      onDelete: 'restrict',
    }),
    objectKey: text('object_key').notNull(),
    finalObjectKey: text('final_object_key').notNull(),
    contentType: text('content_type').notNull(),
    sizeBytes: integer('size_bytes').notNull(),
    status: text('status').notNull().default('PENDING'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
    stagingCleanedAt: timestamp('staging_cleaned_at', { withTimezone: true }),
  },
  (t) => [
    uniqueIndex('market_image_uploads_key_unique').on(t.objectKey),
    uniqueIndex('market_image_uploads_final_key_unique').on(t.finalObjectKey),
    index('market_image_uploads_cleanup_idx').on(t.status, t.expiresAt),
    check(
      'market_image_uploads_status_check',
      sql`${t.status} IN ('PENDING','READY','REJECTED','EXPIRED')`,
    ),
    check(
      'market_image_uploads_size_check',
      sql`${t.sizeBytes} > 0 AND ${t.sizeBytes} <= 5242880`,
    ),
    check(
      'market_image_uploads_type_check',
      sql`${t.contentType} IN ('image/jpeg','image/png','image/webp')`,
    ),
  ],
);
