import {
  Inject,
  Injectable,
  ServiceUnavailableException,
} from '@nestjs/common';
import { envConfig } from '../../../config/env.config.js';
import { ErrorCode } from '../../../common/errors/error-code.js';
import type {
  EmailSender,
  EmailSendResult,
  RenderedEmail,
} from '../interfaces/email.interface.js';
import { RESEND_CLIENT } from './email.tokens.js';
import type { ResendClient } from './email.tokens.js';

@Injectable()
export class ResendEmailSender implements EmailSender {
  constructor(
    @Inject(RESEND_CLIENT)
    private readonly resend: ResendClient | undefined,
  ) {}

  async send(message: RenderedEmail): Promise<EmailSendResult> {
    if (!this.resend) throw this.unavailable();
    try {
      const { data, error } = await this.resend.emails.send(
        {
          from: envConfig.email.from,
          to: message.to,
          subject: message.subject,
          html: message.html,
          text: message.text,
        },
        { signal: AbortSignal.timeout(envConfig.email.timeoutMs) },
      );
      if (error || !data?.id) throw this.unavailable();
      return { messageId: data.id };
    } catch {
      throw this.unavailable();
    }
  }

  private unavailable(): ServiceUnavailableException {
    return new ServiceUnavailableException('Email delivery is unavailable', {
      errorCode: ErrorCode.EMAIL_UNAVAILABLE,
    });
  }
}
