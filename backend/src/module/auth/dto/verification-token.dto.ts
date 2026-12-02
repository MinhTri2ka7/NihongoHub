import { GoneException, UnauthorizedException } from '@nestjs/common';
import { isEmail, isUUID } from 'class-validator';
import { ErrorCode } from '../../../common/errors/error-code.js';
import { GenerateTotpDto } from '../../../common/verifications/dto/generate-totp.dto.js';

type RegisterUser = { email: string; passwordHash: string };
type ResetUser = { userId: string; email: string; credentialVersion: number };

export type VerificationInput =
  | { purpose: 'register'; user: RegisterUser; secret: string }
  | { purpose: 'password-reset'; user: ResetUser; secret: string };

export type VerificationPurpose = VerificationInput['purpose'];

function hasKeys(
  value: unknown,
  keys: string[],
): value is Record<string, unknown> {
  return (
    value !== null &&
    typeof value === 'object' &&
    !Array.isArray(value) &&
    Object.keys(value).length === keys.length &&
    keys.every((key) => Object.hasOwn(value, key))
  );
}

export class VerificationTokenDto {
  version: 1;
  jti: string;
  purpose: VerificationPurpose;
  user: RegisterUser | ResetUser;
  secret: string;
  iat: number;
  exp: number;

  static fromPayload(
    value: unknown,
    purpose: VerificationPurpose,
    maxTtlSeconds: number,
  ): VerificationTokenDto {
    const invalid = () =>
      new UnauthorizedException('Invalid token', {
        errorCode: ErrorCode.INVALID_TOKEN,
      });
    const now = Math.floor(Date.now() / 1000);
    if (
      !hasKeys(value, [
        'version',
        'jti',
        'purpose',
        'user',
        'secret',
        'iat',
        'exp',
      ]) ||
      !['register', 'password-reset'].includes(purpose) ||
      value.version !== 1 ||
      value.purpose !== purpose ||
      typeof value.jti !== 'string' ||
      !isUUID(value.jti, '4') ||
      typeof value.iat !== 'number' ||
      !Number.isSafeInteger(value.iat) ||
      value.iat < 0 ||
      value.iat > now ||
      typeof value.exp !== 'number' ||
      !Number.isSafeInteger(value.exp) ||
      value.exp <= value.iat ||
      value.exp - value.iat > maxTtlSeconds ||
      typeof value.secret !== 'string'
    ) {
      throw invalid();
    }
    try {
      if (GenerateTotpDto.fromSecret(value.secret).secret !== value.secret) {
        throw invalid();
      }
    } catch {
      throw invalid();
    }

    const user = value.user;
    const keys =
      purpose === 'register'
        ? ['email', 'passwordHash']
        : ['userId', 'email', 'credentialVersion'];
    if (
      !hasKeys(user, keys) ||
      typeof user.email !== 'string' ||
      user.email.length > 254 ||
      user.email !== user.email.trim().toLowerCase() ||
      !isEmail(user.email)
    ) {
      throw invalid();
    }
    if (purpose === 'register') {
      if (
        typeof user.passwordHash !== 'string' ||
        !/^\$argon2id\$v=19\$m=\d{1,7},t=\d{1,3},p=\d{1,3}\$[A-Za-z0-9+/]{8,128}\$[A-Za-z0-9+/]{16,128}$/.test(
          user.passwordHash,
        )
      ) {
        throw invalid();
      }
    } else if (
      typeof user.userId !== 'string' ||
      !isUUID(user.userId) ||
      typeof user.credentialVersion !== 'number' ||
      !Number.isSafeInteger(user.credentialVersion) ||
      user.credentialVersion < 0
    ) {
      throw invalid();
    }
    if (value.exp <= now) {
      throw new GoneException('Verification has expired', {
        errorCode: ErrorCode.TOKEN_EXPIRED,
      });
    }
    return Object.assign(new VerificationTokenDto(), {
      version: 1 as const,
      jti: value.jti,
      purpose,
      user: { ...user },
      secret: value.secret,
      iat: value.iat,
      exp: value.exp,
    });
  }
}
