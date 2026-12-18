import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Readable, Writable } from 'node:stream';
import { pipeline } from 'node:stream/promises';
import { BookDownloadService } from '../../../../../src/module/market/books/book-download.service.js';
import {
  parseBookRange,
  throttledBookStream,
} from '../../../../../src/module/market/books/book-download-stream.js';
const id = '00000000-0000-4000-8000-000000000001',
  token = 'a'.repeat(64);
describe('Paid book download', () => {
  const repository = {
    findReady: vi.fn(),
    hasPurchase: vi.fn(),
    createDownloadSession: vi.fn(),
    findDownloadSession: vi.fn(),
  };
  const storage = { getObjectRange: vi.fn() };
  let service: BookDownloadService;
  beforeEach(() => {
    vi.resetAllMocks();
    repository.findReady.mockResolvedValue({
      id,
      fileName: '日本語.pdf',
      sizeBytes: 8,
      objectKey: 'private',
    });
    repository.hasPurchase.mockResolvedValue(true);
    repository.findDownloadSession.mockResolvedValue({ userId: 'buyer' });
    storage.getObjectRange.mockImplementation(async () => ({
      Body: Readable.from([Buffer.from('PDF-data')]),
      ContentLength: 8,
    }));
    service = new BookDownloadService(repository as never, storage as never);
  });
  it('stores a hash and returns a native download path with a separate cookie token', async () => {
    const result = await service.createSession('buyer', id);
    expect(result.token).toMatch(/^[a-f0-9]{64}$/);
    expect(repository.createDownloadSession.mock.calls[0][2]).not.toBe(
      result.token,
    );
    expect(result.downloadPath).toBe(`/market/books/${id}/download`);
  });
  it('does not authorize an unpaid or another user purchase', async () => {
    repository.hasPurchase.mockResolvedValue(false);
    await expect(service.createSession('intruder', id)).rejects.toMatchObject({
      status: 404,
    });
    expect(repository.createDownloadSession).not.toHaveBeenCalled();
  });
  it.each([undefined, 'malformed'])(
    'requires a bounded random cookie (%s)',
    async (value) => {
      await expect(
        service.open(
          id,
          value,
          undefined,
          undefined,
          new AbortController().signal,
        ),
      ).rejects.toMatchObject({ status: 401 });
      expect(storage.getObjectRange).not.toHaveBeenCalled();
    },
  );
  it('checks expiration and PAID ownership again on stream requests', async () => {
    repository.findDownloadSession.mockResolvedValueOnce(undefined);
    await expect(
      service.open(
        id,
        token,
        undefined,
        undefined,
        new AbortController().signal,
      ),
    ).rejects.toMatchObject({ status: 401 });
    repository.hasPurchase.mockResolvedValue(false);
    await expect(
      service.open(
        id,
        token,
        undefined,
        undefined,
        new AbortController().signal,
      ),
    ).rejects.toMatchObject({ status: 404 });
  });
  it('HEAD returns headers without reading file bytes', async () => {
    const result = await service.open(
      id,
      token,
      undefined,
      undefined,
      new AbortController().signal,
      true,
    );
    expect(result.length).toBe(8);
    expect(result.body).toBeUndefined();
    expect(storage.getObjectRange).not.toHaveBeenCalled();
  });
  it('preserves a validated Range and exact response length', async () => {
    storage.getObjectRange.mockResolvedValue({
      Body: Readable.from([Buffer.from('data')]),
      ContentLength: 4,
      ContentRange: 'bytes 4-7/8',
    });
    const result = await service.open(
      id,
      token,
      'bytes=4-',
      undefined,
      new AbortController().signal,
    );
    expect(result.length).toBe(4);
    expect(storage.getObjectRange).toHaveBeenCalledWith(
      'private',
      'bytes=4-7',
      expect.any(AbortSignal),
    );
    const chunks = [];
    for await (const chunk of result.body!) chunks.push(chunk);
    expect(Buffer.concat(chunks).toString()).toBe('data');
  });
  it('rejects invalid ranges with 416 and a safe object size', async () => {
    await expect(
      service.open(
        id,
        token,
        'bytes=99-',
        undefined,
        new AbortController().signal,
      ),
    ).rejects.toMatchObject({ status: 416, size: 8 });
    expect(storage.getObjectRange).not.toHaveBeenCalled();
  });
  it('ignores stale If-Range and rejects storage that ignored a requested range', async () => {
    const full = await service.open(
      id,
      token,
      'bytes=4-',
      'stale',
      new AbortController().signal,
    );
    expect(full.range).toBeUndefined();
    full.body?.destroy();
    await expect(
      service.open(
        id,
        token,
        'bytes=4-',
        undefined,
        new AbortController().signal,
      ),
    ).rejects.toMatchObject({ status: 404 });
  });
});
describe('Range parsing and bounded streaming', () => {
  it.each([
    ['bytes=0-3', { start: 0, end: 3 }],
    ['bytes=4-', { start: 4, end: 7 }],
    ['bytes=-3', { start: 5, end: 7 }],
    ['bytes=0-999', { start: 0, end: 7 }],
    ['bytes=0-1,3-4', null],
    ['bytes=-0', null],
    ['bytes=8-', null],
    ['bytes=5-1', null],
    ['bytes=9007199254740992-', null],
  ])('parses %s', (value, expected) =>
    expect(parseBookRange(value as string, 8)).toEqual(expected),
  );
  it('splits chunks, respects a slow writer and actually paces the stream', async () => {
    const source = Readable.from([Buffer.alloc(256 * 1024)]);
    const controller = new AbortController();
    const stream = throttledBookStream(source, controller.signal, 1024 * 1024);
    let total = 0,
      max = 0;
    const started = performance.now();
    await pipeline(
      stream,
      new Writable({
        highWaterMark: 16384,
        write(chunk, _encoding, done) {
          total += chunk.length;
          max = Math.max(max, chunk.length);
          setTimeout(done, 8);
        },
      }),
    );
    expect(total).toBe(256 * 1024);
    expect(max).toBeLessThanOrEqual(65536);
    expect(performance.now() - started).toBeGreaterThanOrEqual(230);
    expect(source.destroyed).toBe(true);
  });
  it('cancels upstream when the receiver closes before completion', async () => {
    const source = Readable.from([Buffer.alloc(256 * 1024)]);
    const stream = throttledBookStream(source, new AbortController().signal);
    stream.resume();
    await new Promise((resolve) => setTimeout(resolve, 5));
    stream.destroy();
    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(source.destroyed).toBe(true);
  });
});
