import { UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { describe, expect, it, vi } from 'vitest';
import { AuthGuard } from '../../../../src/module/auth/auth.guard.js';
import { OAUTH_SCOPE_METADATA } from '../../../../src/module/auth/oauth-scope.decorator.js';

describe('AuthGuard OAuth delegation', () => {
  function setup(scope?: string) {
    const jwt = {
      verifyToken: vi.fn().mockRejectedValue(new UnauthorizedException()),
    };
    const delegated = {
      verifyForAdmin: vi
        .fn()
        .mockResolvedValue({ userId: 'admin', role: 'admin' }),
    };
    const reflector = new Reflector();
    const handler = () => {};
    if (scope) Reflect.defineMetadata(OAUTH_SCOPE_METADATA, scope, handler);
    const token = `${Buffer.from(JSON.stringify({ alg: 'RS256' })).toString('base64url')}.payload.signature`;
    const request = {
      headers: { authorization: `Bearer ${token}` },
      authUser: undefined,
    };
    const context = {
      getHandler: () => handler,
      switchToHttp: () => ({ getRequest: () => request }),
    };
    return {
      guard: new AuthGuard(jwt as never, delegated as never, reflector),
      context,
      request,
      delegated,
      jwt,
      token,
    };
  }

  it('only delegates on explicitly scoped routes', async () => {
    const denied = setup();
    await expect(
      denied.guard.canActivate(denied.context as never),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    expect(denied.delegated.verifyForAdmin).not.toHaveBeenCalled();
    const allowed = setup('content:write');
    await expect(
      allowed.guard.canActivate(allowed.context as never),
    ).resolves.toBe(true);
    expect(allowed.delegated.verifyForAdmin).toHaveBeenCalledWith(
      allowed.token,
      'content:write',
    );
    expect(allowed.request.authUser).toEqual({
      userId: 'admin',
      role: 'admin',
    });
  });

  it('preserves the existing web JWT path', async () => {
    const fixture = setup('content:write');
    fixture.jwt.verifyToken.mockResolvedValue({
      sub: 'web-user',
      role: 'admin',
    });
    await expect(
      fixture.guard.canActivate(fixture.context as never),
    ).resolves.toBe(true);
    expect(fixture.delegated.verifyForAdmin).not.toHaveBeenCalled();
    expect(fixture.request.authUser).toEqual({
      userId: 'web-user',
      role: 'admin',
    });
  });
});
