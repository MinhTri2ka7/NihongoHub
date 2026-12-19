import { BadRequestException, Injectable } from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { envConfig } from '../../config/env.config.js';
import { OAuthService } from './oauth.service.js';
import { OAuthRepository } from './oauth.repository.js';
import {
  OAuthSigningService,
  oauthAccessTtlSeconds,
} from './oauth-signing.service.js';

const refreshTtlMs = 15 * 24 * 60 * 60 * 1000;
const hash = (token: string) =>
  createHash('sha256').update(token).digest('hex');
const newToken = () => randomBytes(48).toString('base64url');

export class OAuthProtocolError extends Error {
  constructor(readonly code: string) {
    super(code);
  }
}

@Injectable()
export class OAuthTokenService {
  constructor(
    private readonly codes: OAuthService,
    private readonly repository: OAuthRepository,
    private readonly signing: OAuthSigningService,
  ) {}

  async exchangeCode(input: {
    code: string;
    verifier: string;
    clientId: string;
    redirectUri: string;
    resource: string;
  }) {
    let grant;
    try {
      grant = await this.codes.consumeCode(input);
    } catch (error) {
      if (error instanceof BadRequestException)
        throw new OAuthProtocolError('invalid_grant');
      throw error;
    }
    const refreshToken = newToken();
    const sessionId = await this.repository.createSession({
      userId: grant.userId,
      clientId: grant.clientId,
      resource: grant.resource,
      scope: grant.scopes.join(' '),
      tokenHash: hash(refreshToken),
      absoluteExpiresAt: new Date(Date.now() + refreshTtlMs),
    });
    if (!sessionId) throw new OAuthProtocolError('invalid_grant');
    return this.tokens({
      ...grant,
      sessionId,
      scope: grant.scopes.join(' '),
      refreshToken,
      expiresIn: oauthAccessTtlSeconds,
    });
  }

  async refresh(input: {
    refreshToken: string;
    clientId: string;
    resource: string;
    scope?: string;
  }) {
    if (
      !/^[A-Za-z0-9_-]{64}$/.test(input.refreshToken) ||
      input.clientId !== envConfig.oauth.clientId ||
      input.resource !== envConfig.oauth.resource
    )
      throw new OAuthProtocolError('invalid_grant');
    const refreshToken = newToken();
    const session = await this.repository.rotateToken({
      oldHash: hash(input.refreshToken),
      newHash: hash(refreshToken),
      clientId: input.clientId,
      resource: input.resource,
      now: new Date(),
      requestedScope: input.scope,
    });
    if (!session) throw new OAuthProtocolError('invalid_grant');
    if ('invalidScope' in session)
      throw new OAuthProtocolError('invalid_scope');
    const expiresIn = Math.min(
      oauthAccessTtlSeconds,
      Math.floor((session.absoluteExpiresAt.getTime() - Date.now()) / 1000),
    );
    if (expiresIn < 1) throw new OAuthProtocolError('invalid_grant');
    return this.tokens({
      ...session,
      sessionId: session.id,
      scope: input.scope ?? session.scope,
      refreshToken,
      expiresIn,
    });
  }

  async revoke(token: string, clientId: string) {
    if (clientId !== envConfig.oauth.clientId)
      throw new OAuthProtocolError('invalid_client');
    if (/^[A-Za-z0-9_-]{64}$/.test(token))
      await this.repository.revokeToken(hash(token), clientId, new Date());
  }

  private tokens(input: {
    userId: string;
    sessionId: string;
    clientId: string;
    resource: string;
    scope: string;
    refreshToken: string;
    expiresIn: number;
  }) {
    return {
      access_token: this.signing.signAccessToken(input),
      token_type: 'Bearer',
      expires_in: input.expiresIn,
      refresh_token: input.refreshToken,
      scope: input.scope,
    };
  }
}
