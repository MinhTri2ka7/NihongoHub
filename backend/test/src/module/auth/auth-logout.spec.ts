import { ForbiddenException } from '@nestjs/common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { createHash } from 'node:crypto';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { envConfig } from '../../../../src/config/env.config.js';
import { AuthController } from '../../../../src/module/auth/auth.controller.js';
import { AuthService } from '../../../../src/module/auth/auth.service.js';
import { AuthSessionService } from '../../../../src/module/auth/auth-session.service.js';

describe('logout HTTP contract', () => {
  let app: INestApplication;
  const sessions = { logout: vi.fn() };
  const origin = envConfig.auth.allowedOrigins[0];

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: {} },
        { provide: AuthSessionService, useValue: sessions },
      ],
    }).compile();
    app = module.createNestApplication({ logger: false });
    await app.init();
  });
  afterAll(async () => {
    await app.close();
  });
  beforeEach(() => {
    sessions.logout.mockReset().mockResolvedValue(undefined);
  });

  it('returns 204 without JWT or body and clears the HttpOnly cookie on its original path', async () => {
    const token = 'a'.repeat(64);
    const result = await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Origin', origin)
      .set('Cookie', `refreshToken=${token}`)
      .expect(204);
    expect(result.text).toBe('');
    expect(result.headers['cache-control']).toBe('no-store');
    expect(result.headers['set-cookie'][0]).toMatch(
      /refreshToken=; Path=\/auth;.*HttpOnly; SameSite=Lax/,
    );
    expect(sessions.logout).toHaveBeenCalledWith(token);
  });

  it('is idempotent with no cookie and ignores body and Authorization tokens', async () => {
    await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Origin', origin)
      .set('Authorization', `Bearer ${'a'.repeat(64)}`)
      .send({ refreshToken: 'a'.repeat(64) })
      .expect(204);
    expect(sessions.logout).toHaveBeenCalledWith(undefined);
  });

  it.each([undefined, 'https://untrusted.example.invalid'])(
    'rejects disallowed origin %s without clearing cookie',
    async (badOrigin) => {
      const call = request(app.getHttpServer()).post('/auth/logout');
      if (badOrigin) call.set('Origin', badOrigin);
      const result = await call.expect(403);
      expect(sessions.logout).not.toHaveBeenCalled();
      expect(result.headers['set-cookie']).toBeUndefined();
    },
  );

  it('does not accept duplicate refresh cookies', async () => {
    await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Origin', origin)
      .set(
        'Cookie',
        `refreshToken=${'a'.repeat(64)}; refreshToken=${'b'.repeat(64)}`,
      )
      .expect(204);
    expect(sessions.logout).toHaveBeenCalledWith(undefined);
  });

  it('clears cookie but does not falsely acknowledge revocation on infrastructure failure', async () => {
    sessions.logout.mockRejectedValueOnce(new Error('TEST_DATABASE_FAILURE'));
    const result = await request(app.getHttpServer())
      .post('/auth/logout')
      .set('Origin', origin)
      .expect(500);
    expect(result.headers['set-cookie']).toBeDefined();
    expect(result.body).not.toHaveProperty('refreshToken');
  });

  it('uses the stable forbidden error code', async () => {
    const controller = new AuthController({} as never, sessions as never);
    await expect(
      controller.logout(
        { headers: {} } as never,
        { setHeader: vi.fn() } as never,
      ),
    ).rejects.toMatchObject({
      name: ForbiddenException.name,
      options: { errorCode: 'FORBIDDEN' },
    });
  });
});

describe('logout session service', () => {
  it.each([undefined, '', 'bad-token', 'a'.repeat(65)])(
    'does not query persistence for malformed token %s',
    async (token) => {
      const repository = { revokeSessionByRefreshToken: vi.fn() };
      const service = new AuthSessionService(
        repository as never,
        {} as never,
        {} as never,
      );
      await service.logout(token);
      expect(repository.revokeSessionByRefreshToken).not.toHaveBeenCalled();
    },
  );

  it('only passes the hash to persistence and propagates database failure', async () => {
    const failure = new Error('TEST_DATABASE_FAILURE');
    const repository = {
      revokeSessionByRefreshToken: vi.fn().mockRejectedValue(failure),
    };
    const service = new AuthSessionService(
      repository as never,
      {} as never,
      {} as never,
    );
    const token = 'a'.repeat(64);
    await expect(service.logout(token)).rejects.toBe(failure);
    expect(repository.revokeSessionByRefreshToken).toHaveBeenCalledWith(
      createHash('sha256').update(token).digest('hex'),
    );
  });
});
