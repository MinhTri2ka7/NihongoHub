import { BadRequestException } from '@nestjs/common';
import { isEmail } from 'class-validator';
import { ErrorCode } from '../../../common/errors/error-code.js';

export class RegisterDto {
  email: string;
  password: string;

  static fromInput(input: unknown): RegisterDto {
    const invalid = () =>
      new BadRequestException('Invalid registration data', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    if (!input || typeof input !== 'object' || Array.isArray(input))
      throw invalid();
    const value = input as Record<string, unknown>;
    if (
      Object.keys(value).length !== 2 ||
      typeof value.email !== 'string' ||
      typeof value.password !== 'string'
    )
      throw invalid();
    const email = value.email.trim().toLowerCase();
    if (
      email.length > 254 ||
      !isEmail(email) ||
      /[\r\n]/.test(email) ||
      !value.password.length ||
      [...value.password].length < 8 ||
      [...value.password].length > 128 ||
      Buffer.byteLength(value.password, 'utf8') > 1024
    )
      throw invalid();
    return Object.assign(new RegisterDto(), {
      email,
      password: value.password,
    });
  }
}
