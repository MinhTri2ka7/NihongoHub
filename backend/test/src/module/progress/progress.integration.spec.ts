import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { JwtVerifyService } from '../../../../src/common/verifications/jwt-verify.service.js';
import { AuthGuard } from '../../../../src/module/auth/auth.guard.js';
import { ProgressController } from '../../../../src/module/progress/progress.controller.js';
import { ProgressService } from '../../../../src/module/progress/progress.service.js';

describe('Progress API HTTP contract', () => {
  let app: INestApplication;
  const progress = { recordSession: vi.fn(), getOverview: vi.fn() };
  const jwt = { verifyToken: vi.fn() };

  beforeEach(async () => {
    vi.resetAllMocks();
    jwt.verifyToken.mockResolvedValue({ sub: 'jwt-user' });
    const module = await Test.createTestingModule({
      controllers: [ProgressController],
      providers: [
        AuthGuard,
        { provide: ProgressService, useValue: progress },
        { provide: JwtVerifyService, useValue: jwt },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterEach(async () => app.close());

  it('requires a bearer token for statistics endpoints', async () => {
    await request(app.getHttpServer()).get('/progress/overview').expect(401);
    await request(app.getHttpServer())
      .post('/progress/sessions')
      .send({})
      .expect(401);
    expect(progress.recordSession).not.toHaveBeenCalled();
    expect(progress.getOverview).not.toHaveBeenCalled();
  });

  it('validates session DTO and rejects client-supplied identity', async () => {
    const base = {
      clientSessionId: '00000000-0000-4000-8000-000000000001',
      activityType: 'custom_quiz',
      durationSeconds: 45,
      answeredCount: 3,
      correctCount: 2,
    };
    for (const body of [
      { ...base, durationSeconds: -1 },
      { ...base, userId: 'attacker' },
      { ...base, activityType: 'unknown' },
    ]) {
      await request(app.getHttpServer())
        .post('/progress/sessions')
        .set('Authorization', 'Bearer valid')
        .send(body)
        .expect(400);
    }
    expect(progress.recordSession).not.toHaveBeenCalled();
  });

  it('records with JWT identity and returns the idempotent response', async () => {
    const body = {
      clientSessionId: '00000000-0000-4000-8000-000000000001',
      activityType: 'grammar_stage',
      durationSeconds: 90,
      answeredCount: 5,
      correctCount: 4,
    };
    const response = {
      clientSessionId: body.clientSessionId,
      recorded: true,
      completedAt: '2026-12-12T12:00:00.000Z',
    };
    progress.recordSession.mockResolvedValue(response);
    await request(app.getHttpServer())
      .post('/progress/sessions')
      .set('Authorization', 'Bearer valid')
      .send(body)
      .expect(200, response);
    expect(progress.recordSession).toHaveBeenCalledWith(
      'jwt-user',
      expect.objectContaining(body),
    );
  });

  it('passes time zone to the authenticated overview and documents the API', async () => {
    const overview = { today: {}, days: [], recentActivities: [] };
    progress.getOverview.mockResolvedValue(overview);
    await request(app.getHttpServer())
      .get('/progress/overview?timeZone=Asia%2FHo_Chi_Minh')
      .set('Authorization', 'Bearer valid')
      .expect(200, overview);
    expect(progress.getOverview).toHaveBeenCalledWith(
      'jwt-user',
      'Asia/Ho_Chi_Minh',
    );

    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().addBearerAuth(undefined, 'access-token').build(),
    );
    expect(document.paths['/progress/sessions']?.post?.security).toContainEqual(
      { 'access-token': [] },
    );
    expect(
      document.paths['/progress/overview']?.get?.parameters,
    ).toContainEqual(
      expect.objectContaining({ name: 'timeZone', in: 'query' }),
    );
  });
});
