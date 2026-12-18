import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Readable } from 'node:stream';
import { BookUploadService } from '../../../../../src/module/market/books/book-upload.service.js';
import { BOOK_PART_SIZE } from '../../../../../src/module/market/books/book-upload.constants.js';
const id = '00000000-0000-4000-8000-000000000001',
  actor = '00000000-0000-4000-8000-000000000002';
describe('Book multipart lifecycle', () => {
  const repository = {
    create: vi.fn(),
    setMultipart: vi.fn(),
    markRejected: vi.fn(),
    findOwned: vi.fn(),
    claim: vi.fn(),
    finish: vi.fn(),
  };
  const storage = {
    createMultipart: vi.fn(),
    createPartUrl: vi.fn(),
    listMultipartParts: vi.fn(),
    headObject: vi.fn(),
    completeMultipart: vi.fn(),
    getObjectRange: vi.fn(),
    abortMultipart: vi.fn(),
    deleteObject: vi.fn(),
  };
  let row: Record<string, any>;
  let service: BookUploadService;
  beforeEach(() => {
    vi.resetAllMocks();
    row = {
      id,
      createdBy: actor,
      attachedProductId: null,
      fileName: 'book.pdf',
      contentType: 'application/pdf',
      sizeBytes: BOOK_PART_SIZE + 8,
      fingerprint: 'a'.repeat(64),
      objectKey: 'private/book',
      multipartId: 'multipart',
      partSize: BOOK_PART_SIZE,
      status: 'PENDING',
      expiresAt: new Date(Date.now() + 3600000),
      leaseUntil: null,
    };
    repository.create.mockResolvedValue(row);
    repository.findOwned.mockResolvedValue(row);
    repository.claim.mockResolvedValue({ ...row, status: 'COMPLETING' });
    repository.finish.mockImplementation(async (_id, _token, status) => ({
      ...row,
      status,
    }));
    storage.createMultipart.mockResolvedValue('multipart');
    storage.listMultipartParts.mockResolvedValue([
      { partNumber: 1, sizeBytes: BOOK_PART_SIZE, etag: 'first' },
      { partNumber: 2, sizeBytes: 8, etag: 'last' },
    ]);
    storage.headObject.mockResolvedValue(undefined);
    storage.getObjectRange.mockImplementation(() =>
      Promise.resolve({ Body: Readable.from([Buffer.from('%PDF-1.7')]) }),
    );
    service = new BookUploadService(repository as never, storage as never);
  });
  it('inserts PENDING before contacting R2 and does not expose storage identifiers', async () => {
    const response = await service.create(actor, {
      fileName: 'book.pdf',
      contentType: 'application/pdf',
      sizeBytes: 8,
      fingerprint: 'a'.repeat(64),
    });
    expect(repository.create.mock.invocationCallOrder[0]).toBeLessThan(
      storage.createMultipart.mock.invocationCallOrder[0],
    );
    expect(response).not.toHaveProperty('objectKey');
    expect(response).not.toHaveProperty('multipartId');
    expect(response.parts).toEqual([]);
  });
  it('rejects mismatched extension before creating data', async () => {
    await expect(
      service.create(actor, {
        fileName: 'book.zip',
        contentType: 'application/pdf',
        sizeBytes: 8,
        fingerprint: 'a'.repeat(64),
      }),
    ).rejects.toMatchObject({ status: 400 });
    expect(repository.create).not.toHaveBeenCalled();
  });
  it('leaves failed initiation rejected instead of pretending it is uploadable', async () => {
    storage.createMultipart.mockRejectedValue(Error('outage'));
    await expect(
      service.create(actor, {
        fileName: 'book.pdf',
        contentType: 'application/pdf',
        sizeBytes: 8,
        fingerprint: 'a'.repeat(64),
      }),
    ).rejects.toThrow();
    expect(repository.markRejected).toHaveBeenCalled();
  });
  it('renews a failed part URL within the same session', async () => {
    storage.createPartUrl
      .mockResolvedValueOnce('first-url')
      .mockResolvedValueOnce('fresh-url');
    expect((await service.partUrl(actor, id, 2)).uploadUrl).toBe('first-url');
    expect((await service.partUrl(actor, id, 2)).uploadUrl).toBe('fresh-url');
    expect(storage.createMultipart).not.toHaveBeenCalled();
    expect(storage.createPartUrl.mock.calls.map((c) => c.slice(0, 3))).toEqual([
      ['private/book', 'multipart', 2],
      ['private/book', 'multipart', 2],
    ]);
  });
  it.each([0, -1, 1.5, 3, 10001])(
    'rejects out-of-file part %s',
    async (part) => {
      await expect(service.partUrl(actor, id, part)).rejects.toMatchObject({
        status: 400,
      });
      expect(storage.createPartUrl).not.toHaveBeenCalled();
    },
  );
  it('does not reveal a session belonging to a different admin', async () => {
    repository.findOwned.mockResolvedValue(undefined);
    await expect(service.get('other', id)).rejects.toMatchObject({
      status: 404,
    });
    expect(storage.listMultipartParts).not.toHaveBeenCalled();
  });
  it('rejects expired URLs and returns only authoritative part numbers/sizes on resume', async () => {
    const result = await service.get(actor, id);
    expect(result.parts).toEqual([
      { partNumber: 1, sizeBytes: BOOK_PART_SIZE },
      { partNumber: 2, sizeBytes: 8 },
    ]);
    row.expiresAt = new Date(0);
    await expect(service.partUrl(actor, id, 1)).rejects.toMatchObject({
      status: 410,
    });
  });
  it.each(
    [
      [{ partNumber: 1, sizeBytes: BOOK_PART_SIZE, etag: 'one' }],
      [
        { partNumber: 1, sizeBytes: BOOK_PART_SIZE, etag: 'one' },
        { partNumber: 2, sizeBytes: 9, etag: 'two' },
      ],
      [
        { partNumber: 2, sizeBytes: BOOK_PART_SIZE, etag: 'one' },
        { partNumber: 1, sizeBytes: 8, etag: 'two' },
      ],
    ].map((parts) => ({ parts })),
  )('keeps incomplete/wrong parts retryable', async ({ parts }) => {
    storage.listMultipartParts.mockResolvedValue(parts);
    await expect(service.complete(actor, id)).rejects.toMatchObject({
      status: 409,
    });
    expect(storage.completeMultipart).not.toHaveBeenCalled();
    expect(repository.finish).toHaveBeenLastCalledWith(
      id,
      expect.any(String),
      'PENDING',
    );
  });
  it('completes using R2 ETags, verifies metadata and bounded signature before READY', async () => {
    storage.headObject.mockResolvedValueOnce(undefined).mockResolvedValueOnce({
      ContentLength: row.sizeBytes,
      ContentType: row.contentType,
      Metadata: { 'book-file-id': id },
    });
    const result = await service.complete(actor, id);
    expect(result.status).toBe('READY');
    expect(storage.completeMultipart).toHaveBeenCalledWith(
      row.objectKey,
      'multipart',
      expect.arrayContaining([expect.objectContaining({ etag: 'first' })]),
    );
    expect(storage.getObjectRange).toHaveBeenCalledWith(
      row.objectKey,
      'bytes=0-7',
      expect.any(AbortSignal),
    );
  });
  it('recovers completion when R2 committed but response was lost', async () => {
    storage.headObject.mockResolvedValue({
      ContentLength: row.sizeBytes,
      ContentType: row.contentType,
      Metadata: { 'book-file-id': id },
    });
    expect((await service.complete(actor, id)).status).toBe('READY');
    expect(storage.listMultipartParts).not.toHaveBeenCalled();
    expect(storage.completeMultipart).not.toHaveBeenCalled();
  });
  it.each(['size', 'type', 'owner', 'signature'])(
    'rejects invalid final %s',
    async (invalid) => {
      storage.headObject.mockResolvedValue({
        ContentLength: invalid === 'size' ? 1 : row.sizeBytes,
        ContentType: invalid === 'type' ? 'text/html' : row.contentType,
        Metadata: { 'book-file-id': invalid === 'owner' ? 'other' : id },
      });
      if (invalid === 'signature')
        storage.getObjectRange.mockResolvedValue({
          Body: Readable.from([Buffer.from('not pdf!')]),
        });
      await expect(service.complete(actor, id)).rejects.toMatchObject({
        status: 400,
      });
      expect(repository.finish).toHaveBeenCalledWith(
        id,
        expect.any(String),
        'REJECTED',
      );
    },
  );
  it('serializes completion and does not touch R2 when another worker owns the lease', async () => {
    repository.claim.mockResolvedValue(undefined);
    await expect(service.complete(actor, id)).rejects.toMatchObject({
      status: 409,
    });
    expect(storage.headObject).not.toHaveBeenCalled();
  });
  it('READY complete is idempotent and cannot be aborted', async () => {
    row.status = 'READY';
    expect((await service.complete(actor, id)).status).toBe('READY');
    repository.claim.mockResolvedValue(undefined);
    await expect(service.abort(actor, id)).rejects.toMatchObject({
      status: 409,
    });
    expect(storage.abortMultipart).not.toHaveBeenCalled();
  });
  it('aborts owned partial upload and marks it ended only after R2 abort', async () => {
    expect((await service.abort(actor, id)).status).toBe('ABORTED');
    expect(storage.abortMultipart.mock.invocationCallOrder[0]).toBeLessThan(
      repository.finish.mock.invocationCallOrder[0],
    );
  });
});
