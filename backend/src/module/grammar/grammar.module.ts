import { AuthGuard } from '../auth/auth.guard.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { AdminGrammarController } from './admin/admin-grammar.controller.js';
import { AdminGrammarService } from './admin/admin-grammar.service.js';
import { AdminGrammarRepository } from './admin/admin-grammar.repository.js';
import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module.js';
import { VerificationsModule } from '../../common/verifications/verifications.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { OAuthModule } from '../oauth/oauth.module.js';
import { GrammarController } from './grammar.controller.js';
import { GrammarRepository } from './grammar.repository.js';
import { GrammarService } from './grammar.service.js';

@Module({
  imports: [AuthModule, OAuthModule, DatabaseModule, VerificationsModule],
  controllers: [GrammarController, AdminGrammarController],
  providers: [
    RolesGuard,
    AuthGuard,
    AdminGrammarRepository,
    AdminGrammarService,
    GrammarRepository,
    GrammarService,
  ],
  exports: [AdminGrammarService],
})
export class GrammarModule {}
