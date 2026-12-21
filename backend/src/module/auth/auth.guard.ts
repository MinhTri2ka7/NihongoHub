import { Injectable, Optional, UnauthorizedException } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';
import { ErrorCode } from '../../common/errors/error-code.js';
import { JwtVerifyService } from '../../common/verifications/jwt-verify.service.js';
import { OAuthDelegationService } from '../oauth/oauth-delegation.service.js';
import type { OAuthScope } from '../oauth/oauth.service.js';
import { OAUTH_SCOPE_METADATA } from './oauth-scope.decorator.js';

type AuthenticatedRequest = Request & {
  authUser?: { userId: string; role: 'user' | 'admin' };
};

function isRsaToken(token: string) {
  if (token.length > 8192) return false;
  try {
    const header = token.split('.')[0];
    return (
      JSON.parse(Buffer.from(header, 'base64url').toString('utf8')).alg ===
      'RS256'
    );
  } catch {
    return false;
  }
}

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtVerifyService,
    @Optional() private readonly delegated?: OAuthDelegationService,
    private readonly reflector: Reflector = new Reflector(),
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    const match =
      typeof authorization === 'string'
        ? /^Bearer ([^\s]+)$/.exec(authorization)
        : null;
    if (!match) throw this.unauthorized();
    try {
      const payload = await this.jwt.verifyToken(match[1]);
      request.authUser = { userId: payload.sub, role: payload.role ?? 'user' };
    } catch (error) {
      const scope = this.reflector.get<OAuthScope>(
        OAUTH_SCOPE_METADATA,
        context.getHandler(),
      );
      if (
        !(error instanceof UnauthorizedException) ||
        !scope ||
        !this.delegated ||
        !isRsaToken(match[1])
      )
        throw error;
      request.authUser = await this.delegated.verifyForAdmin(match[1], scope);
    }
    return true;
  }

  private unauthorized(): UnauthorizedException {
    return new UnauthorizedException('Invalid access token', {
      errorCode: ErrorCode.INVALID_TOKEN,
    });
  }
}
