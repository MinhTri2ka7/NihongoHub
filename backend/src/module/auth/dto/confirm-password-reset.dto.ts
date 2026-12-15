import { BadRequestException } from '@nestjs/common';
import { ErrorCode } from '../../../common/errors/error-code.js';

export class ConfirmPasswordResetDto {
  verificationToken: string;
  otp: string;
  newPassword: string;

  static fromInput(input: unknown): ConfirmPasswordResetDto {
    const invalid = () =>
      new BadRequestException('Invalid password reset data', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    if (!input || typeof input !== 'object' || Array.isArray(input))
      throw invalid();
    const value = input as Record<string, unknown>;
    if (
      Object.keys(value).length !== 3 ||
      typeof value.verificationToken !== 'string' ||
      !value.verificationToken.length ||
      value.verificationToken.length > 8192 ||
      typeof value.otp !== 'string' ||
      !/^\d{6}$/.test(value.otp) ||
      typeof value.newPassword !== 'string' ||
      [...value.newPassword].length < 8 ||
      [...value.newPassword].length > 128 ||
      Buffer.byteLength(value.newPassword, 'utf8') > 1024
    )
      throw invalid();
    return Object.assign(new ConfirmPasswordResetDto(), {
      verificationToken: value.verificationToken,
      otp: value.otp,
      newPassword: value.newPassword,
    });
  }
}
