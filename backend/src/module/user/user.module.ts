import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { VerificationsModule } from '../../common/verifications/verifications.module.js';
import { DatabaseModule } from '../../infrastructure/database/database.module.js';
import { UserController } from './user.controller.js';
import { UserRepository } from './user.repository.js';
import { UserService } from './user.service.js';

@Module({
  imports: [AuthModule, DatabaseModule, VerificationsModule],
  controllers: [UserController],
  providers: [AuthGuard, UserRepository, UserService],
})
export class UserModule {}
