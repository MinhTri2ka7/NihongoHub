import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthSessionService } from '../../../../src/module/auth/auth-session.service.js';
import { AuthGuard } from '../../../../src/module/auth/auth.guard.js';
import { VocabularyController } from '../../../../src/module/vocabulary/vocabulary.controller.js';
import { VocabularyService } from '../../../../src/module/vocabulary/vocabulary.service.js';
import { JwtVerifyService } from '../../../../src/common/verifications/jwt-verify.service.js';

describe('VocabularyController HTTP integration', () => {
  let app: INestApplication;
  const vocabulary = {
    listTopics: vi.fn(),
    getTopicBySlug: vi.fn(),
    enrollInTopic: vi.fn(),
  };

  beforeEach(async () => {
    vocabulary.listTopics.mockReset();
    vocabulary.getTopicBySlug.mockReset();
    vocabulary.enrollInTopic.mockReset();
    const moduleRef = await Test.createTestingModule({
      controllers: [VocabularyController],
      providers: [
        AuthGuard,
        { provide: VocabularyService, useValue: vocabulary },
        {
          provide: JwtVerifyService,
          useValue: {
            verifyToken: vi.fn().mockResolvedValue({
              sub: 'learner-id',
              sid: 'session-id',
            }),
          },
        },
        {
          provide: AuthSessionService,
          useValue: { isSessionActive: vi.fn().mockResolvedValue(true) },
        },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
  });

  it('serves the topic list for the authenticated learner', async () => {
    const page = { items: [], limit: 20, hasMore: false, nextCursor: null };
    vocabulary.listTopics.mockResolvedValue(page);

    await request(app.getHttpServer())
      .get('/vocabulary/topics')
      .set('Authorization', 'Bearer test-access-token')
      .expect(200)
      .expect(page);

    expect(vocabulary.listTopics).toHaveBeenCalledWith('learner-id', undefined);
  });

  it('passes a topic cursor to the authenticated service', async () => {
    vocabulary.listTopics.mockResolvedValue({
      items: [],
      limit: 20,
      hasMore: false,
      nextCursor: null,
    });

    await request(app.getHttpServer())
      .get('/vocabulary/topics?cursor=topic-cursor')
      .set('Authorization', 'Bearer test-access-token')
      .expect(200);

    expect(vocabulary.listTopics).toHaveBeenCalledWith(
      'learner-id',
      'topic-cursor',
    );
  });

  it('serves a topic and its practice stages by slug', async () => {
    vocabulary.getTopicBySlug.mockResolvedValue({
      id: 'topic-id',
      slug: 'greetings',
      stages: { items: [], limit: 20, hasMore: false, nextCursor: null },
    });

    await request(app.getHttpServer())
      .get('/vocabulary/topics/greetings')
      .set('Authorization', 'Bearer test-access-token')
      .expect(200)
      .expect((response) => {
        expect(response.body).toMatchObject({
          slug: 'greetings',
          stages: { items: [], limit: 20, hasMore: false, nextCursor: null },
        });
      });

    expect(vocabulary.getTopicBySlug).toHaveBeenCalledWith(
      'greetings',
      'learner-id',
      undefined,
    );
  });

  it('passes a stage cursor to the authenticated service', async () => {
    vocabulary.getTopicBySlug.mockResolvedValue({
      id: 'topic-id',
      slug: 'greetings',
      stages: { items: [], limit: 20, hasMore: false, nextCursor: null },
    });

    await request(app.getHttpServer())
      .get('/vocabulary/topics/greetings?cursor=stage-cursor')
      .set('Authorization', 'Bearer test-access-token')
      .expect(200);

    expect(vocabulary.getTopicBySlug).toHaveBeenCalledWith(
      'greetings',
      'learner-id',
      'stage-cursor',
    );
  });

  it('enrolls the authenticated learner in a topic', async () => {
    vocabulary.enrollInTopic.mockResolvedValue({
      slug: 'greetings',
      isEnrolled: true,
      currentStage: {
        id: 'stage-id',
        title: 'Chào hỏi đầu tiên',
        stageNumber: 1,
      },
    });

    await request(app.getHttpServer())
      .post('/vocabulary/topics/greetings/enrollment')
      .set('Authorization', 'Bearer test-access-token')
      .expect(200)
      .expect((response) => {
        expect(response.body).toMatchObject({
          slug: 'greetings',
          isEnrolled: true,
          currentStage: { stageNumber: 1 },
        });
      });

    expect(vocabulary.enrollInTopic).toHaveBeenCalledWith(
      'greetings',
      'learner-id',
    );
  });

  it('rejects requests without a bearer token', async () => {
    await request(app.getHttpServer()).get('/vocabulary/topics').expect(401);
    expect(vocabulary.listTopics).not.toHaveBeenCalled();
  });

  it('returns 404 when the topic slug is unknown', async () => {
    vocabulary.getTopicBySlug.mockRejectedValue(
      new NotFoundException('Vocabulary topic not found'),
    );

    await request(app.getHttpServer())
      .get('/vocabulary/topics/unknown')
      .set('Authorization', 'Bearer test-access-token')
      .expect(404);
  });

  it('documents both routes with bearer authentication and response schemas', () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .addBearerAuth({ type: 'http', scheme: 'bearer' }, 'access-token')
        .build(),
    );

    expect(document.paths['/vocabulary/topics']?.get).toMatchObject({
      security: [{ 'access-token': [] }],
      responses: expect.objectContaining({
        '200': expect.objectContaining({
          content: expect.objectContaining({
            'application/json': expect.objectContaining({
              schema: expect.any(Object),
            }),
          }),
        }),
      }),
    });
    expect(document.paths['/vocabulary/topics/{slug}']?.get).toMatchObject({
      security: [{ 'access-token': [] }],
      parameters: expect.arrayContaining([
        expect.objectContaining({ name: 'slug', in: 'path' }),
        expect.objectContaining({ name: 'cursor', in: 'query' }),
      ]),
      responses: expect.objectContaining({
        '200': expect.any(Object),
        '404': expect.any(Object),
      }),
    });
    expect(
      document.paths['/vocabulary/topics/{slug}/enrollment']?.post,
    ).toMatchObject({
      security: [{ 'access-token': [] }],
      responses: expect.objectContaining({ '200': expect.any(Object) }),
    });
  });
});
