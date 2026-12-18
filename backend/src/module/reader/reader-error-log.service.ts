import { Injectable, Logger } from '@nestjs/common';
import type { OnApplicationShutdown } from '@nestjs/common';
import { appendFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { envConfig } from '../../config/env.config.js';
import type { LlmFailureReason } from '../../infrastructure/llm/llm-failure.js';

export type ReaderFailureEntry = {
  event: 'reader_explain_failed';
  request_id?: string;
  reason: LlmFailureReason | 'invalid_ai_json';
  duration_ms: number;
  upstream_status?: number;
};

@Injectable()
export class ReaderErrorLogService implements OnApplicationShutdown {
  private readonly logger = new Logger(ReaderErrorLogService.name);
  private pending: Promise<void> = Promise.resolve();

  write(entry: ReaderFailureEntry): void {
    const timestamp = new Date().toISOString();
    const line = JSON.stringify({ timestamp, ...entry });
    const directory = envConfig.requestLog.directory;
    const file = join(
      directory,
      `reader-errors-${timestamp.slice(0, 10)}.jsonl`,
    );
    this.pending = this.pending
      .then(async () => {
        await mkdir(directory, { recursive: true });
        await appendFile(file, `${line}\n`, 'utf8');
      })
      .catch(() => {
        this.logger.error('Unable to write reader error log');
      });
  }

  async onApplicationShutdown(): Promise<void> {
    await this.pending;
  }
}
