import { createPublicKey, generateKeyPairSync, verify } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import { OAuthSigningService } from '../../../../src/module/oauth/oauth-signing.service.js';

const config = vi.hoisted(() => ({
  issuer: 'https://api.example.com',
  keyId: 'v1',
  signingPrivateKey: '',
}));
vi.mock('../../../../src/config/env.config.js', () => ({
  envConfig: { oauth: config },
}));

describe('OAuth signing', () => {
  it('publishes only the public key and signs a scoped MCP token', () => {
    const keys = generateKeyPairSync('rsa', { modulusLength: 2048 });
    config.signingPrivateKey = keys.privateKey
      .export({ type: 'pkcs8', format: 'pem' })
      .toString();
    const service = new OAuthSigningService();
    const jwk = service.jwks().keys[0];
    expect(jwk).toMatchObject({
      kty: 'RSA',
      kid: 'v1',
      alg: 'RS256',
      use: 'sig',
    });
    expect(jwk).not.toHaveProperty('d');
    const token = service.signAccessToken({
      userId: 'admin',
      sessionId: 'session',
      clientId: 'codex',
      resource: 'https://mcp.example.com/mcp',
      scope: 'content:read',
      expiresIn: 900,
    });
    const [header, payload, signature] = token.split('.');
    const publicKey = createPublicKey({ key: jwk, format: 'jwk' });
    expect(
      verify(
        'RSA-SHA256',
        Buffer.from(`${header}.${payload}`),
        publicKey,
        Buffer.from(signature, 'base64url'),
      ),
    ).toBe(true);
    const claims = JSON.parse(Buffer.from(payload, 'base64url').toString());
    expect(claims).toMatchObject({
      iss: config.issuer,
      aud: 'https://mcp.example.com/mcp',
      sub: 'admin',
      scope: 'content:read',
      typ: 'Bearer',
    });
    expect(claims.exp - claims.iat).toBe(900);
  });

  it('rejects invalid signing keys without exposing their contents', () => {
    config.signingPrivateKey = 'invalid';
    expect(() => new OAuthSigningService()).toThrow('valid RSA signing key');
  });
});
