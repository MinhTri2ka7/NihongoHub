import {
  BadRequestException,
  ConflictException,
  GoneException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { Readable } from 'node:stream';
import { ErrorCode } from '../../../common/errors/error-code.js';
import { R2StoreService } from '../../../infrastructure/storage/r2-store.service.js';
import { AdminMarketRepository } from './admin-market.repository.js';
import type {
  AdminOrdersQueryDto,
  AdminPageQueryDto,
  AdminProductsQueryDto,
  RequestMarketImageUploadDto,
  SaveAdminProductDto,
} from './dto/admin-market.dto.js';

const MAX_IMAGE_BYTES = 5 * 1024 * 1024;

export function matchesImageSignature(bytes: Buffer, contentType: string) {
  if (contentType === 'image/png')
    return (
      bytes.length >= 24 &&
      bytes
        .subarray(0, 8)
        .equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])) &&
      bytes.toString('ascii', 12, 16) === 'IHDR'
    );
  if (contentType === 'image/jpeg')
    return (
      bytes.length >= 4 &&
      bytes[0] === 255 &&
      bytes[1] === 216 &&
      bytes[2] === 255 &&
      bytes[bytes.length - 2] === 255 &&
      bytes[bytes.length - 1] === 217
    );
  return (
    contentType === 'image/webp' &&
    bytes.length >= 16 &&
    bytes.toString('ascii', 0, 4) === 'RIFF' &&
    bytes.toString('ascii', 8, 12) === 'WEBP' &&
    bytes.readUInt32LE(4) + 8 === bytes.length
  );
}

@Injectable()
export class AdminMarketService {
  constructor(
    private readonly repository: AdminMarketRepository,
    private readonly storage: R2StoreService,
  ) {}

  listProducts(query: AdminProductsQueryDto) {
    return this.repository.listProducts(query);
  }
  listOrders(query: AdminOrdersQueryDto) {
    return this.repository.listOrders(query);
  }
  listAudit(query: AdminPageQueryDto) {
    return this.repository.listAudit(query);
  }
  overview() {
    return this.repository.overview();
  }

  async getProduct(id: string) {
    const product = await this.repository.findProduct(id);
    if (!product) throw this.notFound();
    return product;
  }

  async getOrder(id: string) {
    const order = await this.repository.findOrder(id);
    if (!order) throw this.notFound();
    return order;
  }

