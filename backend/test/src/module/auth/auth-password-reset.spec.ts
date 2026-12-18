import { ConflictException, HttpException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { ErrorCode } from '../../../../src/common/errors/error-code.js';
import { AuthService } from '../../../../src/module/auth/auth.service.js';

const resetUser = {
  userId: '11111111-1111-4111-8111-111111111111',
  email: 'learner@example.com',
};

function createService(overrides: Record<string, unknown> = {}) {
  const repository = {
    emailExists: vi.fn().mockResolvedValue(false),
    findPasswordResetUserByEmail: vi.fn().mockResolvedValue(resetUser),
    findPasswordResetUserById: vi.fn().mockResolvedValue({
      email: resetUser.email,
    }),
    updatePasswordAndRevokeSessions: vi.fn().mockResolvedValue(true),
    ...(overrides.repository as object | undefined),
  };
  const password = {
    hashPassword: vi.fn().mockResolvedValue('argon2id-hash'),
    ...(overrides.password as object | undefined),
  };
  const token = {
    verificationToken: 'opaque-reset-token',
    expiresIn: 300,
  };
  const tokens = {
    issueToken: vi.fn().mockReturnValue(token),
    readToken: vi.fn().mockReturnValue({
      exp: Math.ceil(Date.now() / 1000) + 300,
      iat: Math.floor(Date.now() / 1000),
      jti: 'reset-jti',
      secret: 'reset-totp-secret',
      user: resetUser,
    }),
    ...(overrides.tokens as object | undefined),
  };
  const totpGenerate = {
    generateCode: vi.fn().mockResolvedValue('012345'),
    ...(overrides.totpGenerate as object | undefined),
  };
  const totpVerify = {
    verifyCode: vi.fn().mockResolvedValue(true),
    ...(overrides.totpVerify as object | undefined),
  };
  const email = {
    sendCode: vi.fn().mockResolvedValue({ messageId: 'synthetic-message' }),
    ...(overrides.email as object | undefined),
  };
  const redis = {
    exists: vi.fn().mockResolvedValue(false),
    get: vi.fn().mockResolvedValue(null),
    consumeOnce: vi.fn().mockResolvedValue(true),
    incrementWithExpiry: vi.fn().mockResolvedValue(1),
    delete: vi.fn().mockResolvedValue(true),
    ...(overrides.redis as object | undefined),
  };
  const service = new AuthService(
    repository as never,
    password as never,
    tokens as never,
    totpGenerate as never,
    totpVerify as never,
    email as never,
    redis as never,
    {} as never,
  );
  return {
    service,
    repository,
    password,
    tokens,
    totpGenerate,
    totpVerify,
    email,
    redis,
    token,
  };
}

describe('AuthService password reset', () => {
  it('issues the same opaque response shape for an unknown address', async () => {
    const { service, repository, tokens, token } = createService({
      repository: {
        findPasswordResetUserByEmail: vi.fn().mockResolvedValue(null),
      },
    });

    await expect(
      service.requestPasswordReset({ email: 'Learner@example.com' }),
    ).resolves.toEqual(token);
    expect(repository.findPasswordResetUserByEmail).toHaveBeenCalledWith(
      'learner@example.com',
    );
    const issued = tokens.issueToken.mock.calls[0][0];
    expect(issued.purpose).toBe('password-reset');
    expect(issued.user).toMatchObject({ email: 'learner@example.com' });
    expect(issued.user).not.toHaveProperty('credentialVersion');
    expect(issued.user.userId).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
    );
  });

  it('sends reset email after the API can return and enforces cooldown by email', async () => {
    const { service, repository, email, redis } = createService();

    await expect(
      service.sendPasswordResetCode({
        verificationToken: 'opaque-reset-token',
      }),
    ).resolves.toBeUndefined();
    await service.onApplicationShutdown();

    const key = `auth:password-reset:send:${createHash('sha256').update(resetUser.email).digest('hex')}`;
    expect(redis.consumeOnce).toHaveBeenCalledWith(key, expect.any(Number));
    expect(repository.findPasswordResetUserById).toHaveBeenCalledWith(
      resetUser.userId,
    );
    expect(email.sendCode).toHaveBeenCalledWith({
      to: resetUser.email,
      code: '012345',
      expiresInMinutes: expect.any(Number),
    });
  });

  it('does not send a code or reveal an unknown account', async () => {
    const { service, email, tokens } = createService({
      tokens: {
        readToken: vi.fn().mockReturnValue({
          exp: Math.ceil(Date.now() / 1000) + 300,
          jti: 'reset-jti',
          secret: 'reset-totp-secret',
          user: {
            ...resetUser,
            userId: '22222222-2222-4222-8222-222222222222',
          },
        }),
      },
      repository: {
        findPasswordResetUserById: vi.fn().mockResolvedValue(null),
      },
    });

    await expect(
      service.sendPasswordResetCode({
        verificationToken: 'opaque-reset-token',
      }),
    ).resolves.toBeUndefined();
    expect(email.sendCode).not.toHaveBeenCalled();
    expect(tokens.readToken).toHaveBeenCalledWith(
      'opaque-reset-token',
      'password-reset',
    );
  });

  it('blocks resend requests during the cooldown with HTTP 429', async () => {
    const { service } = createService({
      redis: { consumeOnce: vi.fn().mockResolvedValue(false) },
    });

    let failure: unknown;
    try {
      await service.sendPasswordResetCode({
        verificationToken: 'opaque-reset-token',
      });
    } catch (error) {
      failure = error;
    }
    expect(failure).toBeInstanceOf(HttpException);
    expect((failure as HttpException).getStatus()).toBe(429);
  });

  it('does not expose a Resend failure and clears the delivery cooldown for retry', async () => {
    const { service, redis } = createService({
      email: {
        sendCode: vi.fn().mockRejectedValue(new Error('provider error')),
      },
    });

    await expect(
      service.sendPasswordResetCode({
        verificationToken: 'opaque-reset-token',
      }),
    ).resolves.toBeUndefined();
    await service.onApplicationShutdown();

    const cooldownKey = `auth:password-reset:send:${createHash('sha256').update(resetUser.email).digest('hex')}`;
    expect(redis.delete).toHaveBeenCalledWith(cooldownKey);
  });

  it('counts invalid OTP attempts atomically and locks the reset token at five', async () => {
    const { service, redis, repository } = createService({
      totpVerify: { verifyCode: vi.fn().mockResolvedValue(false) },
      redis: { incrementWithExpiry: vi.fn().mockResolvedValue(5) },
    });

    await expect(
      service.confirmPasswordReset({
        verificationToken: 'opaque-reset-token',
        otp: '000000',
        newPassword: 'new-password',
      }),
    ).rejects.toMatchObject({ errorCode: ErrorCode.OTP_ATTEMPTS_EXCEEDED });
    expect(redis.incrementWithExpiry).toHaveBeenCalledWith(
      'auth:password-reset:attempts:reset-jti',
      expect.any(Number),
    );
    expect(repository.updatePasswordAndRevokeSessions).not.toHaveBeenCalled();
  });

  it('hashes the new password, consumes the OTP once and commits password reset', async () => {
    const { service, repository, password, redis } = createService();

    await expect(
      service.confirmPasswordReset({
        verificationToken: 'opaque-reset-token',
        otp: '012345',
        newPassword: 'new-password',
      }),
    ).resolves.toBeUndefined();

    const ttl = redis.consumeOnce.mock.calls[0][1];
    expect(redis.consumeOnce).toHaveBeenNthCalledWith(
      1,
      'auth:password-reset:used:reset-jti',
      ttl,
    );
    expect(redis.consumeOnce).toHaveBeenNthCalledWith(
      2,
      `auth:password-reset:verified-secret:${createHash('sha256').update('reset-totp-secret').digest('hex')}`,
      ttl,
    );
    expect(password.hashPassword).toHaveBeenCalledWith('new-password');
    expect(repository.updatePasswordAndRevokeSessions).toHaveBeenCalledWith({
      userId: resetUser.userId,
      passwordHash: 'argon2id-hash',
    });
  });

  it('refuses to update when the reset user no longer exists', async () => {
    const { service, repository } = createService({
      repository: {
        updatePasswordAndRevokeSessions: vi.fn().mockResolvedValue(false),
      },
    });

    await expect(
      service.confirmPasswordReset({
        verificationToken: 'opaque-reset-token',
        otp: '012345',
        newPassword: 'new-password',
      }),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(repository.updatePasswordAndRevokeSessions).toHaveBeenCalledOnce();
  });
});
