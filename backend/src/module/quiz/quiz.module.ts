import { Module } from '@nestjs/common';
import { DatabaseModule } from '../../infrastructure/database/database.module.js';
import { VerificationsModule } from '../../common/verifications/verifications.module.js';
import { AuthModule } from '../auth/auth.module.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { QuizController } from './quiz.controller.js';
import { QuizRepository } from './quiz.repository.js';
import { QuizService } from './quiz.service.js';

@Module({
  imports: [AuthModule, VerificationsModule, DatabaseModule],
  controllers: [QuizController],
  providers: [AuthGuard, QuizRepository, QuizService],
})
export class QuizModule {}
