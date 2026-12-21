import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { generateKeyPairSync, randomUUID } from 'node:crypto';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { OAuthDelegationService } from '../../../../src/module/oauth/oauth-delegation.service.js';
import {
  adminAudience,
  OAuthSigningService,
} from '../../../../src/module/oauth/oauth-signing.service.js';

const config = vi.hoisted(() => ({
  issuer: 'https://api.example.com',
  resource: 'https://mcp.example.com/mcp',
  clientId: 'codex',
  keyId: 'v1',
  signingPrivateKey: '',
  mcpClientId: 'mcp',
  mcpClientSecret: 'a'.repeat(40),
}));
vi.mock('../../../../src/config/env.config.js', () => ({
  envConfig: { oauth: config },
}));

describe('OAuth delegation', () => {
  const userId = randomUUID();
  const sessionId = randomUUID();
  const repository = { findActiveGrant: vi.fn() };
  let signing: OAuthSigningService;
  let service: OAuthDelegationService;
  let accessToken: string;
  const authorization = `Basic ${Buffer.from(`${config.mcpClientId}:${config.mcpClientSecret}`).toString('base64')}`;
  const request = () => ({
    authorization,
    subjectToken: accessToken,
    subjectTokenType: 'urn:ietf:params:oauth:token-type:access_token',
    audience: adminAudience(),
  });

  beforeAll(() => {
    const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
    config.signingPrivateKey = keys.privateKey
      .export({ type: 'pkcs8', format: 'pem' })
      .toString();
    signing = new OAuthSigningService();
    service = new OAuthDelegationService(signing, repository as never);
    accessToken = signing.signAccessToken({
      userId,
      sessionId,
      clientId: 'codex',
      resource: config.resource,
      scope: 'content:read content:write',
      expiresIn: 900,
    });
  });
  beforeEach(() => {
    vi.resetAllMocks();
    repository.findActiveGrant.mockResolvedValue({
      scope: 'content:read content:write',
      absoluteExpiresAt: new Date(Date.now() + 600000),
    });
  });

  it('exchanges for a backend-only token and enforces each route scope', async () => {
    const result = await service.exchange({
      ...request(),
      scope: 'content:read',
    });
    expect(signing.verifyToken(result.access_token, 'Bearer')).toBeNull();
    await expect(
      service.verifyForAdmin(result.access_token, 'content:read'),
    ).resolves.toEqual({ userId, role: 'admin' });
    await expect(
      service.verifyForAdmin(result.access_token, 'content:write'),
    ).rejects.toBeInstanceOf(ForbiddenException);
    await expect(
      service.verifyForAdmin(accessToken, 'content:read'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('rejects invalid client, audience, signature and scope escalation', async () => {
    await expect(
      service.exchange({ ...request(), authorization: 'Basic invalid' }),
    ).rejects.toMatchObject({ code: 'invalid_client' });
    await expect(
      service.exchange({ ...request(), audience: config.resource }),
    ).rejects.toMatchObject({ code: 'invalid_request' });
    await expect(
      service.exchange({ ...request(), subjectToken: accessToken + 'x' }),
    ).rejects.toMatchObject({ code: 'invalid_grant' });
    await expect(
      service.exchange({ ...request(), scope: 'market:read' }),
    ).rejects.toMatchObject({ code: 'invalid_scope' });
  });

  it('rejects revoked sessions even when the delegated JWT is still valid', async () => {
    const result = await service.exchange(request());
    repository.findActiveGrant.mockResolvedValue(null);
    await expect(
      service.verifyForAdmin(result.access_token, 'content:read'),
    ).rejects.toBeInstanceOf(UnauthorizedException);
    await expect(service.exchange(request())).rejects.toMatchObject({
      code: 'invalid_grant',
    });
  });
});
