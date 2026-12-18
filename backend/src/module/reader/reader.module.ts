import { Module } from '@nestjs/common';
import { VerificationsModule } from '../../common/verifications/verifications.module.js';
import { LlmModule } from '../../infrastructure/llm/llm.module.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { ReaderController } from './reader.controller.js';
import { ReaderService } from './reader.service.js';
import { ReaderErrorLogService } from './reader-error-log.service.js';

@Module({
  imports: [VerificationsModule, LlmModule],
  controllers: [ReaderController],
  providers: [AuthGuard, ReaderService, ReaderErrorLogService],
})
export class ReaderModule {}
