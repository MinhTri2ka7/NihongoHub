import {
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from '@nestjs/common';
import type { OnApplicationShutdown, OnModuleInit } from '@nestjs/common';
import {
  GetObjectCommand,
  HeadBucketCommand,
  HeadObjectCommand,
  PutObjectCommand,
  DeleteObjectCommand,
  NoSuchKey,
  S3Client,
  CreateMultipartUploadCommand,
  UploadPartCommand,
  ListPartsCommand,
  CompleteMultipartUploadCommand,
  AbortMultipartUploadCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { envConfig } from '../../config/env.config.js';
import { ErrorCode } from '../../common/errors/error-code.js';
import { R2_CLIENT } from './r2.tokens.js';

@Injectable()
export class R2StoreService implements OnModuleInit, OnApplicationShutdown {
  private readonly logger = new Logger(R2StoreService.name);
  private readonly settings = envConfig.r2;

  constructor(
    @Inject(R2_CLIENT) private readonly client: S3Client | undefined,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.client) {
      return;
    }
    await this.ping();
    this.logger.log('R2 storage connection established');
  }

  async ping(): Promise<void> {
    if (!this.client) {
      throw new ServiceUnavailableException('R2 storage is disabled', {
        errorCode: ErrorCode.STORAGE_UNAVAILABLE,
      });
    }
    try {
      await this.client.send(
        new HeadBucketCommand({ Bucket: this.settings.bucket }),
        { abortSignal: AbortSignal.timeout(this.settings.timeoutMs) },
      );
    } catch {
      // SDK errors may contain credentials, endpoints or other private details.
      throw new ServiceUnavailableException('Unable to connect to R2 storage', {
        errorCode: ErrorCode.STORAGE_UNAVAILABLE,
      });
    }
  }

  async getObject(key: string) {
    if (!this.client) {
      throw new ServiceUnavailableException('R2 storage is disabled', {
        errorCode: ErrorCode.STORAGE_UNAVAILABLE,
      });
    }
    try {
      return await this.client.send(
        new GetObjectCommand({ Bucket: this.settings.bucket, Key: key }),
        { abortSignal: AbortSignal.timeout(this.settings.timeoutMs) },
      );
    } catch (error) {
      const statusCode =
        typeof error === 'object' && error !== null && '$metadata' in error
          ? (error.$metadata as { httpStatusCode?: number }).httpStatusCode
          : undefined;
      if (error instanceof NoSuchKey || statusCode === 404) {
        return undefined;
      }
      throw new ServiceUnavailableException('Unable to read R2 object', {
        errorCode: ErrorCode.STORAGE_UNAVAILABLE,
      });
    }
  }

  onApplicationShutdown(): void {
    this.client?.destroy();
  }

  async createUploadUrl(key: string, contentType: string, expiresIn = 120) {
    if (!this.client) throw this.unavailable();
    try {
      return await getSignedUrl(
        this.client,
        new PutObjectCommand({
          Bucket: this.settings.bucket,
          Key: key,
          ContentType: contentType,
        }),
        { expiresIn, signableHeaders: new Set(['content-type']) },
      );
    } catch {
      throw this.unavailable();
    }
  }

  async headObject(key: string) {
    if (!this.client) throw this.unavailable();
    try {
      return await this.client.send(
        new HeadObjectCommand({ Bucket: this.settings.bucket, Key: key }),
        { abortSignal: AbortSignal.timeout(this.settings.timeoutMs) },
      );
    } catch (error) {
      const status = (error as { $metadata?: { httpStatusCode?: number } })
        ?.$metadata?.httpStatusCode;
      if (status === 404) return undefined;
      throw this.unavailable();
    }
  }

  async putObject(key: string, body: Buffer, contentType: string) {
    if (!this.client) throw this.unavailable();
    try {
      await this.client.send(
        new PutObjectCommand({
          Bucket: this.settings.bucket,
          Key: key,
          Body: body,
          ContentType: contentType,
          IfNoneMatch: '*',
        }),
        { abortSignal: AbortSignal.timeout(this.settings.timeoutMs) },
      );
    } catch (error) {
      if (
        (error as { $metadata?: { httpStatusCode?: number } })?.$metadata
          ?.httpStatusCode === 412
      )
        return;
      throw this.unavailable();
    }
  }

  async deleteObject(key: string) {
    if (!this.client) throw this.unavailable();
    try {
      await this.client.send(
        new DeleteObjectCommand({ Bucket: this.settings.bucket, Key: key }),
        { abortSignal: AbortSignal.timeout(this.settings.timeoutMs) },
      );
    } catch {
      throw this.unavailable();
    }
  }

  private unavailable() {
    return new ServiceUnavailableException('R2 operation is unavailable', {
      errorCode: ErrorCode.STORAGE_UNAVAILABLE,
    });
  }

  async createMultipart(key: string, contentType: string, fileId: string) {
    if (!this.client) throw this.unavailable();
    try {
      const result = await this.client.send(
        new CreateMultipartUploadCommand({
          Bucket: this.settings.bucket,
          Key: key,
          ContentType: contentType,
          Metadata: { 'book-file-id': fileId },
        }),
        { abortSignal: AbortSignal.timeout(this.settings.timeoutMs) },
      );
      if (!result.UploadId) throw this.unavailable();
      return result.UploadId;
    } catch {
      throw this.unavailable();
    }
  }
  async createPartUrl(
    key: string,
    uploadId: string,
    partNumber: number,
    expiresIn: number,
  ) {
    if (!this.client) throw this.unavailable();
    try {
      return await getSignedUrl(
        this.client,
        new UploadPartCommand({
          Bucket: this.settings.bucket,
          Key: key,
          UploadId: uploadId,
          PartNumber: partNumber,
        }),
        { expiresIn },
      );
    } catch {
      throw this.unavailable();
    }
  }
  async listMultipartParts(key: string, uploadId: string) {
    if (!this.client) throw this.unavailable();
    const parts: { partNumber: number; sizeBytes: number; etag: string }[] = [];
    try {
      let marker: string | undefined;
      do {
        const result = await this.client.send(
          new ListPartsCommand({
            Bucket: this.settings.bucket,
            Key: key,
            UploadId: uploadId,
            PartNumberMarker: marker,
            MaxParts: 1000,
          }),
          { abortSignal: AbortSignal.timeout(this.settings.timeoutMs) },
        );
        for (const part of result.Parts ?? []) {
          if (!part.PartNumber || part.Size === undefined || !part.ETag)
            throw this.unavailable();
          parts.push({
            partNumber: part.PartNumber,
            sizeBytes: part.Size,
            etag: part.ETag,
          });
        }
        if (parts.length > 10000) throw this.unavailable();
        const next = result.IsTruncated
          ? result.NextPartNumberMarker
          : undefined;
        if (result.IsTruncated && (!next || next === marker))
          throw this.unavailable();
        marker = next;
      } while (marker);
      return parts.sort((a, b) => a.partNumber - b.partNumber);
    } catch (error) {
      if ((error as { name?: string }).name === 'NoSuchUpload')
        return undefined;
      throw this.unavailable();
    }
  }
  async completeMultipart(
    key: string,
    uploadId: string,
    parts: { partNumber: number; etag: string }[],
  ) {
    if (!this.client) throw this.unavailable();
    try {
      await this.client.send(
        new CompleteMultipartUploadCommand({
          Bucket: this.settings.bucket,
          Key: key,
          UploadId: uploadId,
          MultipartUpload: {
            Parts: parts.map((p) => ({
              PartNumber: p.partNumber,
              ETag: p.etag,
            })),
          },
        }),
        { abortSignal: AbortSignal.timeout(120_000) },
      );
    } catch (error) {
      if ((error as { name?: string }).name === 'NoSuchUpload') return;
      throw this.unavailable();
    }
  }
  async abortMultipart(key: string, uploadId: string) {
    if (!this.client) throw this.unavailable();
    try {
      await this.client.send(
        new AbortMultipartUploadCommand({
          Bucket: this.settings.bucket,
          Key: key,
          UploadId: uploadId,
        }),
        { abortSignal: AbortSignal.timeout(this.settings.timeoutMs) },
      );
    } catch (error) {
      if ((error as { name?: string }).name !== 'NoSuchUpload')
        throw this.unavailable();
    }
  }
  async getObjectRange(
    key: string,
    range: string | undefined,
    signal: AbortSignal,
  ) {
    if (!this.client) throw this.unavailable();
    const headersDeadline = new AbortController();
    const timer = setTimeout(
      () => headersDeadline.abort(),
      this.settings.timeoutMs,
    );
    try {
      return await this.client.send(
        new GetObjectCommand({
          Bucket: this.settings.bucket,
          Key: key,
          ...(range ? { Range: range } : {}),
        }),
        { abortSignal: AbortSignal.any([signal, headersDeadline.signal]) },
      );
    } catch (error) {
      if (
        (error as { $metadata?: { httpStatusCode?: number } }).$metadata
          ?.httpStatusCode === 404
      )
        return undefined;
      throw this.unavailable();
    } finally {
      clearTimeout(timer);
    }
  }
}
