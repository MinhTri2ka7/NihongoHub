import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module.js';
import { VerificationsModule } from '../../common/verifications/verifications.module.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { WalletController } from './wallet.controller.js';
import { WalletRepository } from './wallet.repository.js';
import { WalletService } from './wallet.service.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { AdminWalletController } from './admin/admin-wallet.controller.js';
import { AdminWalletService } from './admin/admin-wallet.service.js';
import { AdminWalletRepository } from './admin/admin-wallet.repository.js';

@Module({
  imports: [DatabaseModule, VerificationsModule],
  controllers: [WalletController, AdminWalletController],
  providers: [
    AuthGuard,
    RolesGuard,
    WalletRepository,
    WalletService,
    AdminWalletService,
    AdminWalletRepository,
  ],
  exports: [WalletService],
})
export class WalletModule {}
