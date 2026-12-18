import { UnauthorizedException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { AuthSessionService } from '../../../../src/module/auth/auth-session.service.js';

describe('AuthSessionService refresh', () => {
  it('creates a refresh family and returns an access token for a verified user', async () => {
    const repository = {
      createSession: vi.fn().mockResolvedValue({ role: 'admin' }),
    };
    const jwt = { signToken: vi.fn().mockResolvedValue('access') };
    const service = new AuthSessionService(
      repository as never,
      {} as never,
      jwt as never,
    );

    const result = await service.createSessionForUser(
      'verified-user',
      'expected-hash',
    );

    expect(repository.createSession).toHaveBeenCalledOnce();
    expect(repository.createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'verified-user',
        expectedPasswordHash: 'expected-hash',
        tokenHash: expect.stringMatching(/^[a-f0-9]{64}$/),
        expiresAt: expect.any(Date),
        absoluteExpiresAt: expect.any(Date),
      }),
    );
    expect(jwt.signToken).toHaveBeenCalledWith({
      sub: 'verified-user',
      role: 'admin',
    });
    expect(result.accessToken).toBe('access');
    expect(result.refreshToken).toMatch(/^[A-Za-z0-9_-]{64}$/);
  });

  it('ties a new login session to the password hash that was verified', async () => {
    const repository = {
      findLoginUser: vi.fn().mockResolvedValue({
        id: 'verified-user',
        passwordHash: 'argon-hash',
        emailVerifiedAt: new Date(),
      }),
      createSession: vi.fn().mockResolvedValue({ role: 'admin' }),
    };
    const passwords = {
      verifyPassword: vi.fn().mockResolvedValue({ role: 'admin' }),
    };
    const jwt = { signToken: vi.fn().mockResolvedValue('access') };
    const service = new AuthSessionService(
      repository as never,
      passwords as never,
      jwt as never,
    );

    await service.login({
      email: 'learner@example.com',
      password: 'long-password',
    });

    expect(repository.createSession).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: 'verified-user',
        expectedPasswordHash: 'argon-hash',
      }),
    );
  });

  it('does not issue login credentials when password reset wins the row lock', async () => {
    const repository = {
      findLoginUser: vi.fn().mockResolvedValue({
        id: 'verified-user',
        passwordHash: 'argon-hash',
        emailVerifiedAt: new Date(),
      }),
      createSession: vi.fn().mockResolvedValue(false),
    };
    const passwords = {
      verifyPassword: vi.fn().mockResolvedValue({ role: 'admin' }),
    };
    const jwt = { signToken: vi.fn() };
    const service = new AuthSessionService(
      repository as never,
      passwords as never,
      jwt as never,
    );

    await expect(
      service.login({
        email: 'learner@example.com',
        password: 'long-password',
      }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(jwt.signToken).not.toHaveBeenCalled();
  });

  it('issues access only after the repository rotates a valid token', async () => {
    const repository = {
      rotateRefreshToken: vi.fn().mockResolvedValue({
        sessionId: 'session-id',
        role: 'user',
        userId: 'user-id',
        expiresAt: new Date(Date.now() + 60_000),
        absoluteExpiresAt: new Date(Date.now() + 120_000),
      }),
    };
    const jwt = { signToken: vi.fn().mockResolvedValue('access') };
    const service = new AuthSessionService(
      repository as never,
      {} as never,
      jwt as never,
    );

    const result = await service.refresh('a'.repeat(64));

    expect(repository.rotateRefreshToken).toHaveBeenCalledOnce();
    expect(jwt.signToken).toHaveBeenCalledWith({
      sub: 'user-id',
      role: 'user',
    });
    expect(result.accessToken).toBe('access');
    expect(result.refreshToken).not.toBe('a'.repeat(64));
  });

  it('does not issue an access token for an unknown refresh token', async () => {
    const repository = { rotateRefreshToken: vi.fn().mockResolvedValue(null) };
    const jwt = { signToken: vi.fn() };
    const service = new AuthSessionService(
      repository as never,
      {} as never,
      jwt as never,
    );

    await expect(service.refresh('b'.repeat(64))).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(jwt.signToken).not.toHaveBeenCalled();
  });

  it('rejects malformed tokens before querying the database', async () => {
    const repository = { rotateRefreshToken: vi.fn() };
    const jwt = { signToken: vi.fn() };
    const service = new AuthSessionService(
      repository as never,
      {} as never,
      jwt as never,
    );

    await expect(service.refresh('not-a-refresh-token')).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
    expect(repository.rotateRefreshToken).not.toHaveBeenCalled();
    expect(jwt.signToken).not.toHaveBeenCalled();
  });
});
