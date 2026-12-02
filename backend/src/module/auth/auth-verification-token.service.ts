import { Injectable, UnauthorizedException } from '@nestjs/common';
import {
  createCipheriv,
  createDecipheriv,
  createSecretKey,
  randomBytes,
  randomUUID,
} from 'node:crypto';
import { envConfig } from '../../config/env.config.js';
import { ErrorCode } from '../../common/errors/error-code.js';
import { VerificationTokenDto } from './dto/verification-token.dto.js';
import type {
  VerificationInput,
  VerificationPurpose,
} from './dto/verification-token.dto.js';

@Injectable()
export class AuthVerificationTokenService {
  private readonly key;
  private readonly keyId = envConfig.auth.emailVerificationKeyId;
  private readonly ttl = envConfig.auth.verificationTokenTtlSeconds;

  constructor() {
    if (!envConfig.auth.emailVerificationKey) {
      throw new Error('Auth verification encryption key is not configured');
    }
    this.key = createSecretKey(
      Buffer.from(envConfig.auth.emailVerificationKey, 'hex'),
    );
  }

  issueToken(input: VerificationInput): {
    verificationToken: string;
    expiresIn: number;
  } {
    if (
      !input ||
      typeof input !== 'object' ||
      Array.isArray(input) ||
      Object.keys(input).length !== 3 ||
      !['purpose', 'user', 'secret'].every((key) => Object.hasOwn(input, key))
    ) {
      throw new UnauthorizedException('Invalid token', {
        errorCode: ErrorCode.INVALID_TOKEN,
      });
    }
    const iat = Math.floor(Date.now() / 1000);
    const payload = VerificationTokenDto.fromPayload(
      {
        ...input,
        version: 1,
        jti: randomUUID(),
        iat,
        exp: iat + this.ttl,
      },
      input.purpose,
      this.ttl,
    );
    const nonce = randomBytes(12);
    const cipher = createCipheriv('aes-256-gcm', this.key, nonce);
    cipher.setAAD(this.additionalData());
    const ciphertext = Buffer.concat([
      cipher.update(JSON.stringify(payload), 'utf8'),
      cipher.final(),
    ]);
    return {
      verificationToken: [
        'v1',
        this.keyId,
        nonce.toString('base64url'),
        ciphertext.toString('base64url'),
        cipher.getAuthTag().toString('base64url'),
      ].join('.'),
      expiresIn: this.ttl,
    };
  }

  readToken(
    token: unknown,
    purpose: VerificationPurpose,
  ): VerificationTokenDto {
    const invalid = () =>
      new UnauthorizedException('Invalid token', {
        errorCode: ErrorCode.INVALID_TOKEN,
      });
    if (typeof token !== 'string' || token.length > 8192) throw invalid();
    const [version, keyId, nonce, ciphertext, tag, extra] = token.split('.');
    if (
      version !== 'v1' ||
      keyId !== this.keyId ||
      extra !== undefined ||
      !nonce ||
      !ciphertext ||
      !tag
    ) {
      throw invalid();
    }
    const encoded = [nonce, ciphertext, tag];
    const decoded = encoded.map((value) => Buffer.from(value, 'base64url'));
    if (
      encoded.some(
        (value, index) => decoded[index].toString('base64url') !== value,
      ) ||
      decoded[0].length !== 12 ||
      decoded[1].length > 4096 ||
      decoded[2].length !== 16
    ) {
      throw invalid();
    }
    let payload: unknown;
    try {
      const decipher = createDecipheriv('aes-256-gcm', this.key, decoded[0], {
        authTagLength: 16,
      });
      decipher.setAAD(this.additionalData());
      decipher.setAuthTag(decoded[2]);
      // Do not parse or use plaintext until final() authenticates the whole token.
      const plaintext = Buffer.concat([
        decipher.update(decoded[1]),
        decipher.final(),
      ]);
      payload = JSON.parse(plaintext.toString('utf8'));
    } catch {
      throw invalid();
    }
    return VerificationTokenDto.fromPayload(payload, purpose, this.ttl);
  }

  private additionalData(): Buffer {
    return Buffer.from(`nihongo:auth:verification:v1:${this.keyId}`, 'utf8');
  }
}
