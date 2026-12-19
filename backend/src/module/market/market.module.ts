import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module.js';
import { VerificationsModule } from '../../common/verifications/verifications.module.js';
import { R2Module } from '../../infrastructure/storage/r2.module.js';
import { RedisModule } from '../../infrastructure/redis/redis.module.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { OAuthModule } from '../oauth/oauth.module.js';
import { WalletModule } from '../wallet/wallet.module.js';
import { MarketController } from './market.controller.js';
import { MarketRepository } from './market.repository.js';
import { MarketService } from './market.service.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { AdminMarketController } from './admin/admin-market.controller.js';
import { AdminMarketService } from './admin/admin-market.service.js';
import { AdminMarketRepository } from './admin/admin-market.repository.js';
import { BookUploadController } from './books/book-upload.controller.js';
import { BookUploadService } from './books/book-upload.service.js';
import { BookUploadRepository } from './books/book-upload.repository.js';
import { BookDownloadController } from './books/book-download.controller.js';
import { BookDownloadService } from './books/book-download.service.js';

@Module({
  imports: [
    DatabaseModule,
    OAuthModule,
    R2Module,
    RedisModule,
    VerificationsModule,
    WalletModule,
  ],
  controllers: [
    MarketController,
    AdminMarketController,
    BookUploadController,
    BookDownloadController,
  ],
  providers: [
    BookUploadService,
    BookUploadRepository,
    BookDownloadService,
    AuthGuard,
    RolesGuard,
    MarketRepository,
    MarketService,
    AdminMarketService,
    AdminMarketRepository,
  ],
  exports: [AdminMarketService],
})
export class MarketModule {}
