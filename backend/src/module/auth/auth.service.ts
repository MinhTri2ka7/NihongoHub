import {
  ConflictException,
  GoneException,
  HttpException,
  HttpStatus,
  Injectable,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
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

@Injectable()
export class AuthService {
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
    try {
      if (await this.redis.exists(`auth:otp:used:${token.jti}`))
        throw new ConflictException('Verification token was already used', {
          errorCode: ErrorCode.VERIFICATION_TOKEN_USED,
        });
      allowed = await this.redis.consumeOnce(
        `auth:otp:send:${token.jti}`,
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
      consumed = await this.redis.consumeOnce(
        `auth:otp:used:${token.jti}`,
        ttlMilliseconds,
      );
    } catch {
      throw new ServiceUnavailableException(
        'Verification provider is unavailable',
        { errorCode: ErrorCode.AUTH_PROVIDER_UNAVAILABLE },
      );
    }
    if (!consumed)
      throw new ConflictException('Verification token was already used', {
        errorCode: ErrorCode.VERIFICATION_TOKEN_USED,
      });
    const user = token.user as { email: string; passwordHash: string };
    const userId = await this.repository.createUser(
      user.email,
      user.passwordHash,
    );
    return this.sessions.createSessionForUser(userId);
  }
}
