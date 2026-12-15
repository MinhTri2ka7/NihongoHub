import { Controller, Get, Req, UseGuards } from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiOkResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request } from 'express';
import { AuthGuard } from '../auth/auth.guard.js';
import { UserService } from './user.service.js';

type AuthenticatedRequest = Request & {
  authUser?: { userId: string };
};

@ApiTags('Users')
@ApiBearerAuth('access-token')
@UseGuards(AuthGuard)
@Controller('users')
export class UserController {
  constructor(private readonly users: UserService) {}

  @Get('me')
  @ApiOperation({ summary: 'Get the authenticated user profile' })
  @ApiOkResponse({
    description: 'The authenticated user profile.',
    schema: {
      type: 'object',
      required: ['id', 'email', 'displayName', 'role'],
      properties: {
        id: { type: 'string', format: 'uuid' },
        email: { type: 'string', format: 'email' },
        role: { type: 'string', enum: ['user', 'admin'] },
        displayName: { type: 'string', nullable: true },
      },
    },
  })
  getCurrentProfile(@Req() request: AuthenticatedRequest) {
    return this.users.getCurrentProfile(request.authUser!.userId);
  }
}
