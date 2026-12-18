import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import type { Database } from '../../infrastructure/database/database.types.js';
import { marketProductImages } from '../../infrastructure/database/schema/market-product-images.schema.js';
import { marketOrderItems } from '../../infrastructure/database/schema/market-order-items.schema.js';
import { marketOrders } from '../../infrastructure/database/schema/market-orders.schema.js';
import { marketProducts } from '../../infrastructure/database/schema/market-products.schema.js';

@Injectable()
export class MarketRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  // Public catalog and image queries.
  findPublishedProducts() {
    return this.db
      .select({
        id: marketProducts.id,
        slug: marketProducts.slug,
        title: marketProducts.title,
        japaneseTitle: marketProducts.japaneseTitle,
        category: marketProducts.category,
        level: marketProducts.level,
        pages: marketProducts.pages,
        priceVnd: marketProducts.priceVnd,
        stockQuantity: marketProducts.stockQuantity,
        description: marketProducts.description,
        contents: marketProducts.contents,
        coverImageId: marketProductImages.id,
      })
      .from(marketProducts)
      .leftJoin(
        marketProductImages,
        and(
          eq(marketProductImages.productId, marketProducts.id),
          eq(marketProductImages.isCover, true),
        ),
      )
      .where(eq(marketProducts.status, 'published'))
      .orderBy(asc(marketProducts.title), asc(marketProducts.id));
  }

  findPublishedProduct(slug: string) {
    return this.db
      .select({
        id: marketProducts.id,
        slug: marketProducts.slug,
        title: marketProducts.title,
        japaneseTitle: marketProducts.japaneseTitle,
        category: marketProducts.category,
        level: marketProducts.level,
        pages: marketProducts.pages,
        priceVnd: marketProducts.priceVnd,
        stockQuantity: marketProducts.stockQuantity,
        description: marketProducts.description,
        contents: marketProducts.contents,
        coverImageId: marketProductImages.id,
      })
      .from(marketProducts)
      .leftJoin(
        marketProductImages,
        and(
          eq(marketProductImages.productId, marketProducts.id),
          eq(marketProductImages.isCover, true),
        ),
      )
      .where(
        and(
          eq(marketProducts.slug, slug),
          eq(marketProducts.status, 'published'),
        ),
      )
      .limit(1);
  }

  findPublishedProductImage(slug: string, imageId: string) {
    return this.db
      .select({ objectKey: marketProductImages.objectKey })
      .from(marketProductImages)
      .innerJoin(
        marketProducts,
        eq(marketProducts.id, marketProductImages.productId),
      )
      .where(
        and(
          eq(marketProducts.slug, slug),
          eq(marketProducts.status, 'published'),
          eq(marketProductImages.id, imageId),
        ),
      )
      .limit(1);
  }

  // Checkout preflight and owner-scoped order lookup.
  findPurchasableProducts(productIds: string[]) {
    return this.db
      .select({
        id: marketProducts.id,
        title: marketProducts.title,
        bookUrl: marketProducts.bookUrl,
        bookFileId: marketProducts.bookFileId,
        priceVnd: marketProducts.priceVnd,
        stockQuantity: marketProducts.stockQuantity,
      })
      .from(marketProducts)
      .where(
        and(
          inArray(marketProducts.id, productIds),
          eq(marketProducts.status, 'published'),
        ),
      );
  }

  // The user ID stays in the query so another user's order is never returned.
  findOrderForUser(orderId: string, userId: string) {
    return this.db
      .select({
        id: marketOrders.id,
        paymentCode: marketOrders.paymentCode,
        paymentMethod: marketOrders.paymentMethod,
        totalAmountVnd: marketOrders.totalAmountVnd,
        status: marketOrders.status,
        expiresAt: marketOrders.expiresAt,
        paidAt: marketOrders.paidAt,
        productId: marketOrderItems.productId,
        productTitle: marketOrderItems.productTitle,
        bookUrl: marketOrderItems.bookUrl,
        bookFileId: marketOrderItems.bookFileId,
        quantity: marketOrderItems.quantity,
        unitPriceVnd: marketOrderItems.unitPriceVnd,
        lineTotalVnd: marketOrderItems.lineTotalVnd,
      })
      .from(marketOrders)
      .innerJoin(
        marketOrderItems,
        eq(marketOrderItems.orderId, marketOrders.id),
      )
      .where(and(eq(marketOrders.id, orderId), eq(marketOrders.userId, userId)))
      .orderBy(asc(marketOrderItems.productTitle));
  }

  findPurchasesForUser(userId: string) {
    const bookUrl = sql<
      string | null
    >`CASE WHEN ${marketOrderItems.bookFileId} IS NOT NULL THEN NULL ELSE COALESCE(${marketOrderItems.bookUrl}, ${marketProducts.bookUrl}) END`;
    const bookFileId = sql<
      string | null
    >`CASE WHEN ${marketOrderItems.bookUrl} IS NOT NULL THEN NULL ELSE COALESCE(${marketOrderItems.bookFileId}, ${marketProducts.bookFileId}) END`;
    return this.db
      .selectDistinctOn([marketProducts.id], {
        productId: marketProducts.id,
        productTitle: marketOrderItems.productTitle,
        bookUrl,
        bookFileId,
        purchasedAt: marketOrders.paidAt,
      })
      .from(marketOrderItems)
      .innerJoin(marketOrders, eq(marketOrders.id, marketOrderItems.orderId))
      .innerJoin(
        marketProducts,
        eq(marketProducts.id, marketOrderItems.productId),
      )
      .where(
        and(eq(marketOrders.userId, userId), eq(marketOrders.status, 'PAID')),
      )
      .orderBy(
        asc(marketProducts.id),
        desc(marketOrders.paidAt),
        desc(marketOrders.id),
      );
  }
}
