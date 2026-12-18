import {
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
  UnauthorizedException,
} from '@nestjs/common';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { envConfig } from '../../config/env.config.js';
import { ErrorCode } from '../../common/errors/error-code.js';
import type { CreateWalletTopupDto } from './dto/create-wallet-topup.dto.js';
import { WalletRepository } from './wallet.repository.js';

const MAX_INTEGER = 2_147_483_647;
const WEBHOOK_CLOCK_SKEW_SECONDS = 300;

@Injectable()
export class WalletService {
  constructor(private readonly repository: WalletRepository) {}

  // Wallet balance and top-up use cases.
  getWallet(userId: string) {
    return this.repository
      .getWallet(userId)
      .then(({ balanceVnd, transactions }) => ({
        balanceVnd,
        transactions: transactions.map((transaction) => ({
          ...transaction,
          createdAt: transaction.createdAt.toISOString(),
        })),
      }));
  }

  async createTopup(userId: string, input: CreateWalletTopupDto) {
    const settings = this.getQrSettings();
    const topup = await this.repository.createTopup({
      userId,
      amountVnd: input.amountVnd,
      paymentCode: `NH${randomBytes(10).toString('hex').toUpperCase()}`,
    });
    return { ...topup, qrImageUrl: this.createQrUrl(topup, settings) };
  }

  async getTopup(userId: string, topupId: string) {
    const topup = await this.repository.findTopupForUser(topupId, userId);
    if (!topup) {
      throw new NotFoundException('Wallet top-up not found', {
        errorCode: ErrorCode.NOT_FOUND,
      });
    }
    const { balanceVnd } = await this.repository.getWallet(userId);
    return {
      ...topup,
      paidAt: topup.paidAt?.toISOString() ?? null,
      balanceVnd,
    };
  }

  // Verified provider events are normalized before persistence.
  async receiveSePayWebhook(input: {
    timestampHeader: string | undefined;
    signatureHeader: string | undefined;
    rawBody: Buffer | undefined;
    payload: unknown;
  }) {
    this.verifyWebhookSignature(input);
    const payload = this.parseWebhookPayload(input.payload);
    if (!payload || payload.transactionId === '0') return { success: true };

    await this.repository.processSePayEvent({
      transactionId: payload.transactionId,
      amountVnd: payload.amountVnd,
      paymentCode: payload.paymentCode,
      referenceCode: payload.referenceCode,
      transferType: payload.transferType,
      receivedAt: payload.receivedAt,
      accountMatches: payload.accountNumber === envConfig.marketPayment.account,
    });
    return { success: true };
  }

  // Market calls this use case; the repository owns the atomic purchase.
  async purchase(
    userId: string,
    input: Omit<
      Parameters<WalletRepository['purchaseWithWallet']>[0],
      'userId'
    >,
  ) {
    const result = await this.repository.purchaseWithWallet({
      ...input,
      userId,
    });
    if (result.status === 'INSUFFICIENT_BALANCE') {
      throw new ConflictException('Wallet balance is insufficient', {
        errorCode: ErrorCode.WALLET_INSUFFICIENT_BALANCE,
      });
    }
    if (result.status === 'PRODUCT_CHANGED') {
      throw new ConflictException('Product details changed; refresh the cart', {
        errorCode: ErrorCode.CONFLICT,
      });
    }
    if (result.status === 'OUT_OF_STOCK') {
      throw new ConflictException('Product stock is insufficient', {
        errorCode: ErrorCode.MARKET_OUT_OF_STOCK,
      });
    }
    return {
      id: result.orderId,
      totalAmountVnd: input.totalAmountVnd,
      paidAt: result.paidAt,
      balanceAfterVnd: result.balanceAfterVnd,
      items: input.items,
    };
  }

