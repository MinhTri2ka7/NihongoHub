import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

describe('OAuth consent configuration', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('OAUTH_ISSUER', 'https://api.example.com');
    vi.stubEnv('OAUTH_RESOURCE', 'https://mcp.example.com/mcp');
    vi.stubEnv('OAUTH_CLIENT_ID', 'codex');
    vi.stubEnv('OAUTH_REDIRECT_URIS', 'http://127.0.0.1:1234/callback');
    vi.stubEnv('OAUTH_SIGNING_PRIVATE_KEY', 'synthetic-test-key');
    vi.stubEnv('OAUTH_KEY_ID', 'v1');
    vi.stubEnv('OAUTH_MCP_CLIENT_ID', '');
    vi.stubEnv('OAUTH_MCP_CLIENT_SECRET', '');
    vi.stubEnv('OAUTH_CONSENT_URL', '');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });
  it('accepts a local consent page', async () => {
    vi.stubEnv('OAUTH_CONSENT_URL', 'http://localhost:3001/oauth/consent');
    const { envConfig } = await import('../../../src/config/env.config.js');
    expect(envConfig.oauth.consentUrl).toBe(
      'http://localhost:3001/oauth/consent',
    );
  });
  it.each([
    'http://evil.example/consent',
    'https://user:password@example.com/consent',
    'https://example.com/consent?next=other',
    'https://example.com/consent#fragment',
    'not-a-url',
  ])('rejects an unsafe consent URL', async (url) => {
    vi.stubEnv('OAUTH_CONSENT_URL', url);
    await expect(import('../../../src/config/env.config.js')).rejects.toThrow(
      'OAuth consent URL must use HTTPS or HTTP loopback without query or fragment',
    );
  });
  it('rejects an issuer path unsuitable for discovery', async () => {
    vi.stubEnv('OAUTH_CONSENT_URL', 'https://app.example.com/consent');
    vi.stubEnv('OAUTH_ISSUER', 'https://api.example.com/a%20b');
    await expect(import('../../../src/config/env.config.js')).rejects.toThrow(
      'OAuth issuer path is invalid for metadata discovery',
    );
  });
});
