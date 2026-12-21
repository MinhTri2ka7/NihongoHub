import { Module, type INestApplication } from '@nestjs/common';
import { McpModule } from '@nestjs/mcp';
import { connectMcpClient } from '@nestjs/mcp/testing';
import type { Client } from '@modelcontextprotocol/client';
import { Test } from '@nestjs/testing';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AdminQuizService } from '../../../../src/module/quiz/admin/admin-quiz.service.js';
import { AdminVocabularyService } from '../../../../src/module/vocabulary/admin/admin-vocabulary.service.js';
import { AdminGrammarService } from '../../../../src/module/grammar/admin/admin-grammar.service.js';
import { AdminMarketService } from '../../../../src/module/market/admin/admin-market.service.js';
import { QuizMcpTools } from '../../../../src/module/mcp/quiz.tools.js';
import { VocabularyMcpTools } from '../../../../src/module/mcp/vocabulary.tools.js';
import { GrammarMcpTools } from '../../../../src/module/mcp/grammar.tools.js';
import { MarketMcpTools } from '../../../../src/module/mcp/market.tools.js';

const resource = 'https://nihongo.example/mcp';
const quiz = {
  list: vi.fn().mockResolvedValue({ items: [] }),
  save: vi.fn().mockResolvedValue({ id: 'saved' }),
};
const market = { overview: vi.fn().mockResolvedValue({ products: 3 }) };

@Module({
  providers: [
    QuizMcpTools,
    VocabularyMcpTools,
    GrammarMcpTools,
    MarketMcpTools,
    { provide: AdminQuizService, useValue: quiz },
    { provide: AdminVocabularyService, useValue: {} },
    { provide: AdminGrammarService, useValue: {} },
    { provide: AdminMarketService, useValue: market },
  ],
})
class TestToolsModule {}

@Module({
  imports: [
    TestToolsModule,
    McpModule.forRoot({
      name: 'test-nihongo',
      version: '1.0.0',
      include: [TestToolsModule],
      auth: {
        resource,
        authorizationServers: ['https://nihongo.example'],
        verifier: {
          verifyAccessToken(token) {
            if (!['reader', 'writer'].includes(token)) return null;
            return {
              token,
              clientId: 'test-client',
              expiresAt: Math.floor(Date.now() / 1000) + 60,
              resource: new URL(resource),
              scopes:
                token === 'reader'
                  ? ['content:read', 'market:read']
                  : ['content:write'],
            };
          },
        },
      },
    }),
  ],
})
class TestAppModule {}

describe('Nihongo MCP HTTP tools', () => {
  let app: INestApplication;
  let reader: Client;
  let writer: Client;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [TestAppModule],
    }).compile();
    app = module.createNestApplication();
    await app.init();
    reader = await connectMcpClient(app, { token: 'reader', era: 'legacy' });
    writer = await connectMcpClient(app, { token: 'writer', era: 'legacy' });
  });

  afterAll(async () => {
    await reader?.close();
    await writer?.close();
    await app?.close();
  });

  it('publishes all existing tool names', async () => {
    const { tools } = await reader.listTools();
    expect(tools).toHaveLength(42);
    expect(tools.map((tool) => tool.name)).toEqual(
      expect.arrayContaining([
        'list_quiz',
        'create_quiz',
        'update_vocabulary_word',
        'get_grammar_section',
        'market_overview',
      ]),
    );
  });

  it('passes validated pagination to the admin service', async () => {
    const result = await reader.callTool({
      name: 'list_quiz',
      arguments: { page: 2, pageSize: 10 },
    });
    expect(result.isError).not.toBe(true);
    expect(quiz.list).toHaveBeenCalledWith(
      expect.objectContaining({ page: 2, pageSize: 10 }),
    );
    const overview = await reader.callTool({
      name: 'market_overview',
      arguments: {},
    });
    expect(overview.isError).not.toBe(true);
    expect(market.overview).toHaveBeenCalledOnce();
  });

  it('rejects writes without scope and invalid input before calling the service', async () => {
    const input = {
      data: {
        title: 'Quiz',
        description: '',
        category: '',
        quizType: 'custom',
        status: 'draft',
        questions: [],
        wordIds: [],
      },
    };
    await expect(
      reader.callTool({ name: 'create_quiz', arguments: input }),
    ).rejects.toThrow(/Insufficient scope/);
    const invalid = await writer.callTool({
      name: 'create_quiz',
      arguments: { data: { title: '' } },
    });
    expect(invalid.isError).toBe(true);
    expect(quiz.save).not.toHaveBeenCalled();
    const accepted = await writer.callTool({
      name: 'create_quiz',
      arguments: input,
    });
    expect(accepted.isError).not.toBe(true);
    expect(quiz.save).toHaveBeenCalledOnce();
  });
});
