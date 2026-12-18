import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { drizzle } from 'drizzle-orm/node-postgres';
import request from 'supertest';
import { beforeEach, afterEach, describe, expect, it, vi } from 'vitest';
import { AuthGuard } from '../../../../src/module/auth/auth.guard.js';
import { VocabularyController } from '../../../../src/module/vocabulary/vocabulary.controller.js';
import { VocabularyService } from '../../../../src/module/vocabulary/vocabulary.service.js';
import { VocabularyRepository } from '../../../../src/module/vocabulary/vocabulary.repository.js';
import { relations } from '../../../../src/infrastructure/database/relations.js';

const stageId = '00000000-0000-4000-8000-000000000001';
const items = Array.from({ length: 42 }, (_, index) => ({
  id: `00000000-0000-4000-8001-${String(index).padStart(12, '0')}`,
  word: `語${index}`,
  reading: `ご${index}`,
  meaning: `Từ ${index}`,
  example: null,
}));

describe('Stage words service', () => {
  it('returns all assigned words in repository order, including more than ten', async () => {
    const repository = {
      findStageByTopicSlug: vi
        .fn()
        .mockResolvedValue([{ id: stageId, title: 'Stage' }]),
      findStageWords: vi.fn().mockResolvedValue(items),
    };
    const service = new VocabularyService(repository as never);
    await expect(service.getStageWords('topic', stageId)).resolves.toEqual({
      stageId,
      title: 'Stage',
      wordCount: 42,
      items,
    });
    expect(repository.findStageByTopicSlug).toHaveBeenCalledWith(
      'topic',
      stageId,
    );
    expect(repository.findStageWords).toHaveBeenCalledWith(stageId);
  });

  it('returns an empty stage without inventing vocabulary', async () => {
    const repository = {
      findStageByTopicSlug: vi
        .fn()
        .mockResolvedValue([{ id: stageId, title: 'Empty' }]),
      findStageWords: vi.fn().mockResolvedValue([]),
    };
    await expect(
      new VocabularyService(repository as never).getStageWords(
        'topic',
        stageId,
      ),
    ).resolves.toEqual({ stageId, title: 'Empty', wordCount: 0, items: [] });
  });

  it('rejects missing stage or mismatched topic before reading words', async () => {
    const repository = {
      findStageByTopicSlug: vi.fn().mockResolvedValue([]),
      findStageWords: vi.fn(),
    };
    await expect(
      new VocabularyService(repository as never).getStageWords(
        'wrong-topic',
        stageId,
      ),
    ).rejects.toMatchObject({
      status: 404,
      response: expect.objectContaining({ errorCode: 'NOT_FOUND' }),
    });
    expect(repository.findStageWords).not.toHaveBeenCalled();
  });

  it('propagates unexpected persistence failures to the global filter', async () => {
    const failure = new Error('test failure');
    const repository = {
      findStageByTopicSlug: vi.fn().mockRejectedValue(failure),
    };
    await expect(
      new VocabularyService(repository as never).getStageWords(
        'topic',
        stageId,
      ),
    ).rejects.toBe(failure);
  });

  it('scopes stage by topic and reads only public links in stable order without a ten-word cap', () => {
    const repository = new VocabularyRepository(
      drizzle.mock({ relations }) as never,
    );
    const stage = repository.findStageByTopicSlug('topic', stageId).toSQL();
    expect(stage.params).toContain('topic');
    expect(stage.params).toContain(stageId);
    expect(stage.sql).toContain('"vocabulary_topics"."slug"');
    const words = repository.findStageWords(stageId).toSQL();
    expect(words.params).toEqual([stageId, 'published', 'published']);
    expect(words.sql).toContain('"vocabulary_lessons"."status"');
    expect(words.sql).toContain('"vocabulary_topics"."status"');
    expect(words.sql).toContain('order by "lesson_words"."word_order"');
    expect(words.sql).not.toContain('user_vocabulary_words');
    expect(words.sql).not.toContain('limit');
    expect(words.sql).not.toContain('select *');
  });
});

describe('Stage words HTTP contract', () => {
  let app: INestApplication;
  const service = { getStageWords: vi.fn() };
  beforeEach(async () => {
    vi.resetAllMocks();
    const module = await Test.createTestingModule({
      controllers: [VocabularyController],
      providers: [{ provide: VocabularyService, useValue: service }],
    })
      .overrideGuard(AuthGuard)
      .useValue({
        canActivate(context: {
          switchToHttp(): { getRequest(): { headers: Record<string, string> } };
        }) {
          if (!context.switchToHttp().getRequest().headers.authorization)
            throw new UnauthorizedException();
          return true;
        },
      })
      .compile();
    app = module.createNestApplication();
    await app.init();
  });
  afterEach(async () => {
    await app.close();
  });

  it('requires authentication', async () => {
    await request(app.getHttpServer())
      .get(`/vocabulary/topics/topic/stages/${stageId}/words`)
      .expect(401);
    expect(service.getStageWords).not.toHaveBeenCalled();
  });
  it('validates UUID before invoking the service', async () => {
    await request(app.getHttpServer())
      .get('/vocabulary/topics/topic/stages/invalid/words')
      .set('Authorization', 'Bearer test')
      .expect(400);
    expect(service.getStageWords).not.toHaveBeenCalled();
  });
  it('returns the stage word contract', async () => {
    const response = { stageId, title: 'Stage', wordCount: 42, items };
    service.getStageWords.mockResolvedValue(response);
    await request(app.getHttpServer())
      .get(`/vocabulary/topics/topic/stages/${stageId}/words`)
      .set('Authorization', 'Bearer test')
      .expect(200)
      .expect(response);
    expect(service.getStageWords).toHaveBeenCalledWith('topic', stageId);
  });
  it('preserves not found HTTP status', async () => {
    service.getStageWords.mockRejectedValue(
      new NotFoundException('Stage not found'),
    );
    await request(app.getHttpServer())
      .get(`/vocabulary/topics/other/stages/${stageId}/words`)
      .set('Authorization', 'Bearer test')
      .expect(404);
  });
  it('documents response count without the old maximum of ten', () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().addBearerAuth(undefined, 'access-token').build(),
    );
    expect(
      document.paths['/vocabulary/topics/{slug}/stages/{stageId}/words']?.get
        ?.responses['200'],
    ).toBeDefined();
    expect(
      document.components?.schemas?.VocabularyPracticeStageDto,
    ).toBeDefined();
    const dto = document.components?.schemas?.VocabularyStageWordsDto;
    expect(dto).toMatchObject({
      properties: { wordCount: { type: 'number', minimum: 0 } },
    });
    expect(JSON.stringify(dto)).not.toContain('maximum');
  });
});
