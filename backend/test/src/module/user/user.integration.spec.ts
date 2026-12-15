import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { JwtVerifyService } from '../../../../src/common/verifications/jwt-verify.service.js';
import { AuthGuard } from '../../../../src/module/auth/auth.guard.js';
import { UserController } from '../../../../src/module/user/user.controller.js';
import { UserService } from '../../../../src/module/user/user.service.js';

describe('User profile API HTTP contract', () => {
  let app: INestApplication;
  const users = { getCurrentProfile: vi.fn() };
  const jwt = { verifyToken: vi.fn() };

  beforeEach(async () => {
    vi.resetAllMocks();
    jwt.verifyToken.mockResolvedValue({ sub: 'jwt-user' });
    const module = await Test.createTestingModule({
      controllers: [UserController],
      providers: [
        AuthGuard,
        { provide: UserService, useValue: users },
        { provide: JwtVerifyService, useValue: jwt },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterEach(async () => app.close());

  it('rejects missing or invalid JWT before profile lookup', async () => {
    await request(app.getHttpServer()).get('/users/me').expect(401);
    jwt.verifyToken.mockRejectedValueOnce(
      new UnauthorizedException('Invalid access token'),
    );
    await request(app.getHttpServer())
      .get('/users/me')
      .set('Authorization', 'Bearer invalid')
      .expect(401);
    expect(users.getCurrentProfile).not.toHaveBeenCalled();
  });

  it('returns only the profile for the authenticated subject', async () => {
    const profile = {
      id: 'jwt-user',
      email: 'learner@example.test',
      displayName: null,
    };
    users.getCurrentProfile.mockResolvedValue(profile);
    await request(app.getHttpServer())
      .get('/users/me?userId=attacker')
      .set('Authorization', 'Bearer valid')
      .expect(200, profile);
    expect(users.getCurrentProfile).toHaveBeenCalledWith('jwt-user');
    expect(JSON.stringify(profile)).not.toContain('passwordHash');
  });

  it('preserves not-found semantics and documents bearer auth', async () => {
    users.getCurrentProfile.mockRejectedValueOnce(
      new NotFoundException('User not found'),
    );
    await request(app.getHttpServer())
      .get('/users/me')
      .set('Authorization', 'Bearer valid')
      .expect(404);

    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().addBearerAuth(undefined, 'access-token').build(),
    );
    expect(document.paths['/users/me']?.get).toMatchObject({
      security: [{ 'access-token': [] }],
      responses: expect.objectContaining({ '200': expect.any(Object) }),
    });
  });
});
