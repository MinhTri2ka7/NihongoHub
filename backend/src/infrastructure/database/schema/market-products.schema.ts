import { sql } from 'drizzle-orm';
import {
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { marketBookFiles } from './market-book-files.schema.js';

export const marketProducts = pgTable(
  'market_products',
  {
    // Stable IDs keep existing local cart entries valid when the catalog moves to PostgreSQL.
    id: text('id').primaryKey(),
    slug: text('slug').notNull(),
    title: text('title').notNull(),
    japaneseTitle: text('japanese_title').notNull(),
    category: text('category').notNull(),
    level: text('level').notNull(),
    pages: integer('pages').notNull(),
    priceVnd: integer('price_vnd').notNull(),
    stockQuantity: integer('stock_quantity').notNull().default(0),
    description: text('description').notNull(),
    contents: jsonb('contents').$type<string[]>().notNull().default([]),
    bookUrl: text('book_url'),
    bookSource: text('book_source').notNull().default('url'),
    bookFileId: uuid('book_file_id').references(() => marketBookFiles.id, {
      onDelete: 'restrict',
    }),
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
    index('market_products_admin_created_idx').on(table.createdAt, table.id),
    uniqueIndex('market_products_slug_unique').on(table.slug),
    index('market_products_published_category_idx').on(
      table.status,
      table.category,
      table.id,
    ),
    check(
      'market_products_category_check',
      sql`${table.category} IN ('ebook', 'document', 'exam')`,
    ),
    check(
      'market_products_book_source_check',
      sql`(${table.bookSource} = 'url' AND ${table.bookFileId} IS NULL) OR (${table.bookSource} = 'file' AND ${table.bookUrl} IS NULL AND ${table.bookFileId} IS NOT NULL)`,
    ),
    check(
      'market_products_level_check',
      sql`${table.level} IN ('N1', 'N2', 'N3', 'N4', 'N5')`,
    ),
    check('market_products_pages_check', sql`${table.pages} > 0`),
    check(
      'market_products_stock_quantity_check',
      sql`${table.stockQuantity} >= 0`,
    ),
    check('market_products_price_check', sql`${table.priceVnd} >= 0`),
    check(
      'market_products_status_check',
      sql`${table.status} IN ('draft', 'published', 'archived')`,
    ),
    check(
      'market_products_contents_array_check',
      sql`jsonb_typeof(${table.contents}) = 'array'`,
    ),
  ],
);
