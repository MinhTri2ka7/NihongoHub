import { BadRequestException } from '@nestjs/common';
import { ErrorCode } from '../../../common/errors/error-code.js';

export class SendRegistrationCodeDto {
  verificationToken: string;

  static fromInput(input: unknown): SendRegistrationCodeDto {
    if (
      !input ||
      typeof input !== 'object' ||
      Array.isArray(input) ||
      Object.keys(input).length !== 1 ||
      typeof (input as Record<string, unknown>).verificationToken !==
        'string' ||
      !(input as Record<string, string>).verificationToken.length ||
      (input as Record<string, string>).verificationToken.length > 8192
    ) {
      throw new BadRequestException('Invalid registration data', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    }
    return Object.assign(new SendRegistrationCodeDto(), {
      verificationToken: (input as Record<string, string>).verificationToken,
    });
  }
}
