import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module.js';
import { VerificationsModule } from '../../common/verifications/verifications.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { GrammarController } from './grammar.controller.js';
import { GrammarRepository } from './grammar.repository.js';
import { GrammarService } from './grammar.service.js';

@Module({
  imports: [AuthModule, DatabaseModule, VerificationsModule],
  controllers: [GrammarController],
  providers: [GrammarRepository, GrammarService],
})
export class GrammarModule {}
