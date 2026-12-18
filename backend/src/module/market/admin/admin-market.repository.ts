import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, count, desc, eq, ilike, max, or, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import type { Database } from '../../../infrastructure/database/database.types.js';
import { marketProducts as products } from '../../../infrastructure/database/schema/market-products.schema.js';
import { marketProductImages as images } from '../../../infrastructure/database/schema/market-product-images.schema.js';
import { marketImageUploads as uploads } from '../../../infrastructure/database/schema/market-image-uploads.schema.js';
import { marketAuditLogs as audit } from '../../../infrastructure/database/schema/market-audit-logs.schema.js';
import { marketOrders as orders } from '../../../infrastructure/database/schema/market-orders.schema.js';
import { marketOrderItems as orderItems } from '../../../infrastructure/database/schema/market-order-items.schema.js';
import { users } from '../../../infrastructure/database/schema/users.schema.js';
import { marketBookFiles as books } from '../../../infrastructure/database/schema/market-book-files.schema.js';
import type {
  AdminPageQueryDto,
  AdminProductsQueryDto,
  AdminOrdersQueryDto,
  SaveAdminProductDto,
} from './dto/admin-market.dto.js';

const productFields = {
  id: products.id,
  slug: products.slug,
  title: products.title,
  japaneseTitle: products.japaneseTitle,
  category: products.category,
  level: products.level,
  pages: products.pages,
  priceVnd: products.priceVnd,
  stockQuantity: products.stockQuantity,
  description: products.description,
  contents: products.contents,
  bookUrl: products.bookUrl,
  bookSource: products.bookSource,
  bookFileId: products.bookFileId,
  status: products.status,
  createdAt: products.createdAt,
  updatedAt: products.updatedAt,
};
const uploadFields = {
  id: uploads.id,
  createdBy: uploads.createdBy,
  productId: uploads.productId,
  objectKey: uploads.objectKey,
  finalObjectKey: uploads.finalObjectKey,
  contentType: uploads.contentType,
  sizeBytes: uploads.sizeBytes,
  status: uploads.status,
  expiresAt: uploads.expiresAt,
};
const orderFields = {
  id: orders.id,
  userId: orders.userId,
  buyerEmail: users.email,
  totalAmountVnd: orders.totalAmountVnd,
  status: orders.status,
  paymentMethod: orders.paymentMethod,
  createdAt: orders.createdAt,
  paidAt: orders.paidAt,
};
export const literalSearch = (value?: string) =>
  value?.trim().replace(/[\\%_]/g, '\\$&');

