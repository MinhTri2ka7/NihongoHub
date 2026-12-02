import { Injectable, UnauthorizedException } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';
import { ErrorCode } from '../../common/errors/error-code.js';
import { JwtVerifyService } from '../../common/verifications/jwt-verify.service.js';
import { AuthSessionService } from './auth-session.service.js';

type AuthenticatedRequest = Request & {
  authUser?: { userId: string; sessionId: string };
};

@Injectable()
export class AuthGuard implements CanActivate {
  constructor(
    private readonly jwt: JwtVerifyService,
    private readonly sessions: AuthSessionService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const authorization = request.headers.authorization;
    const match =
      typeof authorization === 'string'
        ? /^Bearer ([^\s]+)$/.exec(authorization)
        : null;
    if (!match) throw this.unauthorized();
    const payload = await this.jwt.verifyToken(match[1]);
    if (
      !payload.sid ||
      !(await this.sessions.isSessionActive(payload.sid, payload.sub))
    ) {
      throw this.unauthorized();
    }
    request.authUser = { userId: payload.sub, sessionId: payload.sid };
    return true;
  }

  private unauthorized(): UnauthorizedException {
    return new UnauthorizedException('Invalid access token', {
      errorCode: ErrorCode.INVALID_TOKEN,
    });
  }
}
