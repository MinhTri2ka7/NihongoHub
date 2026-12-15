import {
  BadRequestException,
  ConflictException,
  GoneException,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Readable } from 'node:stream';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminMarketService } from '../../../../../src/module/market/admin/admin-market.service.js';

const jpeg = Buffer.from([255, 216, 255, 224, 0, 0, 255, 217]);
const base = {
  id: 'image-id',
  createdBy: 'admin',
  productId: null,
  objectKey: 'market/uploads/temp.jpg',
  finalObjectKey: 'market/images/final.jpg',
  contentType: 'image/jpeg',
  sizeBytes: jpeg.length,
  status: 'PENDING',
  expiresAt: new Date(Date.now() + 600000),
};

describe('AdminMarketService image lifecycle', () => {
  let service: AdminMarketService;
  const repository = {
    createUpload: vi.fn(),
    findUpload: vi.fn(),
    transitionUpload: vi.fn(),
    saveProduct: vi.fn(),
  };
  const storage = {
    createUploadUrl: vi.fn(),
    headObject: vi.fn(),
    getObject: vi.fn(),
    putObject: vi.fn(),
  };
  beforeEach(() => {
    vi.resetAllMocks();
    repository.createUpload.mockImplementation(async (input) => input);
    repository.findUpload.mockResolvedValue({ ...base });
    repository.transitionUpload.mockResolvedValue({ ...base, status: 'READY' });
    storage.createUploadUrl.mockResolvedValue('https://upload.invalid/signed');
    storage.headObject.mockResolvedValue({
      ContentLength: jpeg.length,
      ContentType: 'image/jpeg',
    });
    storage.getObject.mockImplementation(async () => ({
      Body: Readable.from([jpeg]),
    }));
    service = new AdminMarketService(repository as never, storage as never);
  });
  it('persists PENDING before signing and returns only public upload fields', async () => {
    const result = await service.requestImageUpload('admin', {
      fileName: '../../cover.jpg',
      contentType: 'image/jpeg',
      sizeBytes: jpeg.length,
    });
    expect(repository.createUpload.mock.invocationCallOrder[0]).toBeLessThan(
      storage.createUploadUrl.mock.invocationCallOrder[0],
    );
    expect(repository.createUpload).toHaveBeenCalledWith(
      expect.objectContaining({
        createdBy: 'admin',
        objectKey: expect.stringMatching(
          /^market\/uploads\/admin\/[\w-]+\.jpg$/,
        ),
      }),
    );
    expect(result).toMatchObject({
      status: 'PENDING',
      headers: { 'Content-Type': 'image/jpeg' },
    });
    expect(result).not.toHaveProperty('objectKey');
  });
  it('does not issue any URL if inserting PENDING fails', async () => {
    repository.createUpload.mockRejectedValue(new Error('db failure'));
    await expect(
      service.requestImageUpload('admin', {
        fileName: 'x.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 8,
      }),
    ).rejects.toThrow();
    expect(storage.createUploadUrl).not.toHaveBeenCalled();
  });
  it('keeps a durable PENDING row if signing fails', async () => {
    storage.createUploadUrl.mockRejectedValue(
      new ServiceUnavailableException(),
    );
    await expect(
      service.requestImageUpload('admin', {
        fileName: 'x.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 8,
      }),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(repository.transitionUpload).not.toHaveBeenCalled();
  });
  it('checks R2 before writing a verified immutable snapshot and READY', async () => {
    expect(await service.confirmImage('admin', 'image-id')).toMatchObject({
      imageId: 'image-id',
      status: 'READY',
    });
    expect(storage.headObject).toHaveBeenCalledWith(base.objectKey);
    expect(storage.putObject).toHaveBeenCalledWith(
      base.finalObjectKey,
      jpeg,
      'image/jpeg',
    );
    expect(storage.putObject.mock.invocationCallOrder[0]).toBeLessThan(
      repository.transitionUpload.mock.invocationCallOrder[0],
    );
    expect(repository.transitionUpload).toHaveBeenCalledWith(
      'image-id',
      'admin',
      'READY',
    );
  });
  it('returns the same READY result on retry without another R2 write', async () => {
    repository.findUpload.mockResolvedValue({ ...base, status: 'READY' });
    expect(await service.confirmImage('admin', 'image-id')).toMatchObject({
      status: 'READY',
    });
    expect(storage.putObject).not.toHaveBeenCalled();
    expect(storage.headObject).not.toHaveBeenCalled();
  });
  it('keeps PENDING when the object has not arrived yet', async () => {
    storage.headObject.mockResolvedValue(undefined);
    await expect(
      service.confirmImage('admin', 'image-id'),
    ).rejects.toBeInstanceOf(ConflictException);
    expect(repository.transitionUpload).not.toHaveBeenCalled();
  });
  it('does not allow another owner to confirm', async () => {
    repository.findUpload.mockResolvedValue(undefined);
    await expect(
      service.confirmImage('other-admin', 'image-id'),
    ).rejects.toBeInstanceOf(NotFoundException);
    expect(repository.findUpload).toHaveBeenCalledWith(
      'image-id',
      'other-admin',
    );
    expect(storage.headObject).not.toHaveBeenCalled();
  });
  it('expires pending uploads before accessing storage', async () => {
    repository.findUpload.mockResolvedValue({
      ...base,
      expiresAt: new Date(0),
    });
    await expect(
      service.confirmImage('admin', 'image-id'),
    ).rejects.toBeInstanceOf(GoneException);
    expect(repository.transitionUpload).toHaveBeenCalledWith(
      'image-id',
      'admin',
      'EXPIRED',
    );
    expect(storage.headObject).not.toHaveBeenCalled();
  });
  it.each([
    { ContentLength: 9, ContentType: 'image/jpeg' },
    { ContentLength: 8, ContentType: 'text/html' },
  ])('rejects mismatched HEAD metadata', async (head) => {
    storage.headObject.mockResolvedValue(head);
    await expect(
      service.confirmImage('admin', 'image-id'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.transitionUpload).toHaveBeenCalledWith(
      'image-id',
      'admin',
      'REJECTED',
    );
    expect(storage.putObject).not.toHaveBeenCalled();
  });
  it('rejects a fake JPEG even if HEAD metadata matches', async () => {
    storage.getObject.mockResolvedValue({
      Body: Readable.from([Buffer.from('<script>')]),
    });
    await expect(
      service.confirmImage('admin', 'image-id'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.transitionUpload).toHaveBeenCalledWith(
      'image-id',
      'admin',
      'REJECTED',
    );
    expect(storage.putObject).not.toHaveBeenCalled();
  });
  it('caps the streamed bytes if an object changes after HEAD', async () => {
    storage.getObject.mockResolvedValue({
      Body: Readable.from([jpeg, Buffer.alloc(32)]),
    });
    await expect(
      service.confirmImage('admin', 'image-id'),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(storage.putObject).not.toHaveBeenCalled();
  });
  it('does not mark READY after a storage error', async () => {
    storage.putObject.mockRejectedValue(new ServiceUnavailableException());
    await expect(
      service.confirmImage('admin', 'image-id'),
    ).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(repository.transitionUpload).not.toHaveBeenCalled();
  });
  it('handles a concurrent READY transition idempotently', async () => {
    repository.transitionUpload.mockResolvedValue(undefined);
    repository.findUpload
      .mockResolvedValueOnce({ ...base })
      .mockResolvedValueOnce({ ...base, status: 'READY' });
    await expect(
      service.confirmImage('admin', 'image-id'),
    ).resolves.toMatchObject({ status: 'READY' });
  });
});

describe('AdminMarketService product writes', () => {
  it.each(['missing', 'conflict', 'image'])(
    'preserves %s failure semantics',
    async (error) => {
      const service = new AdminMarketService(
        { saveProduct: vi.fn().mockResolvedValue({ error }) } as never,
        {} as never,
      );
      await expect(
        service.saveProduct('admin', 'product', {
          expectedUpdatedAt: new Date().toISOString(),
        } as never),
      ).rejects.toThrow();
    },
  );
  it('requires a version for updates before any write', async () => {
    const repository = { saveProduct: vi.fn() };
    const service = new AdminMarketService(repository as never, {} as never);
    await expect(
      service.saveProduct('admin', 'id', {} as never),
    ).rejects.toBeInstanceOf(BadRequestException);
    expect(repository.saveProduct).not.toHaveBeenCalled();
  });
  it('maps duplicate slug constraints but does not disguise unexpected DB errors', async () => {
    const repository = {
      saveProduct: vi
        .fn()
        .mockRejectedValueOnce({ cause: { code: '23505' } })
        .mockRejectedValueOnce(new Error('offline')),
    };
    const service = new AdminMarketService(repository as never, {} as never);
    await expect(
      service.saveProduct('admin', undefined, {} as never),
    ).rejects.toBeInstanceOf(ConflictException);
    await expect(
      service.saveProduct('admin', undefined, {} as never),
    ).rejects.toThrow('offline');
  });
});
