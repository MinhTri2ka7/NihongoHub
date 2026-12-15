import { RolesGuard } from '../auth/roles.guard.js';
import { AdminVocabularyController } from './admin/admin-vocabulary.controller.js';
import { AdminVocabularyService } from './admin/admin-vocabulary.service.js';
import { AdminVocabularyRepository } from './admin/admin-vocabulary.repository.js';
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
  controllers: [VocabularyController, AdminVocabularyController],
  providers: [
    RolesGuard,
    AdminVocabularyRepository,
    AdminVocabularyService,
    AuthGuard,
    VocabularyRepository,
    VocabularyService,
  ],
})
export class VocabularyModule {}
