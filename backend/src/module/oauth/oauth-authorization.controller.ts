import {
  Body,
  Controller,
  Get,
  Header,
  HttpCode,
  NotFoundException,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import {
  ApiBearerAuth,
  ApiBody,
  ApiOperation,
  ApiQuery,
  ApiTags,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { envConfig } from '../../config/env.config.js';
import { AuthGuard } from '../auth/auth.guard.js';
import { Roles } from '../auth/roles.decorator.js';
import { RolesGuard } from '../auth/roles.guard.js';
import { OAuthAuthorizationService } from './oauth-authorization.service.js';
import { OAuthService } from './oauth.service.js';

type AdminRequest = Request & { authUser: { userId: string } };

@ApiTags('OAuth')
@Controller('oauth')
export class OAuthAuthorizationController {
  constructor(private readonly authorization: OAuthAuthorizationService) {}

  @Get('authorize')
  @Header('Cache-Control', 'no-store')
  @Header('Referrer-Policy', 'no-referrer')
  @ApiOperation({
    summary: 'Validate an OAuth request and open the consent page',
  })
  @ApiQuery({ name: 'response_type', example: 'code' })
  @ApiQuery({ name: 'client_id' })
  @ApiQuery({ name: 'redirect_uri' })
  @ApiQuery({ name: 'resource' })
  @ApiQuery({ name: 'scope' })
  @ApiQuery({ name: 'state' })
  @ApiQuery({ name: 'code_challenge' })
  @ApiQuery({ name: 'code_challenge_method', example: 'S256' })
  async authorize(
    @Query() query: Record<string, unknown>,
    @Res() response: Response,
  ) {
    const destination = await this.authorization.authorize(query);
    return response.redirect(302, destination);
  }

  @Post('consent/details')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('admin')
  @ApiOperation({ summary: 'Read the requested permissions as an admin' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['requestId'],
      properties: {
        requestId: { type: 'string', minLength: 43, maxLength: 43 },
      },
    },
  })
  details(@Req() request: AdminRequest, @Body() body: unknown) {
    const id =
      body && typeof body === 'object'
        ? (body as Record<string, unknown>).requestId
        : undefined;
    return this.authorization.details(request.authUser.userId, id);
  }

  @Post('consent')
  @HttpCode(200)
  @Header('Cache-Control', 'no-store')
  @ApiBearerAuth('access-token')
  @UseGuards(AuthGuard, RolesGuard)
  @Roles('admin')
  @ApiOperation({ summary: 'Approve or deny an OAuth request as an admin' })
  @ApiBody({
    schema: {
      type: 'object',
      required: ['requestId', 'approved'],
      properties: {
        requestId: { type: 'string', minLength: 43, maxLength: 43 },
        approved: { type: 'boolean' },
      },
    },
  })
  consent(@Req() request: AdminRequest, @Body() body: unknown) {
    const input =
      body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
    return this.authorization.consent(
      request.authUser.userId,
      input.requestId,
      input.approved,
    );
  }
}

function metadataPath() {
  const issuer = envConfig.oauth.consentUrl ? envConfig.oauth.issuer : '';
  const path = issuer ? new URL(issuer).pathname.replace(/\/$/, '') : '';
  return `oauth-authorization-server${path}`;
}

@Controller('.well-known')
export class OAuthMetadataController {
  constructor(private readonly oauth: OAuthService) {}

  @Get(metadataPath())
  @ApiOperation({ summary: 'OAuth authorization server metadata' })
  metadata() {
    if (!envConfig.oauth.issuer || !envConfig.oauth.consentUrl)
      throw new NotFoundException();
    return this.oauth.metadata();
  }
}
