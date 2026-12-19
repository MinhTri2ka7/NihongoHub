import { createHash, randomBytes } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { OAuthService } from '../../../../src/module/oauth/oauth.service.js';

vi.mock('../../../../src/config/env.config.js', () => ({
  envConfig: {
    oauth: {
      issuer: 'https://api.example.com',
      resource: 'https://mcp.example.com/mcp',
      clientId: 'codex',
      redirectUris: ['http://127.0.0.1:5555/callback'],
    },
  },
}));

function setup() {
  const values = new Map<string, string>();
  const redis = {
    set: vi.fn(async (key: string, value: string) => {
      values.set(key, value);
    }),
    take: vi.fn(async (key: string) => {
      const value = values.get(key) ?? null;
      values.delete(key);
      return value;
    }),
  };
  const service = new OAuthService(redis as never);
  const verifier = randomBytes(32).toString('base64url');
  const grant = {
    userId: 'admin-id',
    clientId: 'codex',
    redirectUri: 'http://127.0.0.1:5555/callback',
    resource: 'https://mcp.example.com/mcp',
    scopes: ['content:read'],
    challenge: createHash('sha256').update(verifier).digest('base64url'),
  };
  return { service, redis, values, verifier, grant };
}

describe('OAuth authorization codes', () => {
  it('stores only the code hash with a 60-second TTL and consumes it once', async () => {
    const { service, redis, values, verifier, grant } = setup();
    const code = await service.issueCode(grant);
    expect(redis.set).toHaveBeenCalledWith(
      expect.stringMatching(/^oauth:code:/),
      JSON.stringify(grant),
      60,
    );
    expect([...values.keys()][0]).not.toContain(code);
    const input = {
      code,
      verifier,
      clientId: grant.clientId,
      redirectUri: grant.redirectUri,
      resource: grant.resource,
    };
    await expect(service.consumeCode(input)).resolves.toEqual(grant);
    await expect(service.consumeCode(input)).rejects.toThrow();
  });

  it('rejects incorrect PKCE and prevents replay', async () => {
    const { service, verifier, grant } = setup();
    const code = await service.issueCode(grant);
    const input = {
      code,
      verifier: randomBytes(32).toString('base64url'),
      clientId: grant.clientId,
      redirectUri: grant.redirectUri,
      resource: grant.resource,
    };
    await expect(service.consumeCode(input)).rejects.toThrow();
    await expect(service.consumeCode({ ...input, verifier })).rejects.toThrow();
  });

  it('rejects unregistered clients, redirects, scopes and resources', async () => {
    const { service, grant } = setup();
    for (const change of [
      { clientId: 'other' },
      { redirectUri: 'https://evil.example/callback' },
      { scopes: ['admin'] },
      { resource: 'https://evil.example/mcp' },
      { challenge: 'invalid' },
    ])
      await expect(
        service.issueCode({ ...grant, ...change }),
      ).rejects.toThrow();
  });

  it('rejects expired or missing codes', async () => {
    const { service, values, verifier, grant } = setup();
    const code = await service.issueCode(grant);
    values.clear();
    await expect(
      service.consumeCode({
        code,
        verifier,
        clientId: grant.clientId,
        redirectUri: grant.redirectUri,
        resource: grant.resource,
      }),
    ).rejects.toThrow();
  });

  it('advertises S256 and public client authentication', () => {
    const { service } = setup();
    expect(service.metadata()).toMatchObject({
      issuer: 'https://api.example.com',
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
    });
  });
});
