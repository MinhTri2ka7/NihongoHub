import {
  ConflictException,
  GoneException,
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import type { OnApplicationShutdown } from '@nestjs/common';
import { createHash, randomUUID } from 'node:crypto';
import { generateSecret } from 'otplib';
import { ErrorCode } from '../../common/errors/error-code.js';
import { RedisService } from '../../infrastructure/redis/redis.service.js';
import { EmailService } from '../../infrastructure/email/email.service.js';
import { TotpGenerateService } from '../../common/verifications/totp-generate.service.js';
import { TotpVerifyService } from '../../common/verifications/totp-verify.service.js';
import { AuthPasswordService } from './auth-password.service.js';
import { AuthRepository } from './auth.repository.js';
import { AuthVerificationTokenService } from './auth-verification-token.service.js';
import { AuthSessionService } from './auth-session.service.js';
import { RegisterDto } from './dto/register.dto.js';
import { VerifyRegistrationDto } from './dto/verify-registration.dto.js';
import { SendRegistrationCodeDto } from './dto/send-registration-code.dto.js';
import { PasswordResetRequestDto } from './dto/password-reset-request.dto.js';
import { SendPasswordResetCodeDto } from './dto/send-password-reset-code.dto.js';
import { ConfirmPasswordResetDto } from './dto/confirm-password-reset.dto.js';

const OTP_SEND_COOLDOWN_MS = 30_000;
const MAX_PASSWORD_RESET_OTP_ATTEMPTS = 5;

@Injectable()
export class AuthService implements OnApplicationShutdown {
  private readonly pendingResetEmails = new Set<Promise<void>>();

  constructor(
    private readonly repository: AuthRepository,
    private readonly password: AuthPasswordService,
    private readonly tokens: AuthVerificationTokenService,
    private readonly totpGenerate: TotpGenerateService,
    private readonly totpVerify: TotpVerifyService,
    private readonly email: EmailService,
    private readonly redis: RedisService,
    private readonly sessions: AuthSessionService,
  ) {}

  async register(input: unknown) {
    const dto = RegisterDto.fromInput(input);
    if (await this.repository.emailExists(dto.email))
      throw new ConflictException('Email already registered', {
        errorCode: ErrorCode.EMAIL_ALREADY_EXISTS,
      });
    const passwordHash = await this.password.hashPassword(dto.password);
    const normalizedSecret = generateSecret();
    const token = this.tokens.issueToken({
      purpose: 'register',
      user: { email: dto.email, passwordHash },
      secret: normalizedSecret,
    });
    return {
      verificationToken: token.verificationToken,
      expiresIn: token.expiresIn,
    };
  }

  async sendRegistrationCode(input: unknown): Promise<void> {
    const dto = SendRegistrationCodeDto.fromInput(input);
    const token = this.tokens.readToken(dto.verificationToken, 'register');
    const remainingTtl = token.exp * 1000 - Date.now();
    if (remainingTtl <= 0)
      throw new GoneException('Verification has expired', {
        errorCode: ErrorCode.TOKEN_EXPIRED,
      });
    let allowed: boolean;
    const sendCooldownKey = `auth:otp:send:${token.jti}`;
    try {
      if (await this.redis.exists(`auth:otp:used:${token.jti}`))
        throw new ConflictException('Verification token was already used', {
          errorCode: ErrorCode.VERIFICATION_TOKEN_USED,
        });
      allowed = await this.redis.consumeOnce(
        sendCooldownKey,
        Math.min(30_000, remainingTtl),
      );
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException('Email provider is unavailable', {
        errorCode: ErrorCode.AUTH_PROVIDER_UNAVAILABLE,
      });
    }
    if (!allowed)
      throw new HttpException(
        'Please wait before retrying',
        HttpStatus.TOO_MANY_REQUESTS,
      );
    try {
      const otp = await this.totpGenerate.generateCode(token.secret);
      const user = token.user as { email: string };
      await this.email.sendVerifyEmailCode({
        to: user.email,
        code: otp,
        expiresInMinutes: Math.max(1, Math.ceil(remainingTtl / 60_000)),
      });
    } catch {
      try {
        await this.redis.delete(sendCooldownKey);
      } catch {
        // Keep the email provider error as the public failure.
      }
      throw new ServiceUnavailableException('Email provider is unavailable', {
        errorCode: ErrorCode.AUTH_PROVIDER_UNAVAILABLE,
      });
    }
  }

  async verifyRegistration(input: unknown) {
    const dto = VerifyRegistrationDto.fromInput(input);
    const token = this.tokens.readToken(dto.verificationToken, 'register');
    let valid = false;
    try {
      valid = await this.totpVerify.verifyCode(dto.otp, token.secret, [
        Math.max(0, token.exp - token.iat),
        0,
      ]);
    } catch {
      valid = false;
    }
    if (!valid)
      throw new UnauthorizedException('Invalid verification code', {
        errorCode: ErrorCode.INVALID_OTP,
      });
    const ttlMilliseconds = token.exp * 1000 - Date.now();
    if (ttlMilliseconds <= 0)
      throw new GoneException('Verification has expired', {
        errorCode: ErrorCode.TOKEN_EXPIRED,
      });
    let consumed: boolean;
    try {
      const secretFingerprint = createHash('sha256')
        .update(token.secret, 'utf8')
        .digest('hex');
      consumed = await this.redis.consumeOnce(
        `auth:otp:used:${token.jti}`,
        ttlMilliseconds,
      );
      if (consumed)
        consumed = await this.redis.consumeOnce(
          `auth:otp:verified-secret:${secretFingerprint}`,
          ttlMilliseconds,
        );
    } catch {
      throw new ServiceUnavailableException(
        'Verification provider is unavailable',
        { errorCode: ErrorCode.AUTH_PROVIDER_UNAVAILABLE },
      );
    }
    if (!consumed)
      throw new ConflictException('Verification has already been used', {
        errorCode: ErrorCode.VERIFICATION_TOKEN_USED,
      });
    const user = token.user as { email: string; passwordHash: string };
    const userId = await this.repository.createUser(
      user.email,
      user.passwordHash,
    );
    return this.sessions.createSessionForUser(userId, user.passwordHash);
  }

  async requestPasswordReset(input: unknown) {
    const dto = PasswordResetRequestDto.fromInput(input);
    const user = await this.repository.findPasswordResetUserByEmail(dto.email);
    const token = this.tokens.issueToken({
      purpose: 'password-reset',
      user: user ?? {
        userId: randomUUID(),
        email: dto.email,
      },
      secret: generateSecret(),
    });
    return token;
  }

  async sendPasswordResetCode(input: unknown): Promise<void> {
    const dto = SendPasswordResetCodeDto.fromInput(input);
    const token = this.tokens.readToken(
      dto.verificationToken,
      'password-reset',
    );
    const remainingTtl = token.exp * 1000 - Date.now();
    if (remainingTtl <= 0)
      throw new GoneException('Verification has expired', {
        errorCode: ErrorCode.TOKEN_EXPIRED,
      });

    const user = token.user as {
      userId: string;
      email: string;
    };
    const emailFingerprint = createHash('sha256')
      .update(user.email, 'utf8')
      .digest('hex');
    const cooldownKey = `auth:password-reset:send:${emailFingerprint}`;
    let allowed: boolean;
    try {
      if (await this.redis.exists(`auth:password-reset:used:${token.jti}`))
        throw new ConflictException('Verification has already been used', {
          errorCode: ErrorCode.VERIFICATION_TOKEN_USED,
        });
      allowed = await this.redis.consumeOnce(
        cooldownKey,
        Math.min(OTP_SEND_COOLDOWN_MS, remainingTtl),
      );
    } catch (error) {
      if (error instanceof ConflictException) throw error;
      throw new ServiceUnavailableException(
        'Verification provider is unavailable',
        { errorCode: ErrorCode.AUTH_PROVIDER_UNAVAILABLE },
      );
    }
    if (!allowed)
      throw new HttpException(
        'Please wait before retrying',
        HttpStatus.TOO_MANY_REQUESTS,
      );

    let currentUser;
    try {
      currentUser = await this.repository.findPasswordResetUserById(
        user.userId,
      );
    } catch (error) {
      await this.clearCooldown(cooldownKey);
      throw error;
    }
    if (!currentUser || currentUser.email !== user.email) return;

    const emailTask = Promise.resolve()
      .then(async () => {
        const otp = await this.totpGenerate.generateCode(token.secret);
        await this.email.sendCode({
          to: currentUser.email,
          code: otp,
          expiresInMinutes: Math.max(1, Math.ceil(remainingTtl / 60_000)),
        });
      })
      .catch(async () => this.clearCooldown(cooldownKey))
      .finally(() => this.pendingResetEmails.delete(emailTask));
    this.pendingResetEmails.add(emailTask);
  }

  async confirmPasswordReset(input: unknown): Promise<void> {
    const dto = ConfirmPasswordResetDto.fromInput(input);
    const token = this.tokens.readToken(
      dto.verificationToken,
      'password-reset',
    );
    const user = token.user as {
      userId: string;
    };
    const ttlMilliseconds = token.exp * 1000 - Date.now();
    if (ttlMilliseconds <= 0)
      throw new GoneException('Verification has expired', {
        errorCode: ErrorCode.TOKEN_EXPIRED,
      });

    const attemptKey = `auth:password-reset:attempts:${token.jti}`;
    try {
      const attempts = Number((await this.redis.get(attemptKey)) ?? 0);
      if (!Number.isSafeInteger(attempts) || attempts < 0)
        throw new Error('Invalid OTP attempt counter');
      if (attempts >= MAX_PASSWORD_RESET_OTP_ATTEMPTS)
        throw this.passwordResetAttemptsExceeded();
      if (await this.redis.exists(`auth:password-reset:used:${token.jti}`))
        throw new ConflictException('Verification has already been used', {
          errorCode: ErrorCode.VERIFICATION_TOKEN_USED,
        });
    } catch (error) {
      if (error instanceof HttpException) throw error;
      throw new ServiceUnavailableException(
        'Verification provider is unavailable',
        { errorCode: ErrorCode.AUTH_PROVIDER_UNAVAILABLE },
      );
    }

    let valid = false;
    try {
      valid = await this.totpVerify.verifyCode(dto.otp, token.secret, [
        Math.max(0, token.exp - token.iat),
        0,
      ]);
    } catch {
      valid = false;
    }
    if (!valid) {
      let attempts: number;
      try {
        attempts = await this.redis.incrementWithExpiry(
          attemptKey,
          ttlMilliseconds,
        );
      } catch {
        throw new ServiceUnavailableException(
          'Verification provider is unavailable',
          { errorCode: ErrorCode.AUTH_PROVIDER_UNAVAILABLE },
        );
      }
      if (attempts >= MAX_PASSWORD_RESET_OTP_ATTEMPTS)
        throw this.passwordResetAttemptsExceeded();
      throw new UnauthorizedException('Invalid verification code', {
        errorCode: ErrorCode.INVALID_OTP,
      });
    }

    const passwordHash = await this.password.hashPassword(dto.newPassword);
    let consumed: boolean;
    try {
      const secretFingerprint = createHash('sha256')
        .update(token.secret, 'utf8')
        .digest('hex');
      consumed = await this.redis.consumeOnce(
        `auth:password-reset:used:${token.jti}`,
        ttlMilliseconds,
      );
      if (consumed)
        consumed = await this.redis.consumeOnce(
          `auth:password-reset:verified-secret:${secretFingerprint}`,
          ttlMilliseconds,
        );
    } catch {
      throw new ServiceUnavailableException(
        'Verification provider is unavailable',
        { errorCode: ErrorCode.AUTH_PROVIDER_UNAVAILABLE },
      );
    }
    if (!consumed)
      throw new ConflictException('Verification has already been used', {
        errorCode: ErrorCode.VERIFICATION_TOKEN_USED,
      });

    const updated = await this.repository.updatePasswordAndRevokeSessions({
      userId: user.userId,
      passwordHash,
    });
    if (!updated)
      throw new ConflictException('Verification has already been used', {
        errorCode: ErrorCode.VERIFICATION_TOKEN_USED,
      });
  }

  async onApplicationShutdown(): Promise<void> {
    await Promise.allSettled(this.pendingResetEmails);
  }

  private async clearCooldown(key: string): Promise<void> {
    try {
      await this.redis.delete(key);
    } catch {
      // Keep reset delivery behavior independent from the email provider result.
    }
  }

  private passwordResetAttemptsExceeded(): HttpException {
    return new HttpException(
      'Too many verification attempts',
      HttpStatus.TOO_MANY_REQUESTS,
      {
        errorCode: ErrorCode.OTP_ATTEMPTS_EXCEEDED,
      },
    );
  }
}
