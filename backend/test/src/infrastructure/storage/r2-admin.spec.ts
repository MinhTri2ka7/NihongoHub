import { ServiceUnavailableException } from '@nestjs/common';
import { describe, expect, it, vi } from 'vitest';
import { R2StoreService } from '../../../../src/infrastructure/storage/r2-store.service.js';
import { S3Client } from '@aws-sdk/client-s3';
import { envConfig } from '../../../../src/config/env.config.js';

describe('R2 admin operations', () => {
  it('signs Content-Type without an empty-body checksum for browser PUT uploads', async () => {
    const bucket = envConfig.r2.bucket;
    envConfig.r2.bucket = 'fixture';
    const client = new S3Client({
      region: 'auto',
      endpoint: 'https://example.invalid',
      credentials: {
        accessKeyId: 'fixture-key',
        secretAccessKey: 'fixture-secret',
      },
      requestChecksumCalculation: 'WHEN_REQUIRED',
    });
    try {
      const url = new URL(
        await new R2StoreService(client).createUploadUrl(
          'market/uploads/fixture.png',
          'image/png',
        ),
      );
      expect(url.searchParams.get('X-Amz-SignedHeaders')).toContain(
        'content-type',
      );
      expect(url.searchParams.has('x-amz-checksum-crc32')).toBe(false);
      expect(url.searchParams.get('X-Amz-Expires')).toBe('120');
    } finally {
      envConfig.r2.bucket = bucket;
      client.destroy();
    }
  });
  it('writes final snapshots only if absent, and treats an existing immutable object as idempotent', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce({ $metadata: { httpStatusCode: 412 } });
    const service = new R2StoreService({ send } as never);
    await service.putObject(
      'market/images/final',
      Buffer.from('image'),
      'image/jpeg',
    );
    await service.putObject(
      'market/images/final',
      Buffer.from('image'),
      'image/jpeg',
    );
    expect(send.mock.calls[0][0].input).toMatchObject({
      Key: 'market/images/final',
      IfNoneMatch: '*',
      ContentType: 'image/jpeg',
    });
  });
  it('only treats HEAD 404 as missing, preserving permission/storage failures', async () => {
    const send = vi
      .fn()
      .mockRejectedValueOnce({ $metadata: { httpStatusCode: 404 } })
      .mockRejectedValueOnce({
        $metadata: { httpStatusCode: 403 },
        secret: 'private',
      });
    const service = new R2StoreService({ send } as never);
    expect(await service.headObject('key')).toBeUndefined();
    await expect(service.headObject('key')).rejects.toBeInstanceOf(
      ServiceUnavailableException,
    );
  });
});
