import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';
import { marketProducts } from './market-products.schema.js';

export const marketProductImages = pgTable(
  'market_product_images',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    productId: text('product_id')
      .notNull()
      .references(() => marketProducts.id, { onDelete: 'restrict' }),
    objectKey: text('object_key').notNull(),
    altText: text('alt_text').notNull(),
    displayOrder: integer('display_order').notNull(),
    isCover: boolean('is_cover').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex('market_product_images_product_order_unique').on(
      table.productId,
      table.displayOrder,
    ),
    uniqueIndex('market_product_images_one_cover_unique')
      .on(table.productId)
      .where(sql`${table.isCover} = true`),
    index('market_product_images_product_idx').on(
      table.productId,
      table.displayOrder,
    ),
    check(
      'market_product_images_key_check',
      sql`length(trim(${table.objectKey})) > 0`,
    ),
    check('market_product_images_order_check', sql`${table.displayOrder} > 0`),
  ],
);
