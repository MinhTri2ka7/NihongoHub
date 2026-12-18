import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import { ServiceUnavailableException } from '@nestjs/common';
import { envConfig } from '../../../../../src/config/env.config.js';
import { ErrorCode } from '../../../../../src/common/errors/error-code.js';
import { EmailModule } from '../../../../../src/infrastructure/email/email.module.js';
import { EmailService } from '../../../../../src/infrastructure/email/email.service.js';
import { RESEND_CLIENT } from '../../../../../src/infrastructure/email/nodemailer/email.tokens.js';
import type { ResendClient } from '../../../../../src/infrastructure/email/nodemailer/email.tokens.js';

describe('Resend email infrastructure', () => {
  const original = envConfig.email;
  const send = vi.fn().mockResolvedValue({
    data: { id: 'test-message' },
    error: null,
  });
  let module: TestingModule | undefined;

  beforeEach(() => {
    send.mockReset().mockResolvedValue({
      data: { id: 'test-message' },
      error: null,
    });
    envConfig.email = {
      enabled: true,
      apiKey: 're_test-key',
      from: 'Test Team <sender@example.com>',
      timeoutMs: 1000,
    };
  });

  afterEach(async () => {
    await module?.close();
    module = undefined;
    envConfig.email = original;
  });

  async function createModule(
    client: ResendClient | null = {
      emails: { send },
    } as unknown as ResendClient,
  ) {
    const builder = Test.createTestingModule({ imports: [EmailModule] });
    if (client !== null)
      builder.overrideProvider(RESEND_CLIENT).useValue(client);
    module = await builder.compile();
    await module.init();
    return module.get(EmailService);
  }

  it('wires Nest DI, renders HBS and sends only on demand with a timeout', async () => {
    const email = await createModule();
    expect(send).not.toHaveBeenCalled();
    await expect(
      email.sendVerifyEmailCode({
        to: 'learner@example.com',
        code: '012345',
        expiresInMinutes: 5,
      }),
    ).resolves.toEqual({ messageId: 'test-message' });
    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({
        from: 'Test Team <sender@example.com>',
        to: 'learner@example.com',
        html: expect.stringContaining('012345'),
      }),
      { signal: expect.any(AbortSignal) },
    );
  });

  it('does not create a client when disabled and does not pretend to send', async () => {
    envConfig.email = { ...envConfig.email, enabled: false };
    const email = await createModule(null);
    await expect(
      email.sendCode({
        to: 'learner@example.com',
        code: '012345',
        expiresInMinutes: 5,
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(send).not.toHaveBeenCalled();
  });

  it.each([
    { data: null, error: { message: 'rejected' } },
    { data: null, error: null },
  ])('rejects incomplete acceptance and sanitizes failures', async (result) => {
    send.mockResolvedValueOnce(result);
    const email = await createModule();
    await expect(
      email.sendCode({
        to: 'learner@example.com',
        code: '012345',
        expiresInMinutes: 5,
      }),
    ).rejects.toMatchObject({
      options: { errorCode: ErrorCode.EMAIL_UNAVAILABLE },
    });
  });

  it('does not expose Resend errors containing credentials or message contents', async () => {
    send.mockRejectedValueOnce(new Error('private-key-and-code'));
    const email = await createModule();
    const result = email.sendCode({
      to: 'learner@example.com',
      code: '012345',
      expiresInMinutes: 5,
    });
    await expect(result).rejects.toThrow('Email delivery is unavailable');
    await expect(result).rejects.not.toThrow('private-key-and-code');
  });

  it('sets a deadline for an outstanding Resend request', async () => {
    envConfig.email = { ...envConfig.email, timeoutMs: 20 };
    send.mockImplementationOnce(
      (_message: unknown, options: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          options.signal.addEventListener(
            'abort',
            () => reject(new Error('private-timeout')),
            { once: true },
          );
        }),
    );
    const email = await createModule();
    await expect(
      email.sendCode({
        to: 'learner@example.com',
        code: '012345',
        expiresInMinutes: 5,
      }),
    ).rejects.toThrow('Email delivery is unavailable');
  });
});
