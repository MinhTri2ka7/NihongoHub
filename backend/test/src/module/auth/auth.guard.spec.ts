import { UnauthorizedException } from '@nestjs/common';
import type { ExecutionContext } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { AuthGuard } from '../../../../src/module/auth/auth.guard.js';

function contextFor(request: Record<string, unknown>): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as never;
}

describe('AuthGuard stateless access JWT', () => {
  it('accepts a verified subject without querying session storage', async () => {
    const request: Record<string, unknown> = {
      headers: { authorization: 'Bearer signed-token' },
    };
    const jwt = {
      verifyToken: vi.fn().mockResolvedValue({ sub: 'user-id' }),
    };
    const guard = new AuthGuard(jwt as never);

    await expect(guard.canActivate(contextFor(request))).resolves.toBe(true);
    expect(jwt.verifyToken).toHaveBeenCalledExactlyOnceWith('signed-token');
    expect(request).toMatchObject({ authUser: { userId: 'user-id' } });
    expect(request['authUser']).not.toHaveProperty('sessionId');
  });

  it('rejects a missing bearer token without verifying it', async () => {
    const jwt = { verifyToken: vi.fn() };
    const guard = new AuthGuard(jwt as never);

    await expect(
      guard.canActivate(contextFor({ headers: {} })),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(jwt.verifyToken).not.toHaveBeenCalled();
  });
});
