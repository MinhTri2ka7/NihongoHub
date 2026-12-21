import {
  Body,
  Controller,
  Get,
  NotFoundException,
  Post,
  Req,
  Res,
} from '@nestjs/common';
import { ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { envConfig } from '../../config/env.config.js';
import {
  OAuthProtocolError,
  OAuthTokenService,
} from './oauth-token.service.js';
import { OAuthSigningService } from './oauth-signing.service.js';
import { OAuthDelegationService } from './oauth-delegation.service.js';

const tokenExchangeGrant = 'urn:ietf:params:oauth:grant-type:token-exchange';

function field(
  body: unknown,
  name: string,
  optional = false,
): string | undefined {
  const value =
    body && typeof body === 'object'
      ? (body as Record<string, unknown>)[name]
      : undefined;
  if (value === undefined && optional) return undefined;
  if (
    typeof value !== 'string' ||
    !value ||
    value.length > (name === 'subject_token' ? 8192 : 2048)
  )
    throw new OAuthProtocolError('invalid_request');
  return value;
}

@ApiTags('OAuth')
@Controller('oauth')
export class OAuthController {
  constructor(
    private readonly tokens: OAuthTokenService,
    private readonly signing: OAuthSigningService,
    private readonly delegation: OAuthDelegationService,
  ) {}

  @Get('jwks')
  @ApiOperation({ summary: 'Public OAuth signing keys' })
  jwks() {
    this.requireConfigured();
    return this.signing.jwks();
  }

  @Post('token')
  @ApiConsumes('application/x-www-form-urlencoded')
  @ApiOperation({
    summary: 'Exchange an authorization code or rotate a refresh token',
  })
  async token(
    @Body() body: unknown,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    this.requireConfigured();
    const isExchange =
      body !== null &&
      typeof body === 'object' &&
      (body as Record<string, unknown>).grant_type === tokenExchangeGrant;
    return this.protocolResponse(
      req,
      res,
      async () => {
        const grantType = field(body, 'grant_type');
        if (grantType === tokenExchangeGrant) {
          return this.delegation.exchange({
            authorization: req.headers.authorization,
            subjectToken: field(body, 'subject_token')!,
            subjectTokenType: field(body, 'subject_token_type')!,
            audience: field(body, 'audience')!,
            requestedTokenType: field(body, 'requested_token_type', true),
            scope: field(body, 'scope', true),
          });
        }
        const clientId = field(body, 'client_id')!;
        const resource = field(body, 'resource')!;
        if (clientId !== envConfig.oauth.clientId)
          throw new OAuthProtocolError('invalid_client');
        if (grantType === 'authorization_code') {
          return this.tokens.exchangeCode({
            code: field(body, 'code')!,
            verifier: field(body, 'code_verifier')!,
            redirectUri: field(body, 'redirect_uri')!,
            clientId,
            resource,
          });
        }
        if (grantType === 'refresh_token') {
          return this.tokens.refresh({
            refreshToken: field(body, 'refresh_token')!,
            clientId,
            resource,
            scope: field(body, 'scope', true),
          });
        }
        throw new OAuthProtocolError('unsupported_grant_type');
      },
      isExchange,
    );
  }

  @Post('revoke')
  @ApiConsumes('application/x-www-form-urlencoded')
  @ApiOperation({ summary: 'Revoke an OAuth refresh token session' })
  async revoke(
    @Body() body: unknown,
    @Req() req: Request,
    @Res() res: Response,
  ) {
    this.requireConfigured();
    return this.protocolResponse(req, res, async () => {
      await this.tokens.revoke(
        field(body, 'token')!,
        field(body, 'client_id')!,
      );
      return {};
    });
  }

  private requireConfigured() {
    if (!envConfig.oauth.issuer) throw new NotFoundException();
  }

  private async protocolResponse(
    req: Request,
    res: Response,
    run: () => Promise<unknown>,
    allowAuthorization = false,
  ) {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Pragma', 'no-cache');
    if (
      !req.is('application/x-www-form-urlencoded') ||
      (req.headers.authorization && !allowAuthorization)
    )
      return res.status(400).json({ error: 'invalid_request' });
    try {
      return res.status(200).json(await run());
    } catch (error) {
      if (
        error instanceof OAuthProtocolError &&
        error.code === 'invalid_client' &&
        req.headers.authorization
      ) {
        res.setHeader('WWW-Authenticate', 'Basic realm="Nihongo OAuth"');
        return res.status(401).json({ error: error.code });
      }
      if (error instanceof OAuthProtocolError)
        return res.status(400).json({ error: error.code });
      return res.status(503).json({ error: 'temporarily_unavailable' });
    }
  }
}
