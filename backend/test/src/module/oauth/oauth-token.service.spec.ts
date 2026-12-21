import { createHash } from 'node:crypto';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OAuthTokenService } from '../../../../src/module/oauth/oauth-token.service.js';

vi.mock('../../../../src/config/env.config.js', () => ({
  envConfig: {
    oauth: { clientId: 'codex', resource: 'https://mcp.example.com/mcp' },
  },
}));

describe('OAuthTokenService', () => {
  const grant = {
    userId: 'admin',
    clientId: 'codex',
    resource: 'https://mcp.example.com/mcp',
    redirectUri: 'http://127.0.0.1:5555/callback',
    challenge: 'challenge',
    scopes: ['content:read'],
  };
  const codes = { consumeCode: vi.fn() };
  const repository = {
    createSession: vi.fn(),
    rotateToken: vi.fn(),
    revokeToken: vi.fn(),
  };
  const signing = { signAccessToken: vi.fn() };
  const service = new OAuthTokenService(
    codes as never,
    repository as never,
    signing as never,
  );
  const hash = (value: string) =>
    createHash('sha256').update(value).digest('hex');

  beforeEach(() => {
    vi.resetAllMocks();
    codes.consumeCode.mockResolvedValue(grant);
    repository.createSession.mockResolvedValue('session');
    signing.signAccessToken.mockReturnValue('signed-access');
  });

  it('issues a 15-minute access token and stores only a hash with a 15-day deadline', async () => {
    const before = Date.now();
    const result = await service.exchangeCode({
      code: 'code',
      verifier: 'verifier',
      clientId: grant.clientId,
      redirectUri: grant.redirectUri,
      resource: grant.resource,
    });
    expect(result).toMatchObject({
      access_token: 'signed-access',
      expires_in: 900,
      token_type: 'Bearer',
      scope: 'content:read',
    });
    const saved = repository.createSession.mock.calls[0][0];
    expect(saved.tokenHash).toBe(hash(result.refresh_token));
    expect(saved.absoluteExpiresAt.getTime() - before).toBeGreaterThanOrEqual(
      15 * 86400000,
    );
    expect(saved.absoluteExpiresAt.getTime() - before).toBeLessThan(
      15 * 86400000 + 1000,
    );
  });

  it('rejects non-admin sessions', async () => {
    repository.createSession.mockResolvedValue(null);
    await expect(
      service.exchangeCode({
        code: 'code',
        verifier: 'verifier',
        clientId: grant.clientId,
        redirectUri: grant.redirectUri,
        resource: grant.resource,
      }),
    ).rejects.toMatchObject({ code: 'invalid_grant' });
    expect(signing.signAccessToken).not.toHaveBeenCalled();
  });

  it('rotates refresh tokens without extending the absolute deadline', async () => {
    const old = 'a'.repeat(64);
    repository.rotateToken.mockResolvedValue({
      id: 'session',
      userId: 'admin',
      clientId: 'codex',
      resource: grant.resource,
      scope: 'content:read',
      absoluteExpiresAt: new Date(Date.now() + 60000),
    });
    const result = await service.refresh({
      refreshToken: old,
      clientId: 'codex',
      resource: grant.resource,
    });
    const input = repository.rotateToken.mock.calls[0][0];
    expect(input.oldHash).toBe(hash(old));
    expect(input.newHash).toBe(hash(result.refresh_token));
    expect(result.refresh_token).not.toBe(old);
    expect(result.expires_in).toBeLessThanOrEqual(60);
  });

  it('rejects reused, expired and over-scoped refresh tokens', async () => {
    const input = {
      refreshToken: 'a'.repeat(64),
      clientId: 'codex',
      resource: grant.resource,
    };
    repository.rotateToken
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ invalidScope: true });
    await expect(service.refresh(input)).rejects.toMatchObject({
      code: 'invalid_grant',
    });
    await expect(
      service.refresh({ ...input, scope: 'admin' }),
    ).rejects.toMatchObject({ code: 'invalid_scope' });
  });

  it('revokes by hash and ignores unknown token formats', async () => {
    const token = 'a'.repeat(64);
    await service.revoke(token, 'codex');
    expect(repository.revokeToken).toHaveBeenCalledWith(
      hash(token),
      'codex',
      expect.any(Date),
    );
    await service.revoke('unknown', 'codex');
    expect(repository.revokeToken).toHaveBeenCalledTimes(1);
    await expect(service.revoke(token, 'other')).rejects.toMatchObject({
      code: 'invalid_client',
    });
  });
});
