import { mkdtemp, readFile, readdir, unlink, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it, vi } from 'vitest';
import { ReaderErrorLogService } from '../../../../src/module/reader/reader-error-log.service.js';

const config = vi.hoisted(() => ({ directory: '' }));
vi.mock('../../../../src/config/env.config.js', () => ({
  envConfig: { requestLog: config },
}));

it('appends classified failures to a local JSONL file', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'nihongo-reader-test-'));
  config.directory = directory;
  const service = new ReaderErrorLogService();
  try {
    service.write({
      event: 'reader_explain_failed',
      request_id: 'req-1',
      reason: 'timeout',
      duration_ms: 60000,
    });
    service.write({
      event: 'reader_explain_failed',
      request_id: 'req-2',
      reason: 'upstream_http_error',
      duration_ms: 300,
      upstream_status: 429,
    });
    await service.onApplicationShutdown();
    const files = await readdir(directory);
    expect(files).toHaveLength(1);
    expect(files[0]).toMatch(/^reader-errors-\d{4}-\d{2}-\d{2}\.jsonl$/);
    const entries = (await readFile(join(directory, files[0]), 'utf8'))
      .trim()
      .split('\n')
      .map((line) => JSON.parse(line));
    expect(entries).toMatchObject([
      { request_id: 'req-1', reason: 'timeout', duration_ms: 60000 },
      {
        request_id: 'req-2',
        reason: 'upstream_http_error',
        upstream_status: 429,
      },
    ]);
  } finally {
    await service.onApplicationShutdown();
    for (const file of await readdir(directory))
      await unlink(join(directory, file));
    await rmdir(directory);
  }
});
