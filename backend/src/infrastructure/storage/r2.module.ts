import { Module } from '@nestjs/common';
import { S3Client } from '@aws-sdk/client-s3';
import { envConfig } from '../../config/env.config.js';
import { R2_CLIENT } from './r2.tokens.js';
import { R2StoreService } from './r2-store.service.js';

@Module({
  providers: [
    {
      provide: R2_CLIENT,
      useFactory: (): S3Client | undefined => {
        const settings = envConfig.r2;
        if (!settings.enabled) {
          return undefined;
        }
        if (
          !settings.bucket.trim() ||
          !settings.region.trim() ||
          !settings.endpoint ||
          !settings.credentials?.accessKeyId ||
          !settings.credentials.secretAccessKey ||
          !Number.isFinite(settings.timeoutMs) ||
          settings.timeoutMs <= 0
        ) {
          throw new Error(
            'R2 requires endpoint, bucket, credentials and positive timeout',
          );
        }
        return new S3Client({
          region: settings.region,
          endpoint: settings.endpoint,
          forcePathStyle: settings.forcePathStyle,
          credentials: settings.credentials,
          maxAttempts: 3,
          // Presigned PUT has no body yet; do not bind an empty-body CRC32 checksum.
          requestChecksumCalculation: 'WHEN_REQUIRED',
          requestHandler: {
            connectionTimeout: settings.timeoutMs,
            // Operations carry their own deadline; file bodies may stream for hours.
            requestTimeout: 0,
          },
        });
      },
    },
    R2StoreService,
  ],
  exports: [R2StoreService, R2_CLIENT],
})
export class R2Module {}
