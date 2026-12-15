import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, asc, desc, eq, gte, inArray, sql } from 'drizzle-orm';
import type { Database } from '../../infrastructure/database/database.types.js';
import { marketOrderItems } from '../../infrastructure/database/schema/market-order-items.schema.js';
import { marketOrders } from '../../infrastructure/database/schema/market-orders.schema.js';
import { marketProducts } from '../../infrastructure/database/schema/market-products.schema.js';
import { userWallets } from '../../infrastructure/database/schema/user-wallets.schema.js';
import { walletPaymentEvents } from '../../infrastructure/database/schema/wallet-payment-events.schema.js';
import { walletTopups } from '../../infrastructure/database/schema/wallet-topups.schema.js';
import { walletTransactions } from '../../infrastructure/database/schema/wallet-transactions.schema.js';

class StockReservationConflictError extends Error {}

@Injectable()
export class WalletRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  // Wallet reads and top-up creation/status.
  async getWallet(userId: string) {
    const [wallet] = await this.ensureWallet(this.db, userId);
    const transactions = await this.db
      .select({
        id: walletTransactions.id,
        type: walletTransactions.type,
        amountVnd: walletTransactions.amountVnd,
        balanceAfterVnd: walletTransactions.balanceAfterVnd,
        createdAt: walletTransactions.createdAt,
      })
      .from(walletTransactions)
      .where(eq(walletTransactions.userId, userId))
      .orderBy(desc(walletTransactions.createdAt), desc(walletTransactions.id))
      .limit(20);
    return { balanceVnd: wallet.balanceVnd, transactions };
  }

  async createTopup(input: {
    userId: string;
    amountVnd: number;
    paymentCode: string;
  }) {
    await this.ensureWallet(this.db, input.userId);
    return this.db.transaction(async (tx) => {
      const [topup] = await tx.insert(walletTopups).values(input).returning({
        id: walletTopups.id,
        amountVnd: walletTopups.amountVnd,
        paymentCode: walletTopups.paymentCode,
        status: walletTopups.status,
        createdAt: walletTopups.createdAt,
      });
      if (!topup) throw new Error('Wallet top-up insert returned no row');
      return topup;
    });
  }

  async findTopupForUser(id: string, userId: string) {
    const [topup] = await this.db
      .select({
        id: walletTopups.id,
        amountVnd: walletTopups.amountVnd,
        status: walletTopups.status,
        paidAt: walletTopups.paidAt,
      })
      .from(walletTopups)
      .where(and(eq(walletTopups.id, id), eq(walletTopups.userId, userId)))
      .limit(1);
    return topup;
  }

  // One transaction reserves stock, debits the wallet, and writes the paid order.
  async purchaseWithWallet(input: {
    userId: string;
    totalAmountVnd: number;
    items: Array<{
      productId: string;
      productTitle: string;
      bookUrl: string | null;
      bookFileId?: string | null;
      quantity: number;
      unitPriceVnd: number;
      lineTotalVnd: number;
    }>;
  }) {
    await this.ensureWallet(this.db, input.userId);
    try {
      return await this.db.transaction(async (tx) => {
        const products = await tx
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
              inArray(
                marketProducts.id,
                input.items.map((item) => item.productId),
              ),
              eq(marketProducts.status, 'published'),
            ),
          )
          .orderBy(asc(marketProducts.id))
          .for('update');
        const productById = new Map(
          products.map((product) => [product.id, product]),
        );
        if (
          input.items.some((item) => {
            const product = productById.get(item.productId);
            return (
              !product ||
              product.title !== item.productTitle ||
              product.bookUrl !== item.bookUrl ||
              (product.bookFileId ?? null) !== (item.bookFileId ?? null) ||
              product.priceVnd !== item.unitPriceVnd
            );
          })
        ) {
          return { status: 'PRODUCT_CHANGED' as const };
        }

        if (
          input.items.some((item) => {
            const product = productById.get(item.productId);
            return !product || product.stockQuantity < item.quantity;
          })
        ) {
          return { status: 'OUT_OF_STOCK' as const };
        }

        const now = new Date();
        const [wallet] =
          input.totalAmountVnd === 0
            ? await tx
                .select({ balanceAfterVnd: userWallets.balanceVnd })
                .from(userWallets)
                .where(eq(userWallets.userId, input.userId))
                .for('update')
            : await tx
                .update(userWallets)
                .set({
                  balanceVnd: sql`${userWallets.balanceVnd} - ${input.totalAmountVnd}`,
                  updatedAt: now,
                })
                .where(
                  and(
                    eq(userWallets.userId, input.userId),
                    gte(userWallets.balanceVnd, input.totalAmountVnd),
                  ),
                )
                .returning({ balanceAfterVnd: userWallets.balanceVnd });
        if (!wallet) {
          return { status: 'INSUFFICIENT_BALANCE' as const };
        }

        for (const item of [...input.items].sort((left, right) =>
          left.productId.localeCompare(right.productId),
        )) {
          const product = productById.get(item.productId);
          if (!product) continue;
          const [updatedProduct] = await tx
            .update(marketProducts)
            .set({
              stockQuantity: sql`${marketProducts.stockQuantity} - ${item.quantity}`,
              updatedAt: now,
            })
            .where(
              and(
                eq(marketProducts.id, item.productId),
                eq(marketProducts.status, 'published'),
                gte(marketProducts.stockQuantity, item.quantity),
              ),
            )
            .returning({ id: marketProducts.id });
          if (!updatedProduct) throw new StockReservationConflictError();
        }

        const [order] = await tx
          .insert(marketOrders)
          .values({
            userId: input.userId,
            paymentMethod: 'WALLET',
            totalAmountVnd: input.totalAmountVnd,
            status: 'PAID',
            paidAt: now,
          })
          .returning({ id: marketOrders.id });
        if (!order) throw new Error('Market order insert returned no row');

        await tx
          .insert(marketOrderItems)
          .values(input.items.map((item) => ({ orderId: order.id, ...item })));

        if (input.totalAmountVnd > 0)
          await tx.insert(walletTransactions).values({
            userId: input.userId,
            type: 'DEBIT',
            amountVnd: input.totalAmountVnd,
            balanceAfterVnd: wallet.balanceAfterVnd,
            marketOrderId: order.id,
          });
        return {
          status: 'PAID' as const,
          orderId: order.id,
          balanceAfterVnd: wallet.balanceAfterVnd,
          paidAt: now,
        };
      });
    } catch (error) {
      if (error instanceof StockReservationConflictError)
        return { status: 'OUT_OF_STOCK' as const };
      throw error;
    }
  }

  // One transaction deduplicates the provider event and applies a valid credit.
  async processSePayEvent(input: {
    transactionId: string;
    amountVnd: number;
    paymentCode: string | null;
    referenceCode: string | null;
    transferType: string;
    receivedAt: Date;
    accountMatches: boolean;
  }) {
    return this.db.transaction(async (tx) => {
      const [event] = await tx
        .insert(walletPaymentEvents)
        .values({
          sepayTransactionId: input.transactionId,
          outcome: 'IGNORED',
          amountVnd: input.amountVnd,
          paymentCode: input.paymentCode,
          referenceCode: input.referenceCode,
          transferType: input.transferType,
          receivedAt: input.receivedAt,
        })
        .onConflictDoNothing()
        .returning({
          sepayTransactionId: walletPaymentEvents.sepayTransactionId,
        });
      if (!event) return { duplicate: true };

      if (!input.accountMatches || input.transferType.toLowerCase() !== 'in') {
        await tx
          .update(walletPaymentEvents)
          .set({ outcome: 'IGNORED' })
          .where(
            eq(walletPaymentEvents.sepayTransactionId, input.transactionId),
          );
        return { duplicate: false, credited: false };
      }
      if (!input.paymentCode) {
        await tx
          .update(walletPaymentEvents)
          .set({ outcome: 'UNMATCHED' })
          .where(
            eq(walletPaymentEvents.sepayTransactionId, input.transactionId),
          );
        return { duplicate: false, credited: false };
      }

      const [topup] = await tx
        .select({
          id: walletTopups.id,
          userId: walletTopups.userId,
          amountVnd: walletTopups.amountVnd,
          status: walletTopups.status,
        })
        .from(walletTopups)
        .where(eq(walletTopups.paymentCode, input.paymentCode))
        .for('update');
      if (!topup) {
        await tx
          .update(walletPaymentEvents)
          .set({ outcome: 'UNMATCHED' })
          .where(
            eq(walletPaymentEvents.sepayTransactionId, input.transactionId),
          );
        return { duplicate: false, credited: false };
      }

      if (topup.status === 'PAID') {
        await tx
          .update(walletPaymentEvents)
          .set({ topupId: topup.id, outcome: 'IGNORED' })
          .where(
            eq(walletPaymentEvents.sepayTransactionId, input.transactionId),
          );
        return { duplicate: false, credited: false };
      }
      if (topup.amountVnd !== input.amountVnd) {
        await tx
          .update(walletTopups)
          .set({ status: 'REVIEW_REQUIRED' })
          .where(eq(walletTopups.id, topup.id));
        await tx
          .update(walletPaymentEvents)
          .set({ topupId: topup.id, outcome: 'REVIEW_REQUIRED' })
          .where(
            eq(walletPaymentEvents.sepayTransactionId, input.transactionId),
          );
        return { duplicate: false, credited: false };
      }

      const [wallet] = await tx
        .select({ id: userWallets.id, balanceVnd: userWallets.balanceVnd })
        .from(userWallets)
        .where(eq(userWallets.userId, topup.userId))
        .for('update');
      if (!wallet) throw new Error('Top-up wallet was not initialized');
      const balanceAfterVnd = wallet.balanceVnd + input.amountVnd;
      if (balanceAfterVnd > 2_147_483_647) {
        await tx
          .update(walletTopups)
          .set({ status: 'REVIEW_REQUIRED' })
          .where(eq(walletTopups.id, topup.id));
        await tx
          .update(walletPaymentEvents)
          .set({ topupId: topup.id, outcome: 'REVIEW_REQUIRED' })
          .where(
            eq(walletPaymentEvents.sepayTransactionId, input.transactionId),
          );
        return { duplicate: false, credited: false };
      }
      await tx
        .update(userWallets)
        .set({ balanceVnd: balanceAfterVnd, updatedAt: new Date() })
        .where(eq(userWallets.id, wallet.id));
      await tx.insert(walletTransactions).values({
        userId: topup.userId,
        type: 'CREDIT',
        amountVnd: input.amountVnd,
        balanceAfterVnd,
        topupId: topup.id,
      });
      await tx
        .update(walletTopups)
        .set({ status: 'PAID', paidAt: input.receivedAt })
        .where(eq(walletTopups.id, topup.id));
      await tx
        .update(walletPaymentEvents)
        .set({ topupId: topup.id, outcome: 'CREDITED' })
        .where(eq(walletPaymentEvents.sepayTransactionId, input.transactionId));
      return { duplicate: false, credited: true };
    });
  }

  // Ensure the wallet row exists before reads, top-ups, or purchases.
  private async ensureWallet(db: Database, userId: string) {
    const created = await db
      .insert(userWallets)
      .values({ userId })
      .onConflictDoNothing({ target: userWallets.userId })
      .returning({ id: userWallets.id, balanceVnd: userWallets.balanceVnd });
    if (created.length) return created;
    return db
      .select({ id: userWallets.id, balanceVnd: userWallets.balanceVnd })
      .from(userWallets)
      .where(eq(userWallets.userId, userId))
      .limit(1);
  }
}
