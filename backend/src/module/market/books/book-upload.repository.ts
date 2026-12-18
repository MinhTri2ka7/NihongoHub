import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, eq, gt, inArray, isNull, lt, or } from 'drizzle-orm';
import type { Database } from '../../../infrastructure/database/database.types.js';
import {
  marketBookFiles as files,
  marketBookDownloadSessions as sessions,
} from '../../../infrastructure/database/schema/market-book-files.schema.js';
import { marketOrderItems as items } from '../../../infrastructure/database/schema/market-order-items.schema.js';
import { marketOrders as orders } from '../../../infrastructure/database/schema/market-orders.schema.js';
import { marketProducts as products } from '../../../infrastructure/database/schema/market-products.schema.js';
import type { CreateBookUploadDto } from './dto/book-upload.dto.js';

export const bookFileFields = {
  id: files.id,
  createdBy: files.createdBy,
  attachedProductId: files.attachedProductId,
  fileName: files.fileName,
  contentType: files.contentType,
  sizeBytes: files.sizeBytes,
  fingerprint: files.fingerprint,
  objectKey: files.objectKey,
  multipartId: files.multipartId,
  partSize: files.partSize,
  status: files.status,
  expiresAt: files.expiresAt,
  leaseUntil: files.leaseUntil,
};
@Injectable()
export class BookUploadRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}
  async create(
    id: string,
    actorId: string,
    input: CreateBookUploadDto,
    objectKey: string,
    partSize: number,
    expiresAt: Date,
  ) {
    const [row] = await this.db
      .insert(files)
      .values({
        id,
        createdBy: actorId,
        ...input,
        objectKey,
        partSize,
        expiresAt,
      })
      .returning(bookFileFields);
    return row;
  }
  async setMultipart(id: string, actorId: string, multipartId: string) {
    await this.db
      .update(files)
      .set({ multipartId })
      .where(
        and(
          eq(files.id, id),
          eq(files.createdBy, actorId),
          eq(files.status, 'PENDING'),
          isNull(files.multipartId),
        ),
      );
  }
  async findOwned(id: string, actorId: string) {
    const [row] = await this.db
      .select(bookFileFields)
      .from(files)
      .where(and(eq(files.id, id), eq(files.createdBy, actorId)))
      .limit(1);
    return row;
  }
  async markRejected(id: string, actorId: string) {
    await this.db
      .update(files)
      .set({ status: 'REJECTED' })
      .where(
        and(
          eq(files.id, id),
          eq(files.createdBy, actorId),
          eq(files.status, 'PENDING'),
        ),
      );
  }
  async claim(
    id: string,
    actorId: string,
    status: 'COMPLETING' | 'ABORTING',
    token: string,
    leaseUntil: Date,
  ) {
    const [row] = await this.db
      .update(files)
      .set({ status, operationToken: token, leaseUntil })
      .where(
        and(
          eq(files.id, id),
          eq(files.createdBy, actorId),
          or(
            eq(files.status, 'PENDING'),
            and(eq(files.status, status), lt(files.leaseUntil, new Date())),
          ),
        ),
      )
      .returning(bookFileFields);
    return row;
  }
  async finish(
    id: string,
    token: string,
    status: 'PENDING' | 'READY' | 'ABORTED' | 'REJECTED' | 'EXPIRED',
  ) {
    const [row] = await this.db
      .update(files)
      .set({ status, operationToken: null, leaseUntil: null })
      .where(
        and(
          eq(files.id, id),
          eq(files.operationToken, token),
          inArray(files.status, ['COMPLETING', 'ABORTING']),
        ),
      )
      .returning(bookFileFields);
    return row;
  }
  async hasPurchase(userId: string, fileId: string) {
    const [row] = await this.db
      .select({ id: items.id })
      .from(items)
      .innerJoin(orders, eq(orders.id, items.orderId))
      .innerJoin(products, eq(products.id, items.productId))
      .where(
        and(
          eq(orders.userId, userId),
          eq(orders.status, 'PAID'),
          or(
            eq(items.bookFileId, fileId),
            and(
              isNull(items.bookFileId),
              isNull(items.bookUrl),
              eq(products.bookFileId, fileId),
            ),
          ),
        ),
      )
      .limit(1);
    return Boolean(row);
  }
  async findReady(id: string) {
    const [row] = await this.db
      .select(bookFileFields)
      .from(files)
      .where(and(eq(files.id, id), eq(files.status, 'READY')))
      .limit(1);
    return row;
  }
  async createDownloadSession(
    userId: string,
    fileId: string,
    tokenHash: string,
    expiresAt: Date,
  ) {
    await this.db
      .insert(sessions)
      .values({ userId, fileId, tokenHash, expiresAt })
      .onConflictDoUpdate({
        target: [sessions.userId, sessions.fileId],
        set: { tokenHash, expiresAt },
      });
  }
  async findDownloadSession(fileId: string, tokenHash: string) {
    const [row] = await this.db
      .select({ userId: sessions.userId })
      .from(sessions)
      .where(
        and(
          eq(sessions.fileId, fileId),
          eq(sessions.tokenHash, tokenHash),
          gt(sessions.expiresAt, new Date()),
        ),
      )
      .limit(1);
    return row;
  }
}
