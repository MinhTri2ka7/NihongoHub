import { Module } from '@nestjs/common';
import { AuthPasswordService } from './auth-password.service.js';
import { AuthVerificationTokenService } from './auth-verification-token.service.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { AuthRepository } from './auth.repository.js';
import { AuthSessionService } from './auth-session.service.js';
import { EmailModule } from '../../infrastructure/email/email.module.js';
import { RedisModule } from '../../infrastructure/redis/redis.module.js';
import { VerificationsModule } from '../../common/verifications/verifications.module.js';
import { DatabaseModule } from '../../infrastructure/database/database.module.js';

@Module({
  imports: [EmailModule, RedisModule, VerificationsModule, DatabaseModule],
  controllers: [AuthController],
  providers: [
    AuthPasswordService,
    AuthVerificationTokenService,
    AuthRepository,
    AuthService,
    AuthSessionService,
  ],
  exports: [
    AuthPasswordService,
    AuthVerificationTokenService,
    AuthService,
    AuthSessionService,
  ],
})
export class AuthModule {}
