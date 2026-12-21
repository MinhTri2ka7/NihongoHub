import { Module } from '@nestjs/common';
import { RedisModule } from '../../infrastructure/redis/redis.module.js';
import { DatabaseModule } from '../../infrastructure/database/database.module.js';
import { VerificationsModule } from '../../common/verifications/verifications.module.js';
import {
  OAuthAuthorizationController,
  OAuthMetadataController,
} from './oauth-authorization.controller.js';
import { OAuthAuthorizationService } from './oauth-authorization.service.js';
import { OAuthController } from './oauth.controller.js';
import { OAuthRepository } from './oauth.repository.js';
import { OAuthSigningService } from './oauth-signing.service.js';
import { OAuthTokenService } from './oauth-token.service.js';
import { OAuthDelegationService } from './oauth-delegation.service.js';
import { OAuthMcpAccessService } from './oauth-mcp-access.service.js';
import { OAuthService } from './oauth.service.js';

@Module({
  imports: [RedisModule, DatabaseModule, VerificationsModule],
  controllers: [
    OAuthController,
    OAuthAuthorizationController,
    OAuthMetadataController,
  ],
  providers: [
    OAuthService,
    OAuthRepository,
    OAuthSigningService,
    OAuthTokenService,
    OAuthDelegationService,
    OAuthMcpAccessService,
    OAuthAuthorizationService,
  ],
  exports: [OAuthService, OAuthDelegationService, OAuthMcpAccessService],
})
export class OAuthModule {}
