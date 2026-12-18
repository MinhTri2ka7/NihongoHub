import {
  BadRequestException,
  ConflictException,
  GoneException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import { ErrorCode } from '../../../common/errors/error-code.js';
import { R2StoreService } from '../../../infrastructure/storage/r2-store.service.js';
import { BookUploadRepository } from './book-upload.repository.js';
import {
  BOOK_LEASE_MS,
  BOOK_PART_SIZE,
  BOOK_PART_URL_SECONDS,
  BOOK_SESSION_MS,
  BOOK_TYPES,
} from './book-upload.constants.js';
import type {
  BookUploadDto,
  CreateBookUploadDto,
} from './dto/book-upload.dto.js';

type FileRecord = NonNullable<
  Awaited<ReturnType<BookUploadRepository['findOwned']>>
>;
@Injectable()
export class BookUploadService {
  constructor(
    private readonly repository: BookUploadRepository,
    private readonly storage: R2StoreService,
  ) {}
  async create(actorId: string, input: CreateBookUploadDto) {
    const extension = input.fileName.split('.').pop()!.toLowerCase();
    if (
      [...input.fileName].some(
        (c) => c.charCodeAt(0) < 32 || c.charCodeAt(0) === 127,
      )
    )
      throw this.invalid('Tên file không hợp lệ.');
    if (BOOK_TYPES[extension] !== input.contentType)
      throw this.invalid('Loại file không khớp phần mở rộng.');
    const id = randomUUID();
    const row = await this.repository.create(
      id,
      actorId,
      input,
      `market/books/${id}/content.${extension}`,
      BOOK_PART_SIZE,
      new Date(Date.now() + BOOK_SESSION_MS),
    );
    try {
      const multipartId = await this.storage.createMultipart(
        row.objectKey,
        input.contentType,
        id,
      );
      await this.repository.setMultipart(id, actorId, multipartId);
      return this.response({ ...row, multipartId });
    } catch (error) {
      await this.repository.markRejected(id, actorId);
      throw error;
    }
  }
  async get(actorId: string, id: string) {
    const row = await this.owned(actorId, id);
    if (row.status !== 'PENDING') return this.response(row);
    this.requirePending(row);
    const parts = await this.storage.listMultipartParts(
      row.objectKey,
      row.multipartId!,
    );
    if (!parts)
      throw this.conflict(
        'Phiên upload không còn trên R2. Hãy hoàn tất lại hoặc tạo phiên mới.',
      );
    return this.response(row, parts);
  }
  async partUrl(actorId: string, id: string, partNumber: number) {
    const row = await this.owned(actorId, id);
    this.requirePending(row);
    if (
      !Number.isInteger(partNumber) ||
      partNumber < 1 ||
      partNumber > Math.ceil(row.sizeBytes / row.partSize)
    )
      throw this.invalid('Số part không hợp lệ.');
    const seconds = Math.min(
      BOOK_PART_URL_SECONDS,
      Math.floor((row.expiresAt.getTime() - Date.now()) / 1000),
    );
    if (seconds < 1) throw this.expired();
    const uploadUrl = await this.storage.createPartUrl(
      row.objectKey,
      row.multipartId!,
      partNumber,
      seconds,
    );
    return {
      partNumber,
      uploadUrl,
      expiresAt: new Date(Date.now() + seconds * 1000).toISOString(),
    };
  }
  async complete(actorId: string, id: string) {
    const initial = await this.owned(actorId, id);
    if (initial.status === 'READY') return this.response(initial);
    if (!['PENDING', 'COMPLETING'].includes(initial.status))
      throw this.conflict('Phiên không thể hoàn tất.');
    const token = randomUUID();
    const row = await this.repository.claim(
      id,
      actorId,
      'COMPLETING',
      token,
      new Date(Date.now() + BOOK_LEASE_MS),
    );
    if (!row) throw this.conflict('Phiên đang được xử lý. Hãy thử lại sau.');
    try {
      let object = await this.storage.headObject(row.objectKey);
      if (!object) {
        if (row.expiresAt.getTime() <= Date.now()) throw this.expired();
        if (!row.multipartId)
          throw this.conflict('Phiên chưa khởi tạo xong. Hãy tạo phiên mới.');
        const parts = await this.storage.listMultipartParts(
          row.objectKey,
          row.multipartId,
        );
        const count = Math.ceil(row.sizeBytes / row.partSize);
        if (
          !parts ||
          parts.length !== count ||
          parts.some(
            (p, i) =>
              p.partNumber !== i + 1 ||
              p.sizeBytes !==
                Math.min(row.partSize, row.sizeBytes - i * row.partSize),
          )
        )
          throw this.conflict(
            'Còn part thiếu hoặc sai dung lượng. Hãy kiểm tra và gửi lại part lỗi.',
          );
        await this.storage.completeMultipart(
          row.objectKey,
          row.multipartId,
          parts,
        );
        object = await this.storage.headObject(row.objectKey);
      }
      if (!object)
        throw this.conflict('Chưa nhận được file đã ghép. Hãy xác nhận lại.');
      if (
        object.ContentLength !== row.sizeBytes ||
        object.ContentType !== row.contentType ||
        object.Metadata?.['book-file-id'] !== id ||
        !(await this.validSignature(row))
      ) {
        await this.repository.finish(id, token, 'REJECTED');
        throw this.invalid(
          'File đã upload không đúng loại hoặc dung lượng. Hãy tạo phiên mới.',
        );
      }
      const ready = await this.repository.finish(id, token, 'READY');
      if (!ready) throw this.conflict('Trạng thái phiên đã thay đổi.');
      return this.response(ready);
    } catch (error) {
      // Retry reconciles an already committed object before attempting multipart again.
      await this.repository.finish(id, token, 'PENDING');
      throw error;
    }
  }
  async abort(actorId: string, id: string) {
    const initial = await this.owned(actorId, id);
    if (['ABORTED', 'EXPIRED'].includes(initial.status))
      return this.response(initial);
    if (initial.status === 'REJECTED') {
      await this.storage.deleteObject(initial.objectKey);
      return this.response(initial);
    }
    const token = randomUUID();
    const row = await this.repository.claim(
      id,
      actorId,
      'ABORTING',
      token,
      new Date(Date.now() + BOOK_LEASE_MS),
    );
    if (!row)
      throw this.conflict(
        'Không thể hủy file đã hoàn tất hoặc đang được xử lý.',
      );
    try {
      // An uncertain completion must be reconciled instead of discarding its object.
      if (await this.storage.headObject(row.objectKey))
        throw this.conflict('File đã ghép; hãy xác nhận hoàn tất lại.');
      if (row.multipartId)
        await this.storage.abortMultipart(row.objectKey, row.multipartId);
      const ended = await this.repository.finish(
        id,
        token,
        row.expiresAt.getTime() <= Date.now() ? 'EXPIRED' : 'ABORTED',
      );
      if (!ended) throw this.conflict('Trạng thái phiên đã thay đổi.');
      return this.response(ended);
    } catch (error) {
      await this.repository.finish(id, token, 'PENDING');
      throw error;
    }
  }
  private async validSignature(row: FileRecord) {
    const controller = new AbortController();
    const object = await this.storage.getObjectRange(
      row.objectKey,
      'bytes=0-7',
      AbortSignal.any([controller.signal, AbortSignal.timeout(15_000)]),
    );
    if (!object?.Body || !(object.Body instanceof Readable)) {
      controller.abort();
      return false;
    }
    const chunks: Buffer[] = [];
    let size = 0;
    try {
      for await (const chunk of object.Body) {
        const bytes = Buffer.from(chunk);
        size += bytes.length;
        if (size > 8) return false;
        chunks.push(bytes);
      }
      const bytes = Buffer.concat(chunks);
      return row.contentType === 'application/pdf'
        ? bytes.subarray(0, 5).toString() === '%PDF-'
        : bytes.length >= 4 &&
            bytes[0] === 0x50 &&
            bytes[1] === 0x4b &&
            bytes[2] === 3 &&
            bytes[3] === 4;
    } finally {
      controller.abort();
      object.Body.destroy();
    }
  }
  private async owned(actorId: string, id: string) {
    const row = await this.repository.findOwned(id, actorId);
    if (!row)
      throw new NotFoundException('Không tìm thấy phiên upload.', {
        errorCode: ErrorCode.NOT_FOUND,
      });
    return row;
  }
  private requirePending(row: FileRecord) {
    if (row.expiresAt.getTime() <= Date.now()) throw this.expired();
    if (row.status !== 'PENDING' || !row.multipartId)
      throw this.conflict('Phiên chưa sẵn sàng hoặc đã đóng.');
  }
  private response(
    row: FileRecord,
    parts: { partNumber: number; sizeBytes: number }[] = [],
  ): BookUploadDto {
    return {
      fileId: row.id,
      status: row.status,
      fileName: row.fileName,
      contentType: row.contentType,
      sizeBytes: row.sizeBytes,
      fingerprint: row.fingerprint,
      partSize: row.partSize,
      partCount: Math.ceil(row.sizeBytes / row.partSize),
      expiresAt: row.expiresAt.toISOString(),
      parts: parts.map((p) => ({
        partNumber: p.partNumber,
        sizeBytes: p.sizeBytes,
      })),
    };
  }
  private invalid(message: string) {
    return new BadRequestException(message, {
      errorCode: ErrorCode.BAD_REQUEST,
    });
  }
  private conflict(message: string) {
    return new ConflictException(message, { errorCode: ErrorCode.CONFLICT });
  }
  private expired() {
    return new GoneException(
      'Phiên upload đã hết hạn. Hãy hủy phiên và tạo lại.',
      { errorCode: ErrorCode.GONE },
    );
  }
}
