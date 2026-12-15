import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import request from 'supertest';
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

describe('Auth API HTTP contract', () => {
  let app: INestApplication;
  const auth = {
    register: vi.fn(),
    sendRegistrationCode: vi.fn(),
    verifyRegistration: vi.fn(),
    requestPasswordReset: vi.fn(),
    sendPasswordResetCode: vi.fn(),
    confirmPasswordReset: vi.fn(),
  };
  const sessions = { login: vi.fn(), refresh: vi.fn(), logout: vi.fn() };
  const origin = envConfig.auth.allowedOrigins[0];
  const refreshToken = 'r'.repeat(64);
  const tokenPair = (accessToken: string) => ({
    accessToken,
    refreshToken,
    expiresAt: new Date(Date.now() + 60_000),
    expiresIn: 900,
  });

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: auth },
        { provide: AuthSessionService, useValue: sessions },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => app.close());

  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('starts registration and sends the code as a separate no-content request', async () => {
    const registration = { verificationToken: 'opaque-token', expiresIn: 300 };
    auth.register.mockResolvedValue(registration);
    auth.sendRegistrationCode.mockResolvedValue(undefined);

    await request(app.getHttpServer())
      .post('/auth/register')
      .send({ email: 'learner@example.test', password: 'synthetic-password' })
      .expect(200, registration);
    await request(app.getHttpServer())
      .post('/auth/register/send-code')
      .send({ verificationToken: 'opaque-token' })
      .expect(204);
    expect(auth.register).toHaveBeenCalledWith({
      email: 'learner@example.test',
      password: 'synthetic-password',
    });
    expect(auth.sendRegistrationCode).toHaveBeenCalledWith({
      verificationToken: 'opaque-token',
    });
  });

  it('starts password reset with a generic no-store verification response', async () => {
    const resetFlow = {
      verificationToken: 'opaque-reset-token',
      expiresIn: 300,
    };
    auth.requestPasswordReset.mockResolvedValue(resetFlow);

    const response = await request(app.getHttpServer())
      .post('/auth/password-reset/request')
      .send({ email: 'learner@example.test' })
      .expect(202, resetFlow);

    expect(response.headers['cache-control']).toBe('no-store');
    expect(auth.requestPasswordReset).toHaveBeenCalledWith({
      email: 'learner@example.test',
    });
  });

  it('supports initial and repeated password reset code sends without a response body', async () => {
    auth.sendPasswordResetCode.mockResolvedValue(undefined);

    const sendResponse = await request(app.getHttpServer())
      .post('/auth/password-reset/send-code')
      .send({ verificationToken: 'opaque-reset-token' })
      .expect(204);
    expect(sendResponse.headers['cache-control']).toBe('no-store');
    await request(app.getHttpServer())
      .post('/auth/password-reset/send-code')
      .send({ verificationToken: 'opaque-reset-token' })
      .expect(204);

    expect(auth.sendPasswordResetCode).toHaveBeenCalledTimes(2);
  });

  it('confirms password reset with a no-content response and no login session', async () => {
    auth.confirmPasswordReset.mockResolvedValue(undefined);

    const response = await request(app.getHttpServer())
      .post('/auth/password-reset/confirm')
      .send({
        verificationToken: 'opaque-reset-token',
        otp: '012345',
        newPassword: 'new-password',
      })
      .expect(204);

    expect(response.headers['cache-control']).toBe('no-store');
    expect(auth.confirmPasswordReset).toHaveBeenCalledWith({
      verificationToken: 'opaque-reset-token',
      otp: '012345',
      newPassword: 'new-password',
    });
  });

  it('verifies registration and returns access JWT while setting refresh HttpOnly cookie', async () => {
    auth.verifyRegistration.mockResolvedValue(tokenPair('access-from-verify'));
    const response = await request(app.getHttpServer())
      .post('/auth/register/verify')
      .send({ verificationToken: 'opaque-token', otp: '012345' })
      .expect(201);
    expect(response.body).toEqual({
      accessToken: 'access-from-verify',
      tokenType: 'Bearer',
      expiresIn: 900,
    });
    expect(response.body).not.toHaveProperty('refreshToken');
    expect(response.headers['cache-control']).toBe('no-store');
    expect(response.headers['set-cookie'][0]).toMatch(
      /refreshToken=.*; Path=\/auth;.*HttpOnly/,
    );
  });

  it('logs in with access token in JSON and refresh token only in cookie', async () => {
    sessions.login.mockResolvedValue(tokenPair('access-from-login'));
    const response = await request(app.getHttpServer())
      .post('/auth/login')
      .send({ email: 'learner@example.test', password: 'synthetic-password' })
      .expect(200);
    expect(response.body).toEqual({
      accessToken: 'access-from-login',
      tokenType: 'Bearer',
      expiresIn: 900,
    });
    expect(response.body).not.toHaveProperty('refreshToken');
    expect(response.headers['set-cookie'][0]).toMatch(/HttpOnly/);
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it('rotates only a refresh cookie from an allowed Origin', async () => {
    sessions.refresh.mockResolvedValue(tokenPair('access-after-refresh'));
    const response = await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Origin', origin)
      .set('Cookie', `refreshToken=${refreshToken}`)
      .expect(200);
    expect(sessions.refresh).toHaveBeenCalledWith(refreshToken);
    expect(response.body).toEqual({
      accessToken: 'access-after-refresh',
      tokenType: 'Bearer',
      expiresIn: 900,
    });
    expect(response.headers['set-cookie'][0]).toMatch(/HttpOnly/);
    expect(response.headers['cache-control']).toBe('no-store');
  });

  it.each([undefined, 'https://untrusted.example.test'])(
    'rejects refresh from an absent or disallowed Origin: %s',
    async (badOrigin) => {
      const call = request(app.getHttpServer())
        .post('/auth/refresh')
        .set('Cookie', `refreshToken=${refreshToken}`);
      if (badOrigin) call.set('Origin', badOrigin);
      await call.expect(403);
      expect(sessions.refresh).not.toHaveBeenCalled();
    },
  );

  it('rejects refresh without its cookie and clears the invalid cookie', async () => {
    const response = await request(app.getHttpServer())
      .post('/auth/refresh')
      .set('Origin', origin)
      .expect(401);
    expect(sessions.refresh).not.toHaveBeenCalled();
    expect(response.headers['set-cookie'][0]).toMatch(
      /refreshToken=; Path=\/auth;.*HttpOnly/,
    );
  });

  it('documents auth endpoints as public rather than requiring a bearer JWT', () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().addBearerAuth(undefined, 'access-token').build(),
    );
    for (const path of [
      '/auth/register',
      '/auth/register/send-code',
      '/auth/register/verify',
      '/auth/login',
      '/auth/refresh',
    ]) {
      expect(document.paths[path]?.post?.security).toBeUndefined();
    }
  });
});
