import { Injectable } from '@nestjs/common';
import { AdminWalletRepository } from './admin-wallet.repository.js';
import type {
  AdminTopupsQueryDto,
  AdminTransactionsQueryDto,
  AdminWalletQueryDto,
} from './admin-wallet.dto.js';

@Injectable()
export class AdminWalletService {
  constructor(private readonly repository: AdminWalletRepository) {}
  listWallets(query: AdminWalletQueryDto) {
    return this.repository.listWallets(query);
  }
  listTransactions(query: AdminTransactionsQueryDto) {
    return this.repository.listTransactions(query);
  }
  listTopups(query: AdminTopupsQueryDto) {
    return this.repository.listTopups(query);
  }
  overview() {
    return this.repository.overview();
  }
}
