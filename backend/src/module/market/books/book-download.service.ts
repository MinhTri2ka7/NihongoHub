import {
  HttpException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHash, randomBytes } from 'node:crypto';
import { Readable } from 'node:stream';
import { ErrorCode } from '../../../common/errors/error-code.js';
import { R2StoreService } from '../../../infrastructure/storage/r2-store.service.js';
import { BookUploadRepository } from './book-upload.repository.js';
import {
  BOOK_DOWNLOAD_RATE,
  parseBookRange,
  throttledBookStream,
} from './book-download-stream.js';

export class BookRangeException extends HttpException {
  constructor(readonly size: number) {
    super(
      { code: ErrorCode.BAD_REQUEST, message: 'Khoảng tải không hợp lệ.' },
      416,
    );
  }
}

@Injectable()
export class BookDownloadService {
  constructor(
    private readonly repository: BookUploadRepository,
    private readonly storage: R2StoreService,
  ) {}
  async createSession(userId: string, fileId: string) {
    const file = await this.repository.findReady(fileId);
    if (!file || !(await this.repository.hasPurchase(userId, fileId)))
      throw this.notFound();
    const token = randomBytes(32).toString('hex'),
      expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await this.repository.createDownloadSession(
      userId,
      fileId,
      this.hash(token),
      expiresAt,
    );
    return {
      token,
      expiresAt,
      downloadPath: `/market/books/${fileId}/download`,
      fileName: file.fileName,
      sizeBytes: file.sizeBytes,
      bytesPerSecond: BOOK_DOWNLOAD_RATE,
    };
  }
  async open(
    fileId: string,
    token: string | undefined,
    rangeHeader: string | undefined,
    ifRange: string | undefined,
    signal: AbortSignal,
    headOnly = false,
  ) {
    if (!token || !/^[a-f0-9]{64}$/.test(token)) throw this.unauthorized();
    const session = await this.repository.findDownloadSession(
      fileId,
      this.hash(token),
    );
    if (!session) throw this.unauthorized();
    const file = await this.repository.findReady(fileId);
    if (!file || !(await this.repository.hasPurchase(session.userId, fileId)))
      throw this.notFound();
    const etag = `"book-${file.id}"`;
    const range = parseBookRange(
      ifRange && ifRange !== etag ? undefined : rangeHeader,
      file.sizeBytes,
    );
    if (range === null) throw new BookRangeException(file.sizeBytes);
    const length = range ? range.end - range.start + 1 : file.sizeBytes;
    if (headOnly) return { body: undefined, range, length, etag, file };
    const object = await this.storage.getObjectRange(
      file.objectKey,
      range ? `bytes=${range.start}-${range.end}` : undefined,
      signal,
    );
    if (!object?.Body || !(object.Body instanceof Readable))
      throw this.notFound();
    if (
      object.ContentLength !== length ||
      (range &&
        object.ContentRange !==
          `bytes ${range.start}-${range.end}/${file.sizeBytes}`)
    ) {
      object.Body.destroy();
      throw this.notFound();
    }
    return {
      body: throttledBookStream(object.Body, signal),
      range,
      length,
      etag,
      file,
    };
  }
  private hash(token: string) {
    return createHash('sha256').update(token).digest('hex');
  }
  private notFound() {
    return new NotFoundException('Không tìm thấy sách đã mua.', {
      errorCode: ErrorCode.NOT_FOUND,
    });
  }
  private unauthorized() {
    return new UnauthorizedException(
      'Phiên tải đã hết hạn. Hãy bấm Tải sách lại.',
      { errorCode: ErrorCode.UNAUTHORIZED },
    );
  }
}
