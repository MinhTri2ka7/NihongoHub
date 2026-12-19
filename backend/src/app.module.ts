import { Module } from '@nestjs/common';
import { APP_FILTER } from '@nestjs/core';
import { createObserveModule } from '@nestjs/observe';
import { AppController } from './app.controller.js';
import { AppService } from './app.service.js';
import { HealthModule } from './health/health.module.js';
import { envConfig } from './config/env.config.js';
import { HttpExceptionFilter } from './common/filters/http-exception.filter.js';
import { RequestLogService } from './common/logging/request-log.service.js';
import { RequestLoggingMiddleware } from './common/middleware/request-logging.middleware.js';
import { DatabaseModule } from './infrastructure/database/database.module.js';
import { CloudwatchModule } from './infrastructure/cloudwatch/cloudwatch.module.js';
import { LlmModule } from './infrastructure/llm/llm.module.js';
import { R2Module } from './infrastructure/storage/r2.module.js';
import { SqsModule } from './infrastructure/queue/sqs.module.js';
import { EmailModule } from './infrastructure/email/email.module.js';
import { RedisModule } from './infrastructure/redis/redis.module.js';
import { VerificationsModule } from './common/verifications/verifications.module.js';
import { OAuthModule } from './module/oauth/oauth.module.js';
import { NihongoMcpModule } from './module/mcp/nihongo-mcp.module.js';
import { AuthModule } from './module/auth/auth.module.js';
import { UserModule } from './module/user/user.module.js';
import { VocabularyModule } from './module/vocabulary/vocabulary.module.js';
import { QuizModule } from './module/quiz/quiz.module.js';
import { GrammarModule } from './module/grammar/grammar.module.js';
import { ProgressModule } from './module/progress/progress.module.js';
import { MarketModule } from './module/market/market.module.js';
import { ReaderModule } from './module/reader/reader.module.js';
import { WalletModule } from './module/wallet/wallet.module.js';

export const { ObserveModule, ObserveInstrument } = createObserveModule();

@Module({
  imports: [
    VerificationsModule,
    AuthModule,
    OAuthModule,
    ...(envConfig.mcp.enabled ? [NihongoMcpModule] : []),
    UserModule,
    VocabularyModule,
    QuizModule,
    GrammarModule,
    ProgressModule,
    MarketModule,
    WalletModule,
    ReaderModule,
    LlmModule,
    DatabaseModule,
    CloudwatchModule,
    R2Module,
    SqsModule,
    EmailModule,
    RedisModule,
    HealthModule,
    // Distributed tracing, auto-correlated logs, request/job metrics, error
    // telemetry, alarms, and more — out of the box. Sign up at https://observe.nestjs.com
    ObserveModule.forRootAsync({
      useFactory: () => ({
        ...envConfig.observe,
        runtimeMetrics: !process.versions?.['webcontainer'],
        serviceId: 'nest-typescript-starter',
      }),
    }),
  ],
  controllers: [AppController],
  providers: [
    AppService,
    RequestLogService,
    RequestLoggingMiddleware,
    { provide: APP_FILTER, useClass: HttpExceptionFilter },
  ],
})
export class AppModule {}
