import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../../src/module/auth/auth.service.js';

describe('AuthService registration', () => {
  it('returns the verification flow without waiting for email delivery', async () => {
    const issuedToken = {
      verificationToken: 'opaque-verification-token',
      expiresIn: 300,
    };
    const repository = { emailExists: vi.fn().mockResolvedValue(false) };
    const password = { hashPassword: vi.fn().mockResolvedValue('argon-hash') };
    const tokens = { issueToken: vi.fn().mockReturnValue(issuedToken) };
    const totpGenerate = { generateCode: vi.fn() };
    const email = { sendVerifyEmailCode: vi.fn() };
    const service = new AuthService(
      repository as never,
      password as never,
      tokens as never,
      totpGenerate as never,
      {} as never,
      email as never,
      {} as never,
      {} as never,
    );

    await expect(
      service.register({
        email: 'learner@example.com',
        password: 'example-password',
      }),
    ).resolves.toEqual(issuedToken);
    expect(totpGenerate.generateCode).not.toHaveBeenCalled();
    expect(email.sendVerifyEmailCode).not.toHaveBeenCalled();
  });

});

describe('AuthService verify registration', () => {
  it('creates the verified user and issues the access/refresh pair', async () => {
    const user = {
      email: 'learner@example.com',
      passwordHash: 'argon-hash',
    };
    const repository = {
      createUser: vi.fn().mockResolvedValue('user-id'),
    };
    const tokens = {
      readToken: vi.fn().mockReturnValue({
        exp: Math.ceil(Date.now() / 1000) + 300,
        jti: 'verification-id',
        secret: 'totp-secret',
        user,
      }),
    };
    const totpVerify = { verifyCode: vi.fn().mockResolvedValue(true) };
    const redis = { consumeOnce: vi.fn().mockResolvedValue(true) };
    const issued = {
      accessToken: 'access-jwt',
      refreshToken: 'opaque-refresh-token',
      expiresAt: new Date(Date.now() + 60_000),
      expiresIn: 900,
    };
    const sessions = {
      createSessionForUser: vi.fn().mockResolvedValue(issued),
    };
    const service = new AuthService(
      repository as never,
      {} as never,
      tokens as never,
      {} as never,
      totpVerify as never,
      {} as never,
      redis as never,
      sessions as never,
    );

    const result = await service.verifyRegistration({
      verificationToken: 'opaque-verification-token',
      otp: '012345',
    });

    expect(repository.createUser).toHaveBeenCalledWith(
      user.email,
      user.passwordHash,
    );
    const [consumedKey, ttlMilliseconds] = redis.consumeOnce.mock.calls[0];
    expect(consumedKey).toBe('auth:otp:used:verification-id');
    expect(ttlMilliseconds).toBeGreaterThan(0);
    expect(ttlMilliseconds).toBeLessThanOrEqual(301_000);
    expect(sessions.createSessionForUser).toHaveBeenCalledWith('user-id');
    expect(result).toEqual(issued);
  });
});
