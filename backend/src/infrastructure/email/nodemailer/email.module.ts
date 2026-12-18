import { Module } from '@nestjs/common';
import { Resend } from 'resend';
import { envConfig } from '../../../config/env.config.js';
import { EMAIL_SENDER } from '../interfaces/email.interface.js';
import { ResendEmailSender } from './sendmail.service.js';
import { RESEND_CLIENT } from './email.tokens.js';
import type { ResendClient } from './email.tokens.js';

@Module({
  providers: [
    {
      provide: RESEND_CLIENT,
      useFactory: (): ResendClient | undefined => {
        const settings = envConfig.email;
        if (!settings.enabled) return undefined;
        return new Resend(settings.apiKey);
      },
    },
    ResendEmailSender,
    { provide: EMAIL_SENDER, useExisting: ResendEmailSender },
  ],
  exports: [EMAIL_SENDER],
})
export class ResendEmailModule {}
