import { Module } from '@nestjs/common';
import { GrammarModule } from '../grammar/grammar.module.js';
import { MarketModule } from '../market/market.module.js';
import { QuizModule } from '../quiz/quiz.module.js';
import { VocabularyModule } from '../vocabulary/vocabulary.module.js';
import { GrammarMcpTools } from './grammar.tools.js';
import { MarketMcpTools } from './market.tools.js';
import { QuizMcpTools } from './quiz.tools.js';
import { VocabularyMcpTools } from './vocabulary.tools.js';

@Module({
  imports: [QuizModule, VocabularyModule, GrammarModule, MarketModule],
  providers: [
    QuizMcpTools,
    VocabularyMcpTools,
    GrammarMcpTools,
    MarketMcpTools,
  ],
})
export class McpToolsModule {}
