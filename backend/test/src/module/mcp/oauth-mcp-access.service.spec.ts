import { describe, expect, it, vi } from 'vitest';
import { OAuthMcpAccessService } from '../../../../src/module/oauth/oauth-mcp-access.service.js';
import { OAuthSigningService } from '../../../../src/module/oauth/oauth-signing.service.js';
import type { OAuthRepository } from '../../../../src/module/oauth/oauth.repository.js';

vi.mock('../../../../src/config/env.config.js', async () => {
  const { generateKeyPairSync } = await import('node:crypto');
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  return {
    envConfig: {
      oauth: {
        issuer: 'https://nihongo.example',
        resource: 'https://nihongo.example/mcp',
        clientId: 'test-codex',
        keyId: 'test',
        signingPrivateKey: privateKey
          .export({ type: 'pkcs8', format: 'pem' })
          .toString(),
      },
    },
  };
});

describe('OAuthMcpAccessService', () => {
  const signing = new OAuthSigningService();
  const findActiveGrant = vi.fn();
  const service = new OAuthMcpAccessService(signing, {
    findActiveGrant,
  } as unknown as OAuthRepository);
  const grant = {
    userId: '11111111-1111-4111-8111-111111111111',
    sessionId: '22222222-2222-4222-8222-222222222222',
    clientId: 'test-codex',
    resource: 'https://nihongo.example/mcp',
    scope: 'content:read',
    expiresIn: 60,
  };

  it('accepts a token only for an active admin grant', async () => {
    findActiveGrant.mockResolvedValueOnce({ scope: 'content:read' });
    const auth = await service.verifyAccessToken(
      signing.signAccessToken(grant),
    );
    expect(auth?.scopes).toEqual(['content:read']);
    expect(auth?.extra).toEqual({
      userId: grant.userId,
      sessionId: grant.sessionId,
    });
    expect(findActiveGrant).toHaveBeenCalledWith(
      expect.objectContaining({
        userId: grant.userId,
        sessionId: grant.sessionId,
        resource: grant.resource,
      }),
    );
  });

  it('rejects revoked grants and scopes outside the consented grant', async () => {
    findActiveGrant
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce({ scope: 'market:read' });
    const token = signing.signAccessToken(grant);
    expect(await service.verifyAccessToken(token)).toBeNull();
    expect(await service.verifyAccessToken(token)).toBeNull();
  });

  it('rejects wrong audience, expired and malformed tokens before querying', async () => {
    const calls = findActiveGrant.mock.calls.length;
    expect(
      await service.verifyAccessToken(
        signing.signAccessToken({
          ...grant,
          resource: 'https://other.example/mcp',
        }),
      ),
    ).toBeNull();
    expect(
      await service.verifyAccessToken(
        signing.signAccessToken({ ...grant, expiresIn: -1 }),
      ),
    ).toBeNull();
    expect(await service.verifyAccessToken('invalid')).toBeNull();
    expect(findActiveGrant).toHaveBeenCalledTimes(calls);
  });
});