  async saveProduct(
    actorId: string,
    id: string | undefined,
    input: SaveAdminProductDto,
  ) {
    if (
      (input.bookSource === 'file' && (!input.bookFileId || input.bookUrl)) ||
      (input.bookSource !== 'file' && input.bookFileId)
    )
      throw new BadRequestException(
        'Chọn một nguồn sách: URL hoặc file READY.',
        { errorCode: ErrorCode.BAD_REQUEST },
      );
    if (id && !input.expectedUpdatedAt)
      throw new BadRequestException('expectedUpdatedAt is required', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    try {
      const result = await this.repository.saveProduct(actorId, id, input);
      if (result.error === 'missing') throw this.notFound();
      if (result.error === 'conflict')
        throw new ConflictException(
          'Sản phẩm đã thay đổi. Hãy tải lại trước khi lưu.',
          { errorCode: ErrorCode.CONFLICT },
        );
      if (result.error === 'image')
        throw new BadRequestException(
          'Ảnh chưa sẵn sàng hoặc không được phép sử dụng.',
          { errorCode: ErrorCode.BAD_REQUEST },
        );
      if (result.error === 'book')
        throw new BadRequestException(
          'File sách chưa sẵn sàng hoặc không được phép sử dụng.',
          { errorCode: ErrorCode.BAD_REQUEST },
        );
      return result.product;
    } catch (error) {
      const cause = error as { code?: string; cause?: { code?: string } };
      if (cause.code === '23505' || cause.cause?.code === '23505')
        throw new ConflictException('Slug đã tồn tại. Chọn slug khác.', {
          errorCode: ErrorCode.CONFLICT,
        });
      throw error;
    }
  }

  async requestImageUpload(
    actorId: string,
    input: RequestMarketImageUploadDto,
  ) {
    const id = randomUUID();
    const extension = {
      'image/jpeg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
    }[input.contentType];
    const objectKey = `market/uploads/${actorId}/${id}.${extension}`;
    const row = await this.repository.createUpload({
      id,
      createdBy: actorId,
      objectKey,
      finalObjectKey: `market/images/${id}.${extension}`,
      contentType: input.contentType,
      sizeBytes: input.sizeBytes,
      expiresAt: new Date(Date.now() + 600000),
    });
    // The durable PENDING row must exist before signing or returning a capability URL.
    const uploadUrl = await this.storage.createUploadUrl(
      row.objectKey,
      row.contentType,
      120,
    );
    return {
      imageId: row.id,
      status: 'PENDING',
      uploadUrl,
      headers: { 'Content-Type': row.contentType },
      expiresAt: new Date(Date.now() + 120000).toISOString(),
    };
  }

  async confirmImage(actorId: string, id: string) {
    const image = await this.repository.findUpload(id, actorId);
    if (!image) throw this.notFound();
    if (image.status === 'READY') return this.imageResponse(image.id);
    if (image.status !== 'PENDING')
      throw new BadRequestException(
        'Ảnh đã bị từ chối hoặc hết hạn. Hãy chọn lại ảnh.',
        { errorCode: ErrorCode.BAD_REQUEST },
      );
    if (image.expiresAt.getTime() <= Date.now()) {
      await this.repository.transitionUpload(id, actorId, 'EXPIRED');
      throw new GoneException('Phiên upload đã hết hạn.', {
        errorCode: ErrorCode.GONE,
      });
    }
    const head = await this.storage.headObject(image.objectKey);
    if (!head)
      throw new ConflictException(
        'Chưa nhận được ảnh. Hãy thử upload hoặc xác nhận lại.',
        { errorCode: ErrorCode.CONFLICT },
      );
    if (
      head.ContentLength !== image.sizeBytes ||
      head.ContentLength > MAX_IMAGE_BYTES ||
      head.ContentType !== image.contentType
    ) {
      await this.repository.transitionUpload(id, actorId, 'REJECTED');
      throw new BadRequestException('Dung lượng hoặc loại ảnh không khớp.', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    }
    const object = await this.storage.getObject(image.objectKey);
    if (!object?.Body || !(object.Body instanceof Readable))
      throw new ServiceUnavailableException('Chưa đọc được ảnh.', {
        errorCode: ErrorCode.STORAGE_UNAVAILABLE,
      });
    const chunks: Buffer[] = [];
    let size = 0;
    for await (const chunk of object.Body) {
      const bytes = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += bytes.length;
      if (size > MAX_IMAGE_BYTES || size > image.sizeBytes) {
        object.Body.destroy();
        await this.repository.transitionUpload(id, actorId, 'REJECTED');
        throw new BadRequestException('Ảnh vượt dung lượng cho phép.', {
          errorCode: ErrorCode.BAD_REQUEST,
        });
      }
      chunks.push(bytes);
    }
    const bytes = Buffer.concat(chunks);
    if (
      size !== image.sizeBytes ||
      !matchesImageSignature(bytes, image.contentType)
    ) {
      await this.repository.transitionUpload(id, actorId, 'REJECTED');
      throw new BadRequestException('Nội dung ảnh không hợp lệ.', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    }
    // Store the verified snapshot, never expose a PUT URL for the final key.
    await this.storage.putObject(
      image.finalObjectKey,
      bytes,
      image.contentType,
    );
    const updated = await this.repository.transitionUpload(
      id,
      actorId,
      'READY',
    );
    if (!updated) {
      const current = await this.repository.findUpload(id, actorId);
      if (current?.status !== 'READY')
        throw new ConflictException('Trạng thái upload đã thay đổi.', {
          errorCode: ErrorCode.CONFLICT,
        });
    }
    return this.imageResponse(id);
  }

  async getUploadImage(actorId: string, id: string) {
    const image = await this.repository.findUpload(id, actorId);
    if (!image || image.status !== 'READY') throw this.notFound();
    return this.readImage(image.finalObjectKey);
  }

  async getProductCover(id: string) {
    const image = await this.repository.findCover(id);
    if (!image) throw this.notFound();
    return this.readImage(image.objectKey);
  }

  private async readImage(key: string) {
    const object = await this.storage.getObject(key);
    if (!object?.Body || !(object.Body instanceof Readable))
      throw this.notFound();
    if (
      !['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml'].includes(
        object.ContentType ?? '',
      )
    ) {
      object.Body.destroy();
      throw this.notFound();
    }
    return {
      body: object.Body,
      contentType: object.ContentType!,
      contentLength: object.ContentLength,
    };
  }

  private imageResponse(id: string) {
    return {
      imageId: id,
      status: 'READY',
      imagePath: `/admin/market/images/${id}`,
    };
  }
  private notFound() {
    return new NotFoundException('Không tìm thấy dữ liệu.', {
      errorCode: ErrorCode.NOT_FOUND,
    });
  }
}
