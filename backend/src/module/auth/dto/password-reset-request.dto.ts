import { BadRequestException } from '@nestjs/common';
import { isEmail } from 'class-validator';
import { ErrorCode } from '../../../common/errors/error-code.js';

export class PasswordResetRequestDto {
  email: string;

  static fromInput(input: unknown): PasswordResetRequestDto {
    const invalid = () =>
      new BadRequestException('Invalid password reset data', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    if (!input || typeof input !== 'object' || Array.isArray(input))
      throw invalid();
    const value = input as Record<string, unknown>;
    if (Object.keys(value).length !== 1 || typeof value.email !== 'string')
      throw invalid();
    const email = value.email.trim().toLowerCase();
    if (email.length > 254 || !isEmail(email) || /[\r\n]/.test(email))
      throw invalid();
    return Object.assign(new PasswordResetRequestDto(), { email });
  }
}
