import { UnauthorizedException } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { JwtVerifyService } from '../../../../src/common/verifications/jwt-verify.service.js';
import { AuthGuard } from '../../../../src/module/auth/auth.guard.js';
import { QuizController } from '../../../../src/module/quiz/quiz.controller.js';
import { QuizService } from '../../../../src/module/quiz/quiz.service.js';

describe('Quiz API HTTP contract', () => {
  let app: INestApplication;
  const quiz = {
    listAccessibleCustomQuizzes: vi.fn(),
    getAccessibleCustomQuizQuestions: vi.fn(),
  };
  const jwt = { verifyToken: vi.fn() };

  beforeEach(async () => {
    vi.resetAllMocks();
    jwt.verifyToken.mockResolvedValue({ sub: 'jwt-user' });
    const module = await Test.createTestingModule({
      controllers: [QuizController],
      providers: [
        AuthGuard,
        { provide: QuizService, useValue: quiz },
        { provide: JwtVerifyService, useValue: jwt },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterEach(async () => app.close());

  it('requires a valid bearer JWT', async () => {
    await request(app.getHttpServer()).get('/quizzes').expect(401);
    jwt.verifyToken.mockRejectedValueOnce(
      new UnauthorizedException('Invalid access token'),
    );
    await request(app.getHttpServer())
      .get('/quizzes')
      .set('Authorization', 'Bearer invalid')
      .expect(401);
    expect(quiz.listAccessibleCustomQuizzes).not.toHaveBeenCalled();
  });

  it('takes owner identity from JWT and forwards cursor/search', async () => {
    const page = { items: [], limit: 30, hasMore: false, nextCursor: null };
    quiz.listAccessibleCustomQuizzes.mockResolvedValue(page);
    await request(app.getHttpServer())
      .get('/quizzes?cursor=opaque&search=hello&userId=attacker')
      .set('Authorization', 'Bearer valid')
      .expect(200, page);
    expect(quiz.listAccessibleCustomQuizzes).toHaveBeenCalledWith(
      'jwt-user',
      'opaque',
      'hello',
    );
  });

  it('returns ordered question payload including the documented answer field', async () => {
    const payload = {
      quizId: '00000000-0000-4000-8000-000000000001',
      items: [
        {
          id: 'q-1',
          prompt: '猫 means?',
          options: [{ id: 'A', text: 'cat' }],
          correctAnswer: 'A',
          explanation: 'ねこ',
        },
      ],
    };
    quiz.getAccessibleCustomQuizQuestions.mockResolvedValue(payload);
    await request(app.getHttpServer())
      .get('/quizzes/00000000-0000-4000-8000-000000000001/questions')
      .set('Authorization', 'Bearer valid')
      .expect(200, payload);
    expect(quiz.getAccessibleCustomQuizQuestions).toHaveBeenCalledWith(
      payload.quizId,
      'jwt-user',
    );
  });

  it('documents auth, parameters and expected statuses in OpenAPI', () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().addBearerAuth(undefined, 'access-token').build(),
    );
    expect(document.paths['/quizzes']?.get).toMatchObject({
      security: [{ 'access-token': [] }],
      parameters: expect.arrayContaining([
        expect.objectContaining({ name: 'cursor', in: 'query' }),
        expect.objectContaining({ name: 'search', in: 'query' }),
      ]),
      responses: expect.objectContaining({ '200': expect.any(Object) }),
    });
    expect(
      document.paths['/quizzes/{quizId}/questions']?.get?.responses,
    ).toEqual(
      expect.objectContaining({
        '200': expect.any(Object),
        '400': expect.any(Object),
        '401': expect.any(Object),
        '404': expect.any(Object),
      }),
    );
  });
});
