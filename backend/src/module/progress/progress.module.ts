import { Module } from '@nestjs/common';
import { VerificationsModule } from '../../common/verifications/verifications.module.js';
import { DatabaseModule } from '../../infrastructure/database/database.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { ProgressController } from './progress.controller.js';
import { ProgressRepository } from './progress.repository.js';
import { ProgressService } from './progress.service.js';

@Module({
  imports: [AuthModule, DatabaseModule, VerificationsModule],
  controllers: [ProgressController],
  providers: [AuthGuard, ProgressRepository, ProgressService],
})
export class ProgressModule {}