@Injectable()
export class AdminMarketRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async listProducts(query: AdminProductsQueryDto) {
    const search = literalSearch(query.search);
    const where = and(
      query.status ? eq(products.status, query.status) : undefined,
      query.category ? eq(products.category, query.category) : undefined,
      query.level ? eq(products.level, query.level) : undefined,
      search
        ? or(
            ilike(products.title, `%${search}%`),
            ilike(products.slug, `%${search}%`),
            eq(products.id, query.search!.trim()),
          )
        : undefined,
    );
    const ids = this.db
      .select({ id: products.id })
      .from(products)
      .where(where)
      .orderBy(desc(products.createdAt), desc(products.id))
      .limit(query.pageSize)
      .offset((query.page - 1) * query.pageSize)
      .as('page_ids');
    const [items, [total]] = await Promise.all([
      this.db
        .select({ ...productFields, coverImageId: images.id })
        .from(ids)
        .innerJoin(products, eq(products.id, ids.id))
        .leftJoin(
          images,
          and(eq(images.productId, products.id), eq(images.isCover, true)),
        )
        .orderBy(desc(products.createdAt), desc(products.id)),
      this.db.select({ total: count() }).from(products).where(where),
    ]);
    return {
      items,
      total: total.total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async findProduct(id: string) {
    const [product] = await this.db
      .select({ ...productFields, coverImageId: images.id })
      .from(products)
      .leftJoin(
        images,
        and(eq(images.productId, products.id), eq(images.isCover, true)),
      )
      .where(eq(products.id, id))
      .limit(1);
    return product;
  }

  async saveProduct(
    actorId: string,
    id: string | undefined,
    input: SaveAdminProductDto,
  ) {
    return this.db.transaction(async (tx) => {
      const productId = id ?? randomUUID();
      let previousUpdatedAt = 0;
      if (id) {
        const [existing] = await tx
          .select({ id: products.id, updatedAt: products.updatedAt })
          .from(products)
          .where(eq(products.id, id))
          .for('update');
        if (!existing) return { error: 'missing' } as const;
        previousUpdatedAt = existing.updatedAt.getTime();
        if (
          !input.expectedUpdatedAt ||
          existing.updatedAt.getTime() !==
            new Date(input.expectedUpdatedAt).getTime()
        )
          return { error: 'conflict' } as const;
      }
      let upload: { id: string; finalObjectKey: string } | undefined;
      if (input.coverImageId) {
        const [row] = await tx
          .select(uploadFields)
          .from(uploads)
          .where(
            and(
              eq(uploads.id, input.coverImageId),
              eq(uploads.createdBy, actorId),
            ),
          )
          .for('update');
        if (
          !row ||
          row.status !== 'READY' ||
          (row.productId && row.productId !== productId) ||
          (!row.productId && row.expiresAt.getTime() < Date.now())
        )
          return { error: 'image' } as const;
        upload = row;
      }
      if (input.bookSource === 'file') {
        const [file] = await tx
          .select({
            id: books.id,
            status: books.status,
            createdBy: books.createdBy,
            attachedProductId: books.attachedProductId,
          })
          .from(books)
          .where(eq(books.id, input.bookFileId!))
          .for('update');
        if (
          !file ||
          file.status !== 'READY' ||
          (file.attachedProductId && file.attachedProductId !== productId) ||
          (!file.attachedProductId && file.createdBy !== actorId)
        )
          return { error: 'book' } as const;
      }
      const values = {
        slug: input.slug,
        title: input.title.trim(),
        japaneseTitle: input.japaneseTitle.trim(),
        category: input.category,
        level: input.level,
        pages: input.pages,
        priceVnd: input.priceVnd,
        stockQuantity: input.stockQuantity,
        description: input.description,
        contents: input.contents,
        bookUrl: input.bookUrl,
        bookSource: input.bookSource ?? 'url',
        bookFileId: input.bookFileId ?? null,
        status: input.status,
        updatedAt: new Date(Math.max(Date.now(), previousUpdatedAt + 1)),
      };
      const [saved] = id
        ? await tx
            .update(products)
            .set(values)
            .where(eq(products.id, id))
            .returning(productFields)
        : await tx
            .insert(products)
            .values({ id: productId, ...values })
            .returning(productFields);
      if (input.bookSource === 'file')
        await tx
          .update(books)
          .set({ attachedProductId: productId })
          .where(eq(books.id, input.bookFileId!));
      if (upload) {
        await tx
          .update(images)
          .set({ isCover: false })
          .where(
            and(eq(images.productId, productId), eq(images.isCover, true)),
          );
        const [position] = await tx
          .select({ last: max(images.displayOrder) })
          .from(images)
          .where(eq(images.productId, productId));
        await tx
          .insert(images)
          .values({
            id: upload.id,
            productId,
            objectKey: upload.finalObjectKey,
            altText: saved.title,
            displayOrder: (position.last ?? 0) + 1,
            isCover: true,
          })
          .onConflictDoUpdate({
            target: images.id,
            set: { isCover: true, altText: saved.title },
          });
        await tx
          .update(uploads)
          .set({ productId })
          .where(eq(uploads.id, upload.id));
      }
      await tx.insert(audit).values({
        actorId,
        productId,
        productTitle: saved.title,
        action: id ? 'PRODUCT_UPDATED' : 'PRODUCT_CREATED',
      });
      const [cover] = await tx
        .select({ id: images.id })
        .from(images)
        .where(and(eq(images.productId, productId), eq(images.isCover, true)))
        .limit(1);
      return {
        product: { ...saved, coverImageId: cover?.id ?? null },
      } as const;
    });
  }

  async createUpload(input: typeof uploads.$inferInsert) {
    const [row] = await this.db
      .insert(uploads)
      .values(input)
      .returning(uploadFields);
    return row;
  }

  async findUpload(id: string, actorId: string) {
    const [row] = await this.db
      .select(uploadFields)
      .from(uploads)
      .where(and(eq(uploads.id, id), eq(uploads.createdBy, actorId)))
      .limit(1);
    return row;
  }

  async transitionUpload(id: string, actorId: string, status: string) {
    const [row] = await this.db
      .update(uploads)
      .set({
        status,
        ...(status === 'READY'
          ? { expiresAt: new Date(Date.now() + 86400000) }
          : {}),
      })
      .where(
        and(
          eq(uploads.id, id),
          eq(uploads.createdBy, actorId),
          eq(uploads.status, 'PENDING'),
        ),
      )
      .returning(uploadFields);
    return row;
  }

  async findCover(productId: string) {
    const [row] = await this.db
      .select({ objectKey: images.objectKey })
      .from(images)
      .where(and(eq(images.productId, productId), eq(images.isCover, true)))
      .limit(1);
    return row;
  }

  async listOrders(query: AdminOrdersQueryDto) {
    const search = literalSearch(query.search);
    const where = and(
      query.status ? eq(orders.status, query.status) : undefined,
      search
        ? or(
            ilike(users.email, `%${search}%`),
            ilike(sql<string>`${orders.id}::text`, `%${search}%`),
          )
        : undefined,
    );
    const ids = this.db
      .select({ id: orders.id })
      .from(orders)
      .innerJoin(users, eq(users.id, orders.userId))
      .where(where)
      .orderBy(desc(orders.createdAt), desc(orders.id))
      .limit(query.pageSize)
      .offset((query.page - 1) * query.pageSize)
      .as('page_ids');
    const [items, [total]] = await Promise.all([
      this.db
        .select(orderFields)
        .from(ids)
        .innerJoin(orders, eq(orders.id, ids.id))
        .innerJoin(users, eq(users.id, orders.userId))
        .orderBy(desc(orders.createdAt), desc(orders.id)),
      this.db
        .select({ total: count() })
        .from(orders)
        .innerJoin(users, eq(users.id, orders.userId))
        .where(where),
    ]);
    return {
      items,
      total: total.total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async findOrder(id: string) {
    const [order] = await this.db
      .select(orderFields)
      .from(orders)
      .innerJoin(users, eq(users.id, orders.userId))
      .where(eq(orders.id, id))
      .limit(1);
    if (!order) return undefined;
    const items = await this.db
      .select({
        productId: orderItems.productId,
        productTitle: orderItems.productTitle,
        quantity: orderItems.quantity,
        unitPriceVnd: orderItems.unitPriceVnd,
        lineTotalVnd: orderItems.lineTotalVnd,
      })
      .from(orderItems)
      .where(eq(orderItems.orderId, id))
      .orderBy(orderItems.id);
    return { ...order, items };
  }

  async listAudit(query: AdminPageQueryDto) {
    const search = literalSearch(query.search);
    const where = search
      ? or(
          ilike(audit.productTitle, `%${search}%`),
          ilike(users.email, `%${search}%`),
        )
      : undefined;
    const ids = this.db
      .select({ id: audit.id })
      .from(audit)
      .innerJoin(users, eq(users.id, audit.actorId))
      .where(where)
      .orderBy(desc(audit.createdAt), desc(audit.id))
      .limit(query.pageSize)
      .offset((query.page - 1) * query.pageSize)
      .as('page_ids');
    const [items, [total]] = await Promise.all([
      this.db
        .select({
          id: audit.id,
          actorEmail: users.email,
          action: audit.action,
          productId: audit.productId,
          productTitle: audit.productTitle,
          createdAt: audit.createdAt,
        })
        .from(ids)
        .innerJoin(audit, eq(audit.id, ids.id))
        .innerJoin(users, eq(users.id, audit.actorId))
        .orderBy(desc(audit.createdAt), desc(audit.id)),
      this.db
        .select({ total: count() })
        .from(audit)
        .innerJoin(users, eq(users.id, audit.actorId))
        .where(where),
    ]);
    return {
      items,
      total: total.total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async overview() {
    const [[catalog], [sales]] = await Promise.all([
      this.db
        .select({
          products: count(),
          published:
            sql<number>`count(*) filter (where ${products.status} = 'published')`.mapWith(
              Number,
            ),
          draft:
            sql<number>`count(*) filter (where ${products.status} = 'draft')`.mapWith(
              Number,
            ),
        })
        .from(products),
      this.db
        .select({
          paidOrders: count(),
          revenueVnd: sql<string>`coalesce(sum(${orders.totalAmountVnd}), 0)`,
        })
        .from(orders)
        .where(eq(orders.status, 'PAID')),
    ]);
    return {
      ...catalog,
      paidOrders: sales.paidOrders,
      revenueVnd: sales.revenueVnd,
    };
  }
}
