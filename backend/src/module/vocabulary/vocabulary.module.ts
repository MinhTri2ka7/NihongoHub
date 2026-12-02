import { Module } from '@nestjs/common';
import { VerificationsModule } from '../../common/verifications/verifications.module.js';
import { DatabaseModule } from '../../infrastructure/database/database.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { VocabularyController } from './vocabulary.controller.js';
import { VocabularyRepository } from './vocabulary.repository.js';
import { VocabularyService } from './vocabulary.service.js';

@Module({
  imports: [AuthModule, VerificationsModule, DatabaseModule],
  controllers: [VocabularyController],
  providers: [AuthGuard, VocabularyRepository, VocabularyService],
})
export class VocabularyModule {}
