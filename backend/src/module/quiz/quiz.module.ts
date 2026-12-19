import { RolesGuard } from '../auth/roles.guard.js';
import { AdminQuizController } from './admin/admin-quiz.controller.js';
import { AdminQuizService } from './admin/admin-quiz.service.js';
import { AdminQuizRepository } from './admin/admin-quiz.repository.js';
import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module.js';
import { VerificationsModule } from '../../common/verifications/verifications.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { OAuthModule } from '../oauth/oauth.module.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { QuizController } from './quiz.controller.js';
import { QuizRepository } from './quiz.repository.js';
import { QuizService } from './quiz.service.js';

@Module({
  imports: [AuthModule, OAuthModule, VerificationsModule, DatabaseModule],
  controllers: [QuizController, AdminQuizController],
  providers: [
    RolesGuard,
    AdminQuizRepository,
    AdminQuizService,
    AuthGuard,
    QuizRepository,
    QuizService,
  ],
  exports: [AdminQuizService],
})
export class QuizModule {}
