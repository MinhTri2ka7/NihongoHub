import { ForbiddenException, Injectable } from '@nestjs/common';
import type { CanActivate, ExecutionContext } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { ErrorCode } from '../../common/errors/error-code.js';
import { ROLES_METADATA } from './roles.decorator.js';

@Injectable()
export class RolesGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const roles = this.reflector.getAllAndOverride<string[]>(ROLES_METADATA, [
      context.getHandler(),
      context.getClass(),
    ]);
    const request = context
      .switchToHttp()
      .getRequest<{ authUser?: { role?: string } }>();
    if (
      !roles?.length ||
      !request.authUser?.role ||
      !roles.includes(request.authUser.role)
    ) {
      throw new ForbiddenException('Admin role is required', {
        errorCode: ErrorCode.FORBIDDEN,
      });
    }
    return true;
  }
}
