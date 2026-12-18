import { sql } from 'drizzle-orm';
import {
  check,
  integer,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { marketOrders } from './market-orders.schema.js';
import { marketProducts } from './market-products.schema.js';
import { marketBookFiles } from './market-book-files.schema.js';

export const marketOrderItems = pgTable(
  'market_order_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => marketOrders.id, { onDelete: 'cascade' }),
    productId: text('product_id')
      .notNull()
      .references(() => marketProducts.id, { onDelete: 'restrict' }),
    productTitle: text('product_title').notNull(),
    bookUrl: text('book_url'),
    bookFileId: uuid('book_file_id').references(() => marketBookFiles.id, {
      onDelete: 'restrict',
    }),
    quantity: integer('quantity').notNull(),
    unitPriceVnd: integer('unit_price_vnd').notNull(),
    lineTotalVnd: integer('line_total_vnd').notNull(),
  },
  (table) => [
    uniqueIndex('market_order_items_order_product_unique').on(
      table.orderId,
      table.productId,
    ),
    check(
      'market_order_items_quantity_check',
      sql`${table.quantity} BETWEEN 1 AND 99`,
    ),
    check(
      'market_order_items_book_source_check',
      sql`${table.bookUrl} IS NULL OR ${table.bookFileId} IS NULL`,
    ),
    check(
      'market_order_items_unit_price_check',
      sql`${table.unitPriceVnd} >= 0`,
    ),
    check(
      'market_order_items_line_total_check',
      sql`${table.lineTotalVnd} = ${table.quantity} * ${table.unitPriceVnd}`,
    ),
  ],
);
