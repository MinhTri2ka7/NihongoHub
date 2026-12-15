import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { JwtVerifyService } from '../../../../src/common/verifications/jwt-verify.service.js';
import { AuthGuard } from '../../../../src/module/auth/auth.guard.js';
import { GrammarController } from '../../../../src/module/grammar/grammar.controller.js';
import { GrammarService } from '../../../../src/module/grammar/grammar.service.js';

describe('Grammar API HTTP contract', () => {
  let app: INestApplication;
  const grammar = {
    listTopics: vi.fn(),
    getTopic: vi.fn(),
    getPointLesson: vi.fn(),
    getStageQuestions: vi.fn(),
  };
  const jwt = { verifyToken: vi.fn() };

  beforeEach(async () => {
    vi.resetAllMocks();
    jwt.verifyToken.mockResolvedValue({ sub: 'jwt-user' });
    const module = await Test.createTestingModule({
      controllers: [GrammarController],
      providers: [
        AuthGuard,
        { provide: GrammarService, useValue: grammar },
        { provide: JwtVerifyService, useValue: jwt },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterEach(async () => app.close());

  it('requires a bearer JWT and does not call the feature service without one', async () => {
    await request(app.getHttpServer()).get('/grammar/topics').expect(401);
    expect(grammar.listTopics).not.toHaveBeenCalled();
    expect(jwt.verifyToken).not.toHaveBeenCalled();
  });

  it('accepts verified JWT claims without querying a database session', async () => {
    grammar.listTopics.mockResolvedValue({
      items: [],
      categories: [],
      limit: 30,
      hasMore: false,
      nextCursor: null,
    });
    await request(app.getHttpServer())
      .get('/grammar/topics')
      .set('Authorization', 'Bearer valid')
      .expect(200);
    expect(jwt.verifyToken).toHaveBeenCalledOnce();
    expect(grammar.listTopics).toHaveBeenCalledWith(
      undefined,
      undefined,
      undefined,
      undefined,
    );
  });

  it('forwards all server-side topic filters and the opaque cursor', async () => {
    const page = {
      items: [],
      categories: ['Basics'],
      limit: 30,
      hasMore: false,
      nextCursor: null,
    };
    grammar.listTopics.mockResolvedValue(page);
    await request(app.getHttpServer())
      .get('/grammar/topics?category=Basics&level=N5&search=は&cursor=next')
      .set('Authorization', 'Bearer valid')
      .expect(200, page);
    expect(grammar.listTopics).toHaveBeenCalledWith(
      'next',
      'Basics',
      'は',
      'N5',
    );
  });

  it('rejects malformed stage and point UUIDs before service calls', async () => {
    await request(app.getHttpServer())
      .get('/grammar/topics/basics/stages/nope/questions')
      .set('Authorization', 'Bearer valid')
      .expect(400);
    await request(app.getHttpServer())
      .get(
        '/grammar/topics/basics/stages/00000000-0000-4000-8000-000000000001/points/nope',
      )
      .set('Authorization', 'Bearer valid')
      .expect(400);
    expect(grammar.getStageQuestions).not.toHaveBeenCalled();
    expect(grammar.getPointLesson).not.toHaveBeenCalled();
  });

  it('returns grammar exercises with subtype answer data', async () => {
    const payload = {
      topicSlug: 'basics',
      stageId: '00000000-0000-4000-8000-000000000001',
      stageNumber: 1,
      title: 'Particles',
      questionCount: 1,
      items: [
        { id: 'q1', typeKey: 'DIALOGUE_GAP', options: [], acceptedAnswers: [] },
      ],
    };
    grammar.getStageQuestions.mockResolvedValue(payload);
    await request(app.getHttpServer())
      .get(`/grammar/topics/basics/stages/${payload.stageId}/questions`)
      .set('Authorization', 'Bearer valid')
      .expect(200, payload);
    expect(grammar.getStageQuestions).toHaveBeenCalledWith(
      'basics',
      payload.stageId,
    );
  });

  it('documents auth, filters, UUID parameters and success responses', () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().addBearerAuth(undefined, 'access-token').build(),
    );
    expect(document.paths['/grammar/topics']?.get).toMatchObject({
      security: [{ 'access-token': [] }],
      parameters: expect.arrayContaining([
        expect.objectContaining({ name: 'category', in: 'query' }),
        expect.objectContaining({ name: 'level', in: 'query' }),
        expect.objectContaining({ name: 'search', in: 'query' }),
        expect.objectContaining({ name: 'cursor', in: 'query' }),
      ]),
    });
    expect(
      document.paths['/grammar/topics/{slug}/stages/{stageId}/questions']?.get,
    ).toMatchObject({ security: [{ 'access-token': [] }] });
  });
});
