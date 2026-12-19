import { BadRequestException, Injectable } from '@nestjs/common';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { envConfig } from '../../config/env.config.js';
import { RedisService } from '../../infrastructure/redis/redis.service.js';

export const oauthScopes = [
  'content:read',
  'content:write',
  'market:read',
] as const;
export type OAuthScope = (typeof oauthScopes)[number];
const codeTtlSeconds = 60;
const challengePattern = /^[A-Za-z0-9_-]{43}$/;
const verifierPattern = /^[A-Za-z0-9._~-]{43,128}$/;

export interface OAuthCodeGrant {
  userId: string;
  clientId: string;
  redirectUri: string;
  challenge: string;
  scopes: string[];
  resource: string;
}

const invalidGrant = () =>
  new BadRequestException('Invalid OAuth authorization grant');
const hash = (value: string) =>
  createHash('sha256').update(value, 'ascii').digest('base64url');
const codeKey = (code: string) => `oauth:code:${hash(code)}`;

@Injectable()
export class OAuthService {
  constructor(private readonly redis: RedisService) {}

  // Call only after verifying the current admin and obtaining explicit consent.
  async issueCode(grant: OAuthCodeGrant): Promise<string> {
    const config = envConfig.oauth;
    if (
      !config.issuer ||
      grant.clientId !== config.clientId ||
      !config.redirectUris.includes(grant.redirectUri) ||
      !grant.userId ||
      !challengePattern.test(grant.challenge) ||
      !grant.scopes.length ||
      grant.scopes.some(
        (scope) => !oauthScopes.some((allowed) => allowed === scope),
      ) ||
      grant.resource !== config.resource
    )
      throw invalidGrant();
    const code = randomBytes(32).toString('base64url');
    await this.redis.set(codeKey(code), JSON.stringify(grant), codeTtlSeconds);
    return code;
  }

  async consumeCode(input: {
    code: string;
    verifier: string;
    clientId: string;
    redirectUri: string;
    resource: string;
  }): Promise<OAuthCodeGrant> {
    if (
      !challengePattern.test(input.code) ||
      !verifierPattern.test(input.verifier) ||
      input.clientId !== envConfig.oauth.clientId ||
      !envConfig.oauth.redirectUris.includes(input.redirectUri)
    )
      throw invalidGrant();
    // GETDEL prevents two concurrent exchanges from using the same code.
    const stored = await this.redis.take(codeKey(input.code));
    if (!stored) throw invalidGrant();
    let grant: OAuthCodeGrant;
    try {
      grant = JSON.parse(stored) as OAuthCodeGrant;
    } catch {
      throw invalidGrant();
    }
    const actual = Buffer.from(hash(input.verifier));
    const expected = Buffer.from(grant.challenge ?? '');
    if (
      grant.clientId !== input.clientId ||
      grant.redirectUri !== input.redirectUri ||
      grant.resource !== input.resource ||
      actual.length !== expected.length ||
      !timingSafeEqual(actual, expected)
    )
      throw invalidGrant();
    return grant;
  }

  metadata() {
    const { issuer, mcpClientId, mcpClientSecret } = envConfig.oauth;
    if (!issuer) throw new Error('OAuth is not configured');
    return {
      issuer,
      authorization_endpoint: `${issuer}/oauth/authorize`,
      token_endpoint: `${issuer}/oauth/token`,
      jwks_uri: `${issuer}/oauth/jwks`,
      revocation_endpoint: `${issuer}/oauth/revoke`,
      response_types_supported: ['code'],
      grant_types_supported: [
        'authorization_code',
        'refresh_token',
        ...(mcpClientId && mcpClientSecret
          ? ['urn:ietf:params:oauth:grant-type:token-exchange']
          : []),
      ],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: [
        'none',
        ...(mcpClientId && mcpClientSecret ? ['client_secret_basic'] : []),
      ],
      scopes_supported: [...oauthScopes],
    };
  }
}
