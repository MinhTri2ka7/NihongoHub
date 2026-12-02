import { BadRequestException } from '@nestjs/common';
import { ErrorCode } from '../../../common/errors/error-code.js';

export class VerifyRegistrationDto {
  verificationToken: string;
  otp: string;

  static fromInput(input: unknown): VerifyRegistrationDto {
    const invalid = () =>
      new BadRequestException('Invalid verification data', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    if (!input || typeof input !== 'object' || Array.isArray(input))
      throw invalid();
    const value = input as Record<string, unknown>;
    if (
      Object.keys(value).length !== 2 ||
      typeof value.verificationToken !== 'string' ||
      value.verificationToken.length > 8192 ||
      typeof value.otp !== 'string' ||
      !/^\d{6}$/.test(value.otp)
    )
      throw invalid();
    return Object.assign(new VerifyRegistrationDto(), {
      verificationToken: value.verificationToken,
      otp: value.otp,
    });
  }
}
