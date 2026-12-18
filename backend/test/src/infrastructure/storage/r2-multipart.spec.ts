import { describe, expect, it, vi } from 'vitest';
import {
  S3Client,
  CreateMultipartUploadCommand,
  ListPartsCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import { R2StoreService } from '../../../../src/infrastructure/storage/r2-store.service.js';
import { envConfig } from '../../../../src/config/env.config.js';
describe('R2 multipart adapter', () => {
  it('signs a part-specific URL without embedding an empty body checksum', async () => {
    const previousBucket = envConfig.r2.bucket;
    envConfig.r2.bucket = 'fixture';
    const client = new S3Client({
      region: 'auto',
      endpoint: 'https://example.invalid',
      credentials: { accessKeyId: 'fixture', secretAccessKey: 'fixture' },
      requestChecksumCalculation: 'WHEN_REQUIRED',
    });
    try {
      const url = new URL(
        await new R2StoreService(client).createPartUrl(
          'book',
          'upload-id',
          2,
          900,
        ),
      );
      expect(url.searchParams.get('partNumber')).toBe('2');
      expect(url.searchParams.get('uploadId')).toBe('upload-id');
      expect(url.searchParams.get('X-Amz-Expires')).toBe('900');
      expect(url.searchParams.has('x-amz-checksum-crc32')).toBe(false);
    } finally {
      envConfig.r2.bucket = previousBucket;
      client.destroy();
    }
  });
  it('creates metadata-bound multipart and lists every page in stable part order', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce({ UploadId: 'upload' })
      .mockResolvedValueOnce({
        Parts: [{ PartNumber: 2, Size: 8, ETag: 'two' }],
        IsTruncated: true,
        NextPartNumberMarker: '2',
      })
      .mockResolvedValueOnce({
        Parts: [{ PartNumber: 1, Size: 32, ETag: 'one' }],
        IsTruncated: false,
      });
    const service = new R2StoreService({ send } as never);
    expect(
      await service.createMultipart('key', 'application/pdf', 'file'),
    ).toBe('upload');
    expect(send.mock.calls[0][0]).toBeInstanceOf(CreateMultipartUploadCommand);
    expect(send.mock.calls[0][0].input.Metadata).toEqual({
      'book-file-id': 'file',
    });
    expect(await service.listMultipartParts('key', 'upload')).toEqual([
      { partNumber: 1, sizeBytes: 32, etag: 'one' },
      { partNumber: 2, sizeBytes: 8, etag: 'two' },
    ]);
    expect(send.mock.calls[2][0].input.PartNumberMarker).toBe('2');
    expect(send.mock.calls[1][0]).toBeInstanceOf(ListPartsCommand);
  });
  it('treats missing multipart as recoverable and sends only authoritative completion parts', async () => {
    const send = vi
      .fn()
      .mockRejectedValueOnce({ name: 'NoSuchUpload' })
      .mockResolvedValueOnce({})
      .mockRejectedValueOnce({ name: 'NoSuchUpload' });
    const service = new R2StoreService({ send } as never);
    expect(await service.listMultipartParts('key', 'upload')).toBeUndefined();
    await service.completeMultipart('key', 'upload', [
      { partNumber: 1, etag: 'actual' },
    ]);
    expect(send.mock.calls[1][0]).toBeInstanceOf(
      CompleteMultipartUploadCommand,
    );
    expect(send.mock.calls[1][0].input.MultipartUpload.Parts).toEqual([
      { PartNumber: 1, ETag: 'actual' },
    ]);
    await service.abortMultipart('key', 'upload');
    expect(send.mock.calls[2][0]).toBeInstanceOf(AbortMultipartUploadCommand);
  });
  it('rejects a broken pagination marker rather than looping and redacts upstream failures', async () => {
    const send = vi
      .fn()
      .mockResolvedValueOnce({ IsTruncated: true, Parts: [] })
      .mockRejectedValueOnce(Error('secret-url'));
    const service = new R2StoreService({ send } as never);
    await expect(
      service.listMultipartParts('key', 'upload'),
    ).rejects.toMatchObject({ status: 503 });
    await expect(
      service.createMultipart('key', 'application/pdf', 'file'),
    ).rejects.toMatchObject({
      status: 503,
      message: 'R2 operation is unavailable',
    });
  });
  it('carries byte range and caller cancellation to upstream without a short body deadline', async () => {
    const send = vi.fn().mockResolvedValue({});
    const signal = new AbortController().signal;
    await new R2StoreService({ send } as never).getObjectRange(
      'key',
      'bytes=0-7',
      signal,
    );
    expect(send.mock.calls[0][0]).toBeInstanceOf(GetObjectCommand);
    expect(send.mock.calls[0][0].input.Range).toBe('bytes=0-7');
    expect(send.mock.calls[0][1].abortSignal.aborted).toBe(false);
  });
});
