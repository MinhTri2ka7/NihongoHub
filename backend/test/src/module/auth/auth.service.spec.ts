import { describe, expect, it, vi } from 'vitest';
import { AuthService } from '../../../../src/module/auth/auth.service.js';
import { createHash } from 'node:crypto';
import { ConflictException, ServiceUnavailableException } from '@nestjs/common';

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

describe('AuthService registration code delivery', () => {
  it('clears the send cooldown when the email provider fails', async () => {
    const token = {
      exp: Math.ceil(Date.now() / 1000) + 300,
      jti: 'verification-id',
      secret: 'otp-secret',
      user: { email: 'learner@example.com' },
    };
    const tokens = { readToken: vi.fn().mockReturnValue(token) };
    const redis = {
      exists: vi.fn().mockResolvedValue(false),
      consumeOnce: vi.fn().mockResolvedValue(true),
      delete: vi.fn().mockResolvedValue(true),
    };
    const totpGenerate = { generateCode: vi.fn().mockResolvedValue('123456') };
    const email = {
      sendVerifyEmailCode: vi
        .fn()
        .mockRejectedValue(new Error('provider error')),
    };
    const service = new AuthService(
      {} as never,
      {} as never,
      tokens as never,
      totpGenerate as never,
      {} as never,
      email as never,
      redis as never,
      {} as never,
    );

    await expect(
      service.sendRegistrationCode({
        verificationToken: 'opaque-verification-token',
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(redis.delete).toHaveBeenCalledWith('auth:otp:send:verification-id');
  });

  it('keeps the provider error when clearing the cooldown also fails', async () => {
    const token = {
      exp: Math.ceil(Date.now() / 1000) + 300,
      jti: 'verification-id',
      secret: 'otp-secret',
      user: { email: 'learner@example.com' },
    };
    const tokens = { readToken: vi.fn().mockReturnValue(token) };
    const redis = {
      exists: vi.fn().mockResolvedValue(false),
      consumeOnce: vi.fn().mockResolvedValue(true),
      delete: vi.fn().mockRejectedValue(new Error('redis error')),
    };
    const totpGenerate = { generateCode: vi.fn().mockResolvedValue('123456') };
    const email = {
      sendVerifyEmailCode: vi
        .fn()
        .mockRejectedValue(new Error('provider error')),
    };
    const service = new AuthService(
      {} as never,
      {} as never,
      tokens as never,
      totpGenerate as never,
      {} as never,
      email as never,
      redis as never,
      {} as never,
    );

    await expect(
      service.sendRegistrationCode({
        verificationToken: 'opaque-verification-token',
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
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
    const [secretKey, secretTtl] = redis.consumeOnce.mock.calls[1];
    const secretFingerprint = createHash('sha256')
      .update('totp-secret', 'utf8')
      .digest('hex');
    expect(consumedKey).toBe('auth:otp:used:verification-id');
    expect(secretKey).toBe(`auth:otp:verified-secret:${secretFingerprint}`);
    expect(secretTtl).toBe(ttlMilliseconds);
    expect(ttlMilliseconds).toBeGreaterThan(0);
    expect(ttlMilliseconds).toBeLessThanOrEqual(301_000);
    expect(secretKey).not.toContain('totp-secret');
    expect(sessions.createSessionForUser).toHaveBeenCalledWith(
      'user-id',
      user.passwordHash,
    );
    expect(result).toEqual(issued);
  });

  it('does not create an account when the OTP secret was already verified', async () => {
    const repository = { createUser: vi.fn() };
    const tokens = {
      readToken: vi.fn().mockReturnValue({
        exp: Math.ceil(Date.now() / 1000) + 300,
        jti: 'new-verification-id',
        secret: 'otp-secret',
        user: { email: 'learner@example.com', passwordHash: 'argon-hash' },
      }),
    };
    const redis = {
      consumeOnce: vi
        .fn()
        .mockResolvedValueOnce(true)
        .mockResolvedValueOnce(false),
    };
    const service = new AuthService(
      repository as never,
      {} as never,
      tokens as never,
      {} as never,
      { verifyCode: vi.fn().mockResolvedValue(true) } as never,
      {} as never,
      redis as never,
      {} as never,
    );

    await expect(
      service.verifyRegistration({
        verificationToken: 'opaque-verification-token',
        otp: '012345',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(redis.consumeOnce).toHaveBeenCalledTimes(2);
    expect(repository.createUser).not.toHaveBeenCalled();
  });

  it('fails closed when Redis fails while recording the verified OTP secret', async () => {
    const repository = { createUser: vi.fn() };
    const tokens = {
      readToken: vi.fn().mockReturnValue({
        exp: Math.ceil(Date.now() / 1000) + 300,
        jti: 'verification-id',
        secret: 'otp-secret',
        user: { email: 'learner@example.com', passwordHash: 'argon-hash' },
      }),
    };
    const redis = {
      consumeOnce: vi
        .fn()
        .mockResolvedValueOnce(true)
        .mockRejectedValueOnce(new Error('redis error')),
    };
    const service = new AuthService(
      repository as never,
      {} as never,
      tokens as never,
      {} as never,
      { verifyCode: vi.fn().mockResolvedValue(true) } as never,
      {} as never,
      redis as never,
      {} as never,
    );

    await expect(
      service.verifyRegistration({
        verificationToken: 'opaque-verification-token',
        otp: '012345',
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(repository.createUser).not.toHaveBeenCalled();
  });
});
