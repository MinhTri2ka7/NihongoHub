import { Injectable } from '@nestjs/common';
import { InjectDrizzle } from '@nestjs/drizzle';
import { and, count, desc, eq, ilike, or } from 'drizzle-orm';
import type { Database } from '../../../infrastructure/database/database.types.js';
import { users } from '../../../infrastructure/database/schema/users.schema.js';
import { userWallets as wallets } from '../../../infrastructure/database/schema/user-wallets.schema.js';
import { walletTransactions as transactions } from '../../../infrastructure/database/schema/wallet-transactions.schema.js';
import { walletTopups as topups } from '../../../infrastructure/database/schema/wallet-topups.schema.js';
import type {
  AdminTopupsQueryDto,
  AdminTransactionsQueryDto,
  AdminWalletQueryDto,
} from './admin-wallet.dto.js';

const searchPattern = (search?: string) =>
  search?.trim() ? `%${search.trim().replace(/[\\%_]/g, '\\$&')}%` : undefined;

@Injectable()
export class AdminWalletRepository {
  constructor(@InjectDrizzle() private readonly db: Database) {}

  async listWallets(query: AdminWalletQueryDto) {
    const search = searchPattern(query.search);
    const where = search ? ilike(users.email, search) : undefined;
    const ids = this.db
      .select({ id: wallets.id })
      .from(wallets)
      .innerJoin(users, eq(users.id, wallets.userId))
      .where(where)
      .orderBy(desc(wallets.createdAt), desc(wallets.id))
      .limit(query.pageSize)
      .offset((query.page - 1) * query.pageSize)
      .as('page_ids');
    const [items, [total]] = await Promise.all([
      this.db
        .select({
          id: wallets.id,
          userId: wallets.userId,
          email: users.email,
          balanceVnd: wallets.balanceVnd,
          updatedAt: wallets.updatedAt,
        })
        .from(ids)
        .innerJoin(wallets, eq(wallets.id, ids.id))
        .innerJoin(users, eq(users.id, wallets.userId))
        .orderBy(desc(wallets.createdAt), desc(wallets.id)),
      this.db
        .select({ total: count() })
        .from(wallets)
        .innerJoin(users, eq(users.id, wallets.userId))
        .where(where),
    ]);
    return {
      items,
      total: total.total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async listTransactions(query: AdminTransactionsQueryDto) {
    const search = searchPattern(query.search);
    const where = and(
      query.type ? eq(transactions.type, query.type) : undefined,
      search ? ilike(users.email, search) : undefined,
    );
    const ids = this.db
      .select({ id: transactions.id })
      .from(transactions)
      .innerJoin(users, eq(users.id, transactions.userId))
      .where(where)
      .orderBy(desc(transactions.createdAt), desc(transactions.id))
      .limit(query.pageSize)
      .offset((query.page - 1) * query.pageSize)
      .as('page_ids');
    const [items, [total]] = await Promise.all([
      this.db
        .select({
          id: transactions.id,
          userId: transactions.userId,
          email: users.email,
          type: transactions.type,
          amountVnd: transactions.amountVnd,
          balanceAfterVnd: transactions.balanceAfterVnd,
          topupId: transactions.topupId,
          marketOrderId: transactions.marketOrderId,
          createdAt: transactions.createdAt,
        })
        .from(ids)
        .innerJoin(transactions, eq(transactions.id, ids.id))
        .innerJoin(users, eq(users.id, transactions.userId))
        .orderBy(desc(transactions.createdAt), desc(transactions.id)),
      this.db
        .select({ total: count() })
        .from(transactions)
        .innerJoin(users, eq(users.id, transactions.userId))
        .where(where),
    ]);
    return {
      items,
      total: total.total,
      page: query.page,
      pageSize: query.pageSize,
    };
  }

  async listTopups(query: AdminTopupsQueryDto) {
    const search = searchPattern(query.search);
    const where = and(
      query.status ? eq(topups.status, query.status) : undefined,
      search
        ? or(ilike(users.email, search), ilike(topups.paymentCode, search))
        : undefined,
    );
    const ids = this.db
      .select({ id: topups.id })
      .from(topups)
      .innerJoin(users, eq(users.id, topups.userId))
      .where(where)
      .orderBy(desc(topups.createdAt), desc(topups.id))
      .limit(query.pageSize)
      .offset((query.page - 1) * query.pageSize)
      .as('page_ids');
    const [items, [total]] = await Promise.all([
      this.db
        .select({
          id: topups.id,
          userId: topups.userId,
          email: users.email,
          amountVnd: topups.amountVnd,
          paymentCode: topups.paymentCode,
          status: topups.status,
          createdAt: topups.createdAt,
          paidAt: topups.paidAt,
        })
        .from(ids)
        .innerJoin(topups, eq(topups.id, ids.id))
        .innerJoin(users, eq(users.id, topups.userId))
        .orderBy(desc(topups.createdAt), desc(topups.id)),
      this.db
        .select({ total: count() })
        .from(topups)
        .innerJoin(users, eq(users.id, topups.userId))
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
    const [row] = await this.db
      .select({ reviewRequired: count() })
      .from(topups)
      .where(eq(topups.status, 'REVIEW_REQUIRED'));
    return row;
  }
}
