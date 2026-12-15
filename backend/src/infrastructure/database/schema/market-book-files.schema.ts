import { sql } from 'drizzle-orm';
import {
  bigint,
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

export const marketBookFiles = pgTable(
  'market_book_files',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    createdBy: uuid('created_by')
      .notNull()
      .references(() => users.id, { onDelete: 'restrict' }),
    attachedProductId: text('attached_product_id'),
    fileName: text('file_name').notNull(),
    contentType: text('content_type').notNull(),
    sizeBytes: bigint('size_bytes', { mode: 'number' }).notNull(),
    fingerprint: text('fingerprint').notNull(),
    objectKey: text('object_key').notNull(),
    multipartId: text('multipart_id'),
    partSize: integer('part_size').notNull(),
    status: text('status').notNull().default('PENDING'),
    operationToken: uuid('operation_token'),
    leaseUntil: timestamp('lease_until', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (t) => [
    uniqueIndex('market_book_files_key_unique').on(t.objectKey),
    index('market_book_files_owner_status_idx').on(
      t.createdBy,
      t.status,
      t.createdAt,
    ),
    check(
      'market_book_files_status_check',
      sql`${t.status} IN ('PENDING','COMPLETING','ABORTING','READY','ABORTED','REJECTED','EXPIRED')`,
    ),
    check(
      'market_book_files_size_check',
      sql`${t.sizeBytes} > 0 AND ${t.sizeBytes} <= 10737418240`,
    ),
    check('market_book_files_part_size_check', sql`${t.partSize} = 33554432`),
    check(
      'market_book_files_type_check',
      sql`${t.contentType} IN ('application/pdf','application/epub+zip','application/zip')`,
    ),
  ],
);

export const marketBookDownloadSessions = pgTable(
  'market_book_download_sessions',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    fileId: uuid('file_id')
      .notNull()
      .references(() => marketBookFiles.id, { onDelete: 'cascade' }),
    tokenHash: text('token_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (t) => [
    uniqueIndex('market_book_download_token_unique').on(t.tokenHash),
    uniqueIndex('market_book_download_owner_file_unique').on(
      t.userId,
      t.fileId,
    ),
    index('market_book_download_expiry_idx').on(t.expiresAt),
  ],
);
