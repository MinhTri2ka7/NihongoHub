import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';
import { Readable } from 'node:stream';
import { randomUUID } from 'node:crypto';
import { ErrorCode } from '../../common/errors/error-code.js';
import { RedisService } from '../../infrastructure/redis/redis.service.js';
import { R2StoreService } from '../../infrastructure/storage/r2-store.service.js';
import type { CreateMarketOrderDto } from './dto/create-market-order.dto.js';
import { MarketRepository } from './market.repository.js';
import { WalletService } from '../wallet/wallet.service.js';

const IMAGE_CONTENT_TYPES = new Set([
  'image/svg+xml',
  'image/png',
  'image/jpeg',
  'image/webp',
]);
const CHECKOUT_KEY_TTL_MS = 300_000;

@Injectable()
export class MarketService {
  constructor(
    private readonly repository: MarketRepository,
    private readonly storage: R2StoreService,
    private readonly wallet: WalletService,
    private readonly redis: RedisService,
  ) {}

  // Public catalog and image delivery.
  async listPublishedProducts() {
    const products = await this.repository.findPublishedProducts();
    return {
      items: products.map((product) => this.toProductDto(product)),
    };
  }

  async getPublishedProduct(slug: string) {
    const [product] = await this.repository.findPublishedProduct(slug);
    if (!product) {
      throw new NotFoundException('Product not found', {
        errorCode: ErrorCode.NOT_FOUND,
      });
    }
    return this.toProductDto(product);
  }

  async getPublishedProductImage(slug: string, imageId: string) {
    const [image] = await this.repository.findPublishedProductImage(
      slug,
      imageId,
    );
    if (!image) {
      throw new NotFoundException('Product image not found', {
        errorCode: ErrorCode.NOT_FOUND,
      });
    }
    const object = await this.storage.getObject(image.objectKey);
    if (!object?.Body) {
      throw new NotFoundException('Product image not found', {
        errorCode: ErrorCode.NOT_FOUND,
      });
    }
    const contentType = object.ContentType?.toLowerCase() ?? '';
    if (!IMAGE_CONTENT_TYPES.has(contentType)) {
      throw new ServiceUnavailableException('Product image cannot be served', {
        errorCode: ErrorCode.STORAGE_UNAVAILABLE,
      });
    }
    if (!(object.Body instanceof Readable)) {
      throw new ServiceUnavailableException('Product image cannot be served', {
        errorCode: ErrorCode.STORAGE_UNAVAILABLE,
      });
    }
    return {
      body: object.Body,
      contentType,
      contentLength: object.ContentLength,
    };
  }

  // Checkout is claimed in Redis before validating and purchasing the cart.
  async createOrder(
    userId: string,
    input: CreateMarketOrderDto,
    idempotencyKey: string,
  ) {
    const lockKey = `market:checkout:lock:${userId}:${idempotencyKey}`;
    const lockToken = randomUUID();
    await this.claimCheckoutKey(lockKey, lockToken);
    let shouldReleaseLock = true;
    try {
      const purchaseInput = await this.preparePurchase(input);
      await this.extendCheckoutKey(lockKey, lockToken);

      // Keep the key if the purchase result is uncertain; known rollbacks can retry.
      shouldReleaseLock = false;
      try {
        const order = await this.wallet.purchase(userId, purchaseInput);
        return this.toPaidOrderDto(order);
      } catch (error) {
        if (error instanceof ConflictException) shouldReleaseLock = true;
        throw error;
      }
    } finally {
      if (shouldReleaseLock) await this.releaseCheckoutKey(lockKey, lockToken);
    }
  }

