import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { argon2id, hash, verify } from 'argon2';
import { ErrorCode } from '../../common/errors/error-code.js';

@Injectable()
export class AuthPasswordService {
  async hashPassword(password: string): Promise<string> {
    this.validateNewPassword(password);
    try {
      return await hash(password, {
        type: argon2id,
        version: 0x13,
        memoryCost: 65536,
        timeCost: 3,
        parallelism: 1,
        hashLength: 32,
      });
    } catch {
      throw this.hashingError();
    }
  }

  async verifyPassword(
    passwordHash: string,
    password: string,
  ): Promise<boolean> {
    this.validatePassword(password);
    if (
      typeof passwordHash !== 'string' ||
      passwordHash.length > 512 ||
      !passwordHash.startsWith('$argon2id$v=19$')
    ) {
      throw this.hashingError();
    }
    try {
      return await verify(passwordHash, password);
    } catch {
      // Native errors must not carry credential data into the exception pipeline.
      throw this.hashingError();
    }
  }

  private validatePassword(password: string): void {
    if (
      typeof password !== 'string' ||
      !password.length ||
      Buffer.byteLength(password, 'utf8') > 1024
    ) {
      throw new TypeError('Password must contain 1 to 1024 UTF-8 bytes');
    }
  }

  private validateNewPassword(password: string): void {
    this.validatePassword(password);
    if ([...password].length < 8)
      throw new TypeError('Password must contain at least 8 characters');
  }

  private hashingError(): InternalServerErrorException {
    return new InternalServerErrorException('Internal Server Error', {
      errorCode: ErrorCode.INTERNAL_SERVER_ERROR,
    });
  }
}
