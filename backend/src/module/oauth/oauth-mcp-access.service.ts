import { Injectable } from '@nestjs/common';
import type { AuthInfo } from '@modelcontextprotocol/server';
import { envConfig } from '../../config/env.config.js';
import { OAuthRepository } from './oauth.repository.js';
import { OAuthSigningService } from './oauth-signing.service.js';

@Injectable()
export class OAuthMcpAccessService {
  constructor(
    private readonly signing: OAuthSigningService,
    private readonly repository: OAuthRepository,
  ) {}

  async verifyAccessToken(token: string): Promise<AuthInfo | null> {
    const claims = this.signing.verifyToken(token, 'Bearer');
    if (!claims) return null;
    const session = await this.repository.findActiveGrant({
      sessionId: claims.sid,
      userId: claims.sub,
      clientId: claims.client_id,
      resource: envConfig.oauth.resource,
      now: new Date(),
    });
    if (!session) return null;
    const scopes = claims.scope.split(' ');
    if (scopes.some((scope) => !session.scope.split(' ').includes(scope)))
      return null;
    return {
      token,
      clientId: claims.client_id,
      scopes,
      expiresAt: claims.exp,
      resource: new URL(envConfig.oauth.resource),
      extra: { userId: claims.sub, sessionId: claims.sid },
    };
  }
}