  // Prepare authoritative price snapshots before entering the wallet transaction.
  private async preparePurchase(input: CreateMarketOrderDto) {
    const ids = input.items.map(({ productId }) => productId);
    if (new Set(ids).size !== ids.length) {
      throw new BadRequestException('Each product may appear only once', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    }
    const products = await this.repository.findPurchasableProducts(ids);
    if (products.length !== ids.length) {
      throw new BadRequestException('One or more products are unavailable', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    }
    const productById = new Map(
      products.map((product) => [product.id, product]),
    );
    const items = input.items.map(({ productId, quantity }) => {
      const product = productById.get(productId);
      if (!product) {
        throw new BadRequestException('One or more products are unavailable', {
          errorCode: ErrorCode.BAD_REQUEST,
        });
      }
      return {
        productId,
        productTitle: product.title,
        bookUrl: product.bookUrl,
        bookFileId: product.bookFileId ?? null,
        quantity,
        unitPriceVnd: product.priceVnd,
        lineTotalVnd: product.priceVnd * quantity,
      };
    });
    const totalAmountVnd = items.reduce(
      (sum, item) => sum + item.lineTotalVnd,
      0,
    );
    const maxPostgresInteger = 2_147_483_647;
    if (
      !Number.isSafeInteger(totalAmountVnd) ||
      totalAmountVnd < 0 ||
      totalAmountVnd > maxPostgresInteger ||
      items.some((item) => item.lineTotalVnd > maxPostgresInteger)
    ) {
      throw new BadRequestException('Order total is invalid', {
        errorCode: ErrorCode.BAD_REQUEST,
      });
    }
    return { totalAmountVnd, items };
  }

  // Redis errors fail closed; duplicate submissions receive a stable conflict code.
  private async claimCheckoutKey(lockKey: string, lockToken: string) {
    let acquired: boolean;
    try {
      acquired = await this.redis.acquireLock(
        lockKey,
        lockToken,
        CHECKOUT_KEY_TTL_MS,
      );
    } catch {
      throw new ServiceUnavailableException(
        'Checkout protection is unavailable',
        { errorCode: ErrorCode.SERVICE_UNAVAILABLE },
      );
    }
    if (!acquired) {
      throw new ConflictException('Checkout key was already used recently', {
        errorCode: ErrorCode.MARKET_CHECKOUT_DUPLICATE,
      });
    }
  }

  private async extendCheckoutKey(lockKey: string, lockToken: string) {
    let extended: boolean;
    try {
      extended = await this.redis.extendLock(
        lockKey,
        lockToken,
        CHECKOUT_KEY_TTL_MS,
      );
    } catch {
      throw new ServiceUnavailableException(
        'Checkout protection is unavailable',
        { errorCode: ErrorCode.SERVICE_UNAVAILABLE },
      );
    }
    if (!extended) {
      throw new ConflictException('Checkout key expired before purchase', {
        errorCode: ErrorCode.MARKET_CHECKOUT_DUPLICATE,
      });
    }
  }

  private async releaseCheckoutKey(lockKey: string, lockToken: string) {
    try {
      await this.redis.releaseLock(lockKey, lockToken);
    } catch {
      // Keep the key until its TTL if Redis cannot release it.
    }
  }

  // Authenticated order lookup.
  async getOrder(userId: string, orderId: string) {
    const rows = await this.repository.findOrderForUser(orderId, userId);
    const first = rows[0];
    if (!first) {
      throw new NotFoundException('Order not found', {
        errorCode: ErrorCode.NOT_FOUND,
      });
    }
    return this.toOrderDto({
      id: first.id,
      paymentCode: first.paymentCode,
      paymentMethod: first.paymentMethod,
      totalAmountVnd: first.totalAmountVnd,
      status: first.status,
      expiresAt: first.expiresAt,
      paidAt: first.paidAt,
      balanceAfterVnd: null,
      items: rows.map((row) => ({
        productId: row.productId,
        productTitle: row.productTitle,
        quantity: row.quantity,
        unitPriceVnd: row.unitPriceVnd,
        lineTotalVnd: row.lineTotalVnd,
        bookUrl: first.status === 'PAID' ? (row.bookUrl ?? null) : null,
        bookFileId: first.status === 'PAID' ? (row.bookFileId ?? null) : null,
      })),
    });
  }

  // Return only paid digital items owned by the authenticated user.
  async getPurchases(userId: string) {
    const items = await this.repository.findPurchasesForUser(userId);
    return {
      items: items.map((item) => ({
        ...item,
        purchasedAt: item.purchasedAt?.toISOString() ?? null,
      })),
    };
  }

  // Response mapping stays separate from persistence and business decisions.
  private toProductDto<
    T extends {
      slug: string;
      coverImageId: string | null;
    },
  >(product: T) {
    const { coverImageId, ...publicProduct } = product;
    return {
      ...publicProduct,
      coverImagePath: coverImageId
        ? `/market/products/${encodeURIComponent(product.slug)}/images/${coverImageId}`
        : null,
    };
  }

  private toPaidOrderDto(order: {
    id: string;
    totalAmountVnd: number;
    paidAt: Date | null;
    balanceAfterVnd: number | null;
    items: Array<{
      productId: string;
      productTitle: string;
      bookUrl: string | null;
      bookFileId?: string | null;
      quantity: number;
      unitPriceVnd: number;
      lineTotalVnd: number;
    }>;
  }) {
    return this.toOrderDto({
      id: order.id,
      paymentCode: null,
      paymentMethod: 'WALLET',
      totalAmountVnd: order.totalAmountVnd,
      status: 'PAID',
      expiresAt: null,
      paidAt: order.paidAt,
      balanceAfterVnd: order.balanceAfterVnd,
      items: order.items,
    });
  }

  private toOrderDto(order: {
    id: string;
    paymentCode: string | null;
    paymentMethod: string;
    totalAmountVnd: number;
    status: string;
    expiresAt: Date | null;
    paidAt: Date | null;
    balanceAfterVnd: number | null;
    items: Array<{
      productId: string;
      productTitle: string;
      bookUrl: string | null;
      bookFileId?: string | null;
      quantity: number;
      unitPriceVnd: number;
      lineTotalVnd: number;
    }>;
  }) {
    return {
      id: order.id,
      items: order.items,
      totalAmountVnd: order.totalAmountVnd,
      paymentCode: order.paymentCode,
      paymentMethod: order.paymentMethod,
      status: order.status,
      expiresAt: order.expiresAt?.toISOString() ?? null,
      paidAt: order.paidAt?.toISOString() ?? null,
      balanceAfterVnd: order.balanceAfterVnd,
    };
  }
}
