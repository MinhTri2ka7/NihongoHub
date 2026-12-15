import { Test } from '@nestjs/testing';
import type { TestingModule } from '@nestjs/testing';
import { Logger, ServiceUnavailableException } from '@nestjs/common';
import { HeadBucketCommand, S3Client } from '@aws-sdk/client-s3';
import { envConfig } from '../../../../src/config/env.config.js';
import { ErrorCode } from '../../../../src/common/errors/error-code.js';
import { R2Module } from '../../../../src/infrastructure/storage/r2.module.js';
import { R2StoreService } from '../../../../src/infrastructure/storage/r2-store.service.js';
import { R2_CLIENT } from '../../../../src/infrastructure/storage/r2.tokens.js';

describe('R2Module', () => {
  const originalSettings = envConfig.r2;
  let module: TestingModule | undefined;

  beforeEach(() => {
    envConfig.r2 = {
      enabled: true,
      bucket: 'test-bucket',
      region: 'auto',
      endpoint: 'https://example.r2.cloudflarestorage.com',
      forcePathStyle: false,
      timeoutMs: 1000,
      credentials: {
        accessKeyId: 'test-only-key',
        secretAccessKey: 'test-only-secret',
      },
    };
    vi.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  });

  afterEach(async () => {
    await module?.close();
    module = undefined;
    envConfig.r2 = originalSettings;
    vi.restoreAllMocks();
  });

  it('connects to the configured bucket at startup and closes the client', async () => {
    const send = vi
      .spyOn(S3Client.prototype, 'send')
      .mockResolvedValue(undefined);
    const destroy = vi.spyOn(S3Client.prototype, 'destroy');
    module = await Test.createTestingModule({ imports: [R2Module] }).compile();
    await module.init();
    const client = module.get<S3Client>(R2_CLIENT);
    expect(await client.config.region()).toBe('auto');
    expect(await client.config.credentials()).toMatchObject(
      envConfig.r2.credentials!,
    );
    expect(client.config.forcePathStyle).toBe(false);
    expect(await client.config.requestChecksumCalculation()).toBe(
      'WHEN_REQUIRED',
    );
    expect(send).toHaveBeenCalledWith(expect.any(HeadBucketCommand), {
      abortSignal: expect.any(AbortSignal),
    });
    expect((send.mock.calls[0][0] as HeadBucketCommand).input).toEqual({
      Bucket: 'test-bucket',
    });
    await module.close();
    module = undefined;
    expect(destroy).toHaveBeenCalledOnce();
  });

  it('does not create a client or contact R2 when disabled', async () => {
    envConfig.r2.enabled = false;
    const send = vi.spyOn(S3Client.prototype, 'send');
    module = await Test.createTestingModule({ imports: [R2Module] }).compile();
    await module.init();
    expect(module.get(R2_CLIENT)).toBeUndefined();
    await expect(module.get(R2StoreService).ping()).rejects.toMatchObject({
      errorCode: ErrorCode.STORAGE_UNAVAILABLE,
    });
    expect(send).not.toHaveBeenCalled();
  });

  it('fails startup with a safe error when the bucket cannot be reached', async () => {
    vi.spyOn(S3Client.prototype, 'send').mockRejectedValue(
      new Error('private-key-and-endpoint'),
    );
    module = await Test.createTestingModule({ imports: [R2Module] }).compile();
    await expect(module.init()).rejects.toMatchObject({
      message: 'Unable to connect to R2 storage',
      errorCode: ErrorCode.STORAGE_UNAVAILABLE,
    });
    await expect(module.get(R2StoreService).ping()).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });

  it.each([
    { bucket: '' },
    { endpoint: undefined },
    { credentials: undefined },
    { timeoutMs: 0 },
    { timeoutMs: Number.NaN },
  ])(
    'rejects incomplete configuration without contacting R2 (%j)',
    async (settings) => {
      Object.assign(envConfig.r2, settings);
      const send = vi.spyOn(S3Client.prototype, 'send');
      await expect(
        Test.createTestingModule({ imports: [R2Module] }).compile(),
      ).rejects.toThrow(
        'R2 requires endpoint, bucket, credentials and positive timeout',
      );
      expect(send).not.toHaveBeenCalled();
    },
  );
});
