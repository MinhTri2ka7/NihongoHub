import {
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, timingSafeEqual } from 'node:crypto';
import { envConfig } from '../../config/env.config.js';
import { OAuthRepository } from './oauth.repository.js';
import {
  adminAudience,
  OAuthSigningService,
  oauthAdminTtlSeconds,
} from './oauth-signing.service.js';
import { OAuthProtocolError } from './oauth-token.service.js';
import type { OAuthScope } from './oauth.service.js';

const accessTokenType = 'urn:ietf:params:oauth:token-type:access_token';
const digest = (value: string) => createHash('sha256').update(value).digest();

@Injectable()
export class OAuthDelegationService {
  constructor(
    private readonly signing: OAuthSigningService,
    private readonly repository: OAuthRepository,
  ) {}

  async exchange(input: {
    authorization?: string;
    subjectToken: string;
    subjectTokenType: string;
    audience: string;
    requestedTokenType?: string;
    scope?: string;
  }) {
    if (!this.authenticatesClient(input.authorization))
      throw new OAuthProtocolError('invalid_client');
    if (
      input.subjectTokenType !== accessTokenType ||
      (input.requestedTokenType !== undefined &&
        input.requestedTokenType !== accessTokenType) ||
      input.audience !== adminAudience()
    )
      throw new OAuthProtocolError('invalid_request');
    const claims = this.signing.verifyToken(input.subjectToken, 'Bearer');
    if (!claims) throw new OAuthProtocolError('invalid_grant');
    const session = await this.repository.findActiveGrant({
      sessionId: claims.sid,
      userId: claims.sub,
      clientId: claims.client_id,
      resource: envConfig.oauth.resource,
      now: new Date(),
    });
    if (!session) throw new OAuthProtocolError('invalid_grant');
    const granted = claims.scope.split(' ');
    if (granted.some((scope) => !session.scope.split(' ').includes(scope)))
      throw new OAuthProtocolError('invalid_grant');
    const requested =
      input.scope === undefined ? granted : input.scope.split(' ');
    if (
      !requested.length ||
      requested.some((scope) => !granted.includes(scope))
    )
      throw new OAuthProtocolError('invalid_scope');
    const expiresIn = Math.min(
      oauthAdminTtlSeconds,
      claims.exp - Math.floor(Date.now() / 1000),
      Math.floor((session.absoluteExpiresAt.getTime() - Date.now()) / 1000),
    );
    if (expiresIn < 1) throw new OAuthProtocolError('invalid_grant');
    return {
      access_token: this.signing.signDelegatedToken({
        userId: claims.sub,
        sessionId: claims.sid,
        clientId: claims.client_id,
        scope: [...new Set(requested)].join(' '),
        expiresIn,
      }),
      issued_token_type: accessTokenType,
      token_type: 'Bearer',
      expires_in: expiresIn,
      scope: [...new Set(requested)].join(' '),
    };
  }

  async verifyForAdmin(token: string, required: OAuthScope) {
    const claims = this.signing.verifyToken(token, 'Delegated');
    if (!claims) throw new UnauthorizedException('Invalid delegated token');
    const session = await this.repository.findActiveGrant({
      sessionId: claims.sid,
      userId: claims.sub,
      clientId: claims.client_id,
      resource: envConfig.oauth.resource,
      now: new Date(),
    });
    if (!session) throw new UnauthorizedException('OAuth session is inactive');
    if (
      !claims.scope.split(' ').includes(required) ||
      !session.scope.split(' ').includes(required)
    )
      throw new ForbiddenException('Insufficient OAuth scope');
    return { userId: claims.sub, role: 'admin' as const };
  }

  private authenticatesClient(authorization?: string) {
    const { mcpClientId, mcpClientSecret } = envConfig.oauth;
    if (!mcpClientId || !mcpClientSecret || !authorization) return false;
    const match = /^Basic ([A-Za-z0-9+/]+={0,2})$/i.exec(authorization);
    if (!match) return false;
    const decoded = Buffer.from(match[1], 'base64').toString('utf8');
    const separator = decoded.indexOf(':');
    if (separator < 1) return false;
    return (
      timingSafeEqual(
        digest(decoded.slice(0, separator)),
        digest(mcpClientId),
      ) &&
      timingSafeEqual(
        digest(decoded.slice(separator + 1)),
        digest(mcpClientSecret),
      )
    );
  }
}
