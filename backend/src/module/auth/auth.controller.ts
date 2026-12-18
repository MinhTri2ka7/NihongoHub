import {
  Body,
  Controller,
  ForbiddenException,
  HttpCode,
  HttpStatus,
  Post,
  Req,
  Res,
  UnauthorizedException,
} from '@nestjs/common';
import {
  ApiForbiddenResponse,
  ApiNoContentResponse,
  ApiAcceptedResponse,
  ApiOperation,
  ApiTags,
} from '@nestjs/swagger';
import type { Request, Response } from 'express';
import { envConfig } from '../../config/env.config.js';
import { ErrorCode } from '../../common/errors/error-code.js';
import { AuthService } from './auth.service.js';
import { AuthSessionService } from './auth-session.service.js';

const refreshCookie = 'refreshToken';
const refreshCookiePath = '/auth';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly sessions: AuthSessionService,
  ) {}

  @Post('register')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Start email registration verification' })
  register(@Body() body: unknown) {
    return this.auth.register(body);
  }

  @Post('register/send-code')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Send a registration verification code' })
  async sendRegistrationCode(@Body() body: unknown): Promise<void> {
    await this.auth.sendRegistrationCode(body);
  }

  @Post('register/verify')
  @HttpCode(HttpStatus.CREATED)
  @ApiOperation({ summary: 'Verify email and create account' })
  async verifyRegistration(
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.auth.verifyRegistration(body);
    this.setRefreshCookie(response, result.refreshToken, result.expiresAt);
    response.setHeader('Cache-Control', 'no-store');
    return {
      accessToken: result.accessToken,
      tokenType: 'Bearer',
      expiresIn: result.expiresIn,
    };
  }

  @Post('password-reset/request')
  @HttpCode(HttpStatus.ACCEPTED)
  @ApiOperation({ summary: 'Start a password reset verification flow' })
  @ApiAcceptedResponse({
    description:
      'Returns an opaque verification token and expiry with the same response shape for all email addresses.',
  })
  requestPasswordReset(
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    response.setHeader('Cache-Control', 'no-store');
    return this.auth.requestPasswordReset(body);
  }

  @Post('password-reset/send-code')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Send or resend a password reset code' })
  @ApiNoContentResponse({
    description: 'Accepted without revealing whether an account exists.',
  })
  async sendPasswordResetCode(
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    response.setHeader('Cache-Control', 'no-store');
    await this.auth.sendPasswordResetCode(body);
  }

  @Post('password-reset/confirm')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Confirm a password reset with OTP' })
  @ApiNoContentResponse({
    description:
      'Password changed and all refresh sessions revoked; login is required again.',
  })
  async confirmPasswordReset(
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    response.setHeader('Cache-Control', 'no-store');
    await this.auth.confirmPasswordReset(body);
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Log in and create a refresh session' })
  async login(
    @Body() body: unknown,
    @Res({ passthrough: true }) response: Response,
  ) {
    const result = await this.sessions.login(body);
    this.setRefreshCookie(response, result.refreshToken, result.expiresAt);
    response.setHeader('Cache-Control', 'no-store');
    return {
      accessToken: result.accessToken,
      tokenType: 'Bearer',
      expiresIn: result.expiresIn,
    };
  }

  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Rotate a validated refresh cookie and issue a new access token',
  })
  async refresh(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ) {
    response.setHeader('Cache-Control', 'no-store');
    const origin = request.headers.origin;
    if (
      typeof origin !== 'string' ||
      !envConfig.auth.allowedOrigins.includes(origin)
    ) {
      throw new ForbiddenException('Origin is not allowed');
    }
    const token = this.readRefreshCookie(request.headers.cookie);
    if (!token) {
      this.clearRefreshCookie(response);
      throw new UnauthorizedException('Invalid refresh token');
    }
    try {
      const result = await this.sessions.refresh(token);
      this.setRefreshCookie(response, result.refreshToken, result.expiresAt);
      response.setHeader('Cache-Control', 'no-store');
      return {
        accessToken: result.accessToken,
        tokenType: 'Bearer',
        expiresIn: result.expiresIn,
      };
    } catch (error) {
      if (error instanceof UnauthorizedException)
        this.clearRefreshCookie(response);
      throw error;
    }
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({
    summary: 'Log out the current refresh session',
    description:
      'Uses the HttpOnly refresh cookie and an allowed Origin. No request body or access token is required; repeated logout is safe.',
  })
  @ApiNoContentResponse({
    description:
      'Session revoked or no matching session; refresh cookie cleared.',
  })
  @ApiForbiddenResponse({ description: 'Origin is not allowed.' })
  async logout(
    @Req() request: Request,
    @Res({ passthrough: true }) response: Response,
  ): Promise<void> {
    response.setHeader('Cache-Control', 'no-store');
    const origin = request.headers.origin;
    if (
      typeof origin !== 'string' ||
      !envConfig.auth.allowedOrigins.includes(origin)
    ) {
      throw new ForbiddenException('Request is not allowed', {
        errorCode: ErrorCode.FORBIDDEN,
      });
    }
    try {
      await this.sessions.logout(
        this.readRefreshCookie(request.headers.cookie),
      );
    } finally {
      this.clearRefreshCookie(response);
    }
  }

  private readRefreshCookie(header: string | undefined): string | undefined {
    if (!header || header.length > 8192) return undefined;
    const entries = header
      .split(';')
      .map((part) => part.trim())
      .filter((part) => part.startsWith(`${refreshCookie}=`));
    if (entries.length !== 1) return undefined;
    return entries[0].slice(refreshCookie.length + 1);
  }

  private setRefreshCookie(
    response: Response,
    token: string,
    expiresAt: Date,
  ): void {
    response.cookie(refreshCookie, token, {
      httpOnly: true,
      secure: envConfig.auth.refreshCookieSecure,
      sameSite: 'lax',
      path: refreshCookiePath,
      maxAge: Math.max(0, expiresAt.getTime() - Date.now()),
    });
  }

  private clearRefreshCookie(response: Response): void {
    response.clearCookie(refreshCookie, {
      httpOnly: true,
      secure: envConfig.auth.refreshCookieSecure,
      sameSite: 'lax',
      path: refreshCookiePath,
    });
  }
}
