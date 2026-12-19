import { Injectable } from '@nestjs/common';
import {
  createPrivateKey,
  createPublicKey,
  randomUUID,
  sign,
  verify,
  type KeyObject,
} from 'node:crypto';
import { envConfig } from '../../config/env.config.js';

export const oauthAccessTtlSeconds = 900;
export const oauthAdminTtlSeconds = 300;

export interface OAuthVerifiedClaims {
  sub: string;
  sid: string;
  client_id: string;
  scope: string;
  exp: number;
}

export function adminAudience() {
  return `${envConfig.oauth.issuer}/oauth/admin-api`;
}

@Injectable()
export class OAuthSigningService {
  private readonly key?: KeyObject;

  constructor() {
    if (!envConfig.oauth.issuer) return;
    try {
      const key = createPrivateKey(envConfig.oauth.signingPrivateKey);
      if (
        key.asymmetricKeyType !== 'rsa' ||
        (key.asymmetricKeyDetails?.modulusLength ?? 0) < 2048
      )
        throw new Error();
      this.key = key;
    } catch {
      throw new Error(
        'OAuth requires a valid RSA signing key of at least 2048 bits',
      );
    }
  }

  jwks() {
    if (!this.key) throw new Error('OAuth is not configured');
    const publicKey = createPublicKey(this.key).export({ format: 'jwk' });
    return {
      keys: [
        { ...publicKey, kid: envConfig.oauth.keyId, alg: 'RS256', use: 'sig' },
      ],
    };
  }

  signAccessToken(input: {
    userId: string;
    sessionId: string;
    clientId: string;
    resource: string;
    scope: string;
    expiresIn: number;
  }) {
    return this.signClaims(input, 'Bearer');
  }

  signDelegatedToken(input: {
    userId: string;
    sessionId: string;
    clientId: string;
    scope: string;
    expiresIn: number;
  }) {
    return this.signClaims(
      { ...input, resource: adminAudience() },
      'Delegated',
    );
  }

  verifyToken(
    token: string,
    purpose: 'Bearer' | 'Delegated',
  ): OAuthVerifiedClaims | null {
    if (
      !this.key ||
      token.length > 8192 ||
      !/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(token)
    )
      return null;
    try {
      const [header, payload, signature] = token.split('.');
      const h = JSON.parse(Buffer.from(header, 'base64url').toString('utf8'));
      if (
        h.alg !== 'RS256' ||
        h.kid !== envConfig.oauth.keyId ||
        !verify(
          'RSA-SHA256',
          Buffer.from(`${header}.${payload}`),
          createPublicKey(this.key),
          Buffer.from(signature, 'base64url'),
        )
      )
        return null;
      const p = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
      const now = Math.floor(Date.now() / 1000);
      const uuid =
        /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
      const allowed = ['content:read', 'content:write', 'market:read'];
      if (
        p.iss !== envConfig.oauth.issuer ||
        p.aud !==
          (purpose === 'Bearer' ? envConfig.oauth.resource : adminAudience()) ||
        p.typ !== purpose ||
        p.client_id !== envConfig.oauth.clientId ||
        typeof p.sub !== 'string' ||
        !uuid.test(p.sub) ||
        typeof p.sid !== 'string' ||
        !uuid.test(p.sid) ||
        !Number.isSafeInteger(p.exp) ||
        p.exp <= now ||
        !Number.isSafeInteger(p.iat) ||
        p.iat > now ||
        (p.nbf !== undefined &&
          (!Number.isSafeInteger(p.nbf) || p.nbf > now)) ||
        typeof p.scope !== 'string' ||
        !p.scope ||
        p.scope.split(' ').some((scope: string) => !allowed.includes(scope))
      )
        return null;
      return {
        sub: p.sub,
        sid: p.sid,
        client_id: p.client_id,
        scope: p.scope,
        exp: p.exp,
      };
    } catch {
      return null;
    }
  }

  private signClaims(
    input: {
      userId: string;
      sessionId: string;
      clientId: string;
      resource: string;
      scope: string;
      expiresIn: number;
    },
    purpose: 'Bearer' | 'Delegated',
  ) {
    if (!this.key) throw new Error('OAuth is not configured');
    const now = Math.floor(Date.now() / 1000);
    const encode = (value: unknown) =>
      Buffer.from(JSON.stringify(value)).toString('base64url');
    const header = encode({
      alg: 'RS256',
      typ: 'JWT',
      kid: envConfig.oauth.keyId,
    });
    const payload = encode({
      iss: envConfig.oauth.issuer,
      aud: input.resource,
      sub: input.userId,
      sid: input.sessionId,
      client_id: input.clientId,
      scope: input.scope,
      typ: purpose,
      iat: now,
      exp: now + input.expiresIn,
      jti: randomUUID(),
    });
    const data = `${header}.${payload}`;
    return `${data}.${sign('RSA-SHA256', Buffer.from(data), this.key).toString('base64url')}`;
  }
}
