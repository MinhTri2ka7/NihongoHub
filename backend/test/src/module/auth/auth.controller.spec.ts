import { describe, expect, it, vi } from 'vitest';
import { AuthController } from '../../../../src/module/auth/auth.controller.js';

describe('AuthController registration verification', () => {
  it('returns the access token and sets refresh token as an HttpOnly cookie', async () => {
    const expiresAt = new Date(Date.now() + 60_000);
    const auth = {
      verifyRegistration: vi.fn().mockResolvedValue({
        accessToken: 'access-jwt',
        refreshToken: 'opaque-refresh-token',
        expiresAt,
        expiresIn: 900,
      }),
    };
    const controller = new AuthController(auth as never, {} as never);
    const response = {
      cookie: vi.fn(),
      setHeader: vi.fn(),
    };

    const result = await controller.verifyRegistration(
      { verificationToken: 'opaque-verification-token', otp: '012345' },
      response as never,
    );

    expect(result).toEqual({
      accessToken: 'access-jwt',
      tokenType: 'Bearer',
      expiresIn: 900,
    });
    expect(result).not.toHaveProperty('refreshToken');
    expect(response.cookie).toHaveBeenCalledWith(
      'refreshToken',
      'opaque-refresh-token',
      expect.objectContaining({ httpOnly: true, path: '/auth' }),
    );
    expect(response.setHeader).toHaveBeenCalledWith(
      'Cache-Control',
      'no-store',
    );
  });
});