  // Provider validation and QR response helpers.
  private verifyWebhookSignature(input: {
    timestampHeader: string | undefined;
    signatureHeader: string | undefined;
    rawBody: Buffer | undefined;
  }) {
    const secret = envConfig.sepay.webhookSecret;
    if (!secret) {
      throw new ServiceUnavailableException('SePay webhook is not configured', {
        errorCode: ErrorCode.SERVICE_UNAVAILABLE,
      });
    }
    if (
      !input.rawBody ||
      !input.timestampHeader ||
      !/^\d{10,13}$/.test(input.timestampHeader) ||
      !input.signatureHeader
    ) {
      throw this.invalidSignature();
    }
    const timestamp = Number(input.timestampHeader);
    const timestampSeconds =
      timestamp > 10_000_000_000 ? timestamp / 1000 : timestamp;
    if (
      Math.abs(Date.now() / 1000 - timestampSeconds) >
      WEBHOOK_CLOCK_SKEW_SECONDS
    ) {
      throw this.invalidSignature();
    }
    const match = /^sha256=([a-f\d]{64})$/i.exec(input.signatureHeader);
    if (!match) throw this.invalidSignature();
    const expected = createHmac('sha256', secret)
      .update(`${input.timestampHeader}.${input.rawBody.toString('utf8')}`)
      .digest();
    const provided = Buffer.from(match[1], 'hex');
    if (
      provided.length !== expected.length ||
      !timingSafeEqual(provided, expected)
    ) {
      throw this.invalidSignature();
    }
  }

  private parseWebhookPayload(value: unknown) {
    if (!value || typeof value !== 'object') return null;
    const payload = value as Record<string, unknown>;
    const id = payload.id;
    const transactionId =
      typeof id === 'number' && Number.isSafeInteger(id) && id >= 0
        ? String(id)
        : typeof id === 'string' && /^\d{1,32}$/.test(id)
          ? id
          : null;
    const amountValue = payload.transferAmount;
    const amountVnd =
      typeof amountValue === 'number'
        ? amountValue
        : typeof amountValue === 'string' && /^\d+$/.test(amountValue)
          ? Number(amountValue)
          : NaN;
    const accountNumber = payload.accountNumber;
    const transferType = payload.transferType;
    if (
      !transactionId ||
      !Number.isSafeInteger(amountVnd) ||
      amountVnd < 0 ||
      amountVnd > MAX_INTEGER ||
      typeof accountNumber !== 'string' ||
      typeof transferType !== 'string'
    ) {
      return null;
    }
    const code = typeof payload.code === 'string' ? payload.code : '';
    const content = typeof payload.content === 'string' ? payload.content : '';
    const paymentCode =
      /NH[A-F\d]{20}/i.exec(code)?.[0]?.toUpperCase() ??
      /NH[A-F\d]{20}/i.exec(content)?.[0]?.toUpperCase() ??
      null;
    const reference = payload.referenceCode;
    const dateValue = payload.transactionDate;
    const parsedDate =
      typeof dateValue === 'string' ? new Date(dateValue) : null;
    return {
      transactionId,
      amountVnd,
      accountNumber,
      transferType,
      paymentCode,
      referenceCode:
        typeof reference === 'string' && reference.length <= 100
          ? reference
          : null,
      receivedAt:
        parsedDate && !Number.isNaN(parsedDate.getTime())
          ? parsedDate
          : new Date(),
    };
  }

  private getQrSettings() {
    const settings = envConfig.marketPayment;
    if (
      !/^[A-Za-z0-9_-]{2,40}$/.test(settings.bank) ||
      !/^\d{6,20}$/.test(settings.account) ||
      !settings.holder.trim() ||
      settings.holder.length > 100 ||
      /[\r\n]/.test(settings.holder) ||
      !settings.store.trim() ||
      settings.store.length > 100 ||
      /[\r\n]/.test(settings.store)
    ) {
      throw new ServiceUnavailableException(
        'Wallet top-up QR is not configured',
        {
          errorCode: ErrorCode.SERVICE_UNAVAILABLE,
        },
      );
    }
    return settings;
  }

  private createQrUrl(
    topup: { amountVnd: number; paymentCode: string },
    settings: ReturnType<WalletService['getQrSettings']>,
  ) {
    const qrUrl = new URL('https://vietqr.app/img');
    qrUrl.search = new URLSearchParams({
      bank: settings.bank,
      acc: settings.account,
      template: 'compact',
      amount: String(topup.amountVnd),
      des: topup.paymentCode,
      showinfo: 'true',
      fullacc: 'true',
      holder: settings.holder,
      store: settings.store,
    }).toString();
    return qrUrl.toString();
  }

  private invalidSignature() {
    return new UnauthorizedException('Invalid SePay webhook signature', {
      errorCode: ErrorCode.UNAUTHORIZED,
    });
  }
}
