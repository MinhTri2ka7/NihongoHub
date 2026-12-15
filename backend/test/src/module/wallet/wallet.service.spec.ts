import { createHmac } from 'node:crypto';
import { NotFoundException, UnauthorizedException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../../../src/config/env.config.js', () => ({
  envConfig: {
    sepay: { webhookSecret: 'test-sepay-secret' },
    marketPayment: {
      bank: 'MBBank',
      account: '1001200756789',
      holder: 'Test Holder',
      store: 'NihongoHub',
    },
  },
}));

import { WalletService } from '../../../../src/module/wallet/wallet.service.js';
import { envConfig } from '../../../../src/config/env.config.js';

const userId = '00000000-0000-4000-8000-000000000001';
const paymentCode = `NH${'A'.repeat(20)}`;

describe('WalletService', () => {
  const repository = {
    getWallet: vi.fn(),
    createTopup: vi.fn(),
    findTopupForUser: vi.fn(),
    processSePayEvent: vi.fn(),
    purchaseWithWallet: vi.fn(),
  };
  let service: WalletService;

  beforeEach(() => {
    vi.resetAllMocks();
    envConfig.sepay.webhookSecret = 'test-sepay-secret';
    service = new WalletService(repository as never);
  });

  describe('wallet reads and top-ups', () => {
    it('serializes wallet transaction dates for the response', async () => {
      repository.getWallet.mockResolvedValue({
        balanceVnd: 5000,
        transactions: [
          {
            id: 'transaction-id',
            type: 'CREDIT',
            amountVnd: 5000,
            balanceAfterVnd: 5000,
            createdAt: new Date('2026-12-15T10:00:00.000Z'),
          },
        ],
      });

      await expect(service.getWallet(userId)).resolves.toEqual({
        balanceVnd: 5000,
        transactions: [
          {
            id: 'transaction-id',
            type: 'CREDIT',
            amountVnd: 5000,
            balanceAfterVnd: 5000,
            createdAt: '2026-12-15T10:00:00.000Z',
          },
        ],
      });
    });

    it('creates a unique top-up code and VietQR URL from server settings', async () => {
      repository.createTopup.mockImplementation(async (input) => ({
        id: 'topup-id',
        amountVnd: input.amountVnd,
        paymentCode: input.paymentCode,
        status: 'PENDING',
        createdAt: new Date('2026-12-15T10:00:00.000Z'),
      }));

      const topup = await service.createTopup(userId, { amountVnd: 2000 });
      const url = new URL(topup.qrImageUrl);

      expect(repository.createTopup).toHaveBeenCalledWith({
        userId,
        amountVnd: 2000,
        paymentCode: expect.stringMatching(/^NH[A-F0-9]{20}$/),
      });
      expect(url.origin + url.pathname).toBe('https://vietqr.app/img');
      expect(url.searchParams.get('amount')).toBe('2000');
      expect(url.searchParams.get('des')).toBe(topup.paymentCode);
      expect(url.searchParams.get('acc')).toBe('1001200756789');
    });

    it('returns 404 when a top-up is not owned by the user', async () => {
      repository.findTopupForUser.mockResolvedValue(null);

      await expect(
        service.getTopup(userId, 'other-topup'),
      ).rejects.toBeInstanceOf(NotFoundException);
      expect(repository.getWallet).not.toHaveBeenCalled();
    });
  });

  describe('SePay webhook verification', () => {
    function signedWebhook(payload: Record<string, unknown>) {
      const rawBody = Buffer.from(JSON.stringify(payload));
      const timestampHeader = String(Math.floor(Date.now() / 1000));
      const signature = createHmac('sha256', 'test-sepay-secret')
        .update(`${timestampHeader}.${rawBody.toString('utf8')}`)
        .digest('hex');
      return {
        timestampHeader,
        signatureHeader: `sha256=${signature}`,
        rawBody,
        payload,
      };
    }

    const payload = {
      id: 12345,
      transferAmount: 2000,
      accountNumber: '1001200756789',
      transferType: 'in',
      code: paymentCode,
      referenceCode: 'bank-reference',
      transactionDate: '2026-12-15T10:00:00.000Z',
    };

    it('authenticates raw payload and forwards normalized event fields', async () => {
      repository.processSePayEvent.mockResolvedValue({
        duplicate: false,
        credited: true,
      });

      await expect(
        service.receiveSePayWebhook(signedWebhook(payload)),
      ).resolves.toEqual({ success: true });
      expect(repository.processSePayEvent).toHaveBeenCalledWith({
        transactionId: '12345',
        amountVnd: 2000,
        paymentCode,
        referenceCode: 'bank-reference',
        transferType: 'in',
        receivedAt: new Date('2026-12-15T10:00:00.000Z'),
        accountMatches: true,
      });
    });

    it.each([
      { name: 'missing raw body', change: { rawBody: undefined } },
      { name: 'missing timestamp', change: { timestampHeader: undefined } },
      {
        name: 'malformed signature',
        change: { signatureHeader: 'sha256=nope' },
      },
    ])('rejects $name', async ({ change }) => {
      const input = { ...signedWebhook(payload), ...change };
      await expect(service.receiveSePayWebhook(input)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(repository.processSePayEvent).not.toHaveBeenCalled();
    });

    it('rejects stale signed requests to limit replay', async () => {
      const rawBody = Buffer.from(JSON.stringify(payload));
      const timestampHeader = '1600000000';
      const signature = createHmac('sha256', 'test-sepay-secret')
        .update(`${timestampHeader}.${rawBody.toString('utf8')}`)
        .digest('hex');

      await expect(
        service.receiveSePayWebhook({
          timestampHeader,
          signatureHeader: `sha256=${signature}`,
          rawBody,
          payload,
        }),
      ).rejects.toBeInstanceOf(UnauthorizedException);
      expect(repository.processSePayEvent).not.toHaveBeenCalled();
    });

    it('rejects payload tampering even when the signature header is retained', async () => {
      const input = signedWebhook(payload);
      input.payload.transferAmount = 9000;
      input.rawBody = Buffer.from(JSON.stringify(input.payload));

      await expect(service.receiveSePayWebhook(input)).rejects.toBeInstanceOf(
        UnauthorizedException,
      );
      expect(repository.processSePayEvent).not.toHaveBeenCalled();
    });

    it('fails closed when the provider secret is not configured', async () => {
      envConfig.sepay.webhookSecret = '';

      await expect(
        service.receiveSePayWebhook(signedWebhook(payload)),
      ).rejects.toMatchObject({ status: 503 });
      expect(repository.processSePayEvent).not.toHaveBeenCalled();
    });

    it.each([
      { ...payload, id: 'not-numeric' },
      { ...payload, transferAmount: -1 },
      { ...payload, accountNumber: 1001200756789 },
    ])(
      'acknowledges malformed provider payload without writing an event',
      async (body) => {
        await expect(
          service.receiveSePayWebhook(signedWebhook(body)),
        ).resolves.toEqual({ success: true });
        expect(repository.processSePayEvent).not.toHaveBeenCalled();
      },
    );

    it('ignores SePay test transactions with id zero', async () => {
      await expect(
        service.receiveSePayWebhook(signedWebhook({ ...payload, id: 0 })),
      ).resolves.toEqual({ success: true });
      expect(repository.processSePayEvent).not.toHaveBeenCalled();
    });
  });

  describe('wallet purchases', () => {
    const input = {
      totalAmountVnd: 1000,
      items: [],
    };

    it.each([
      ['INSUFFICIENT_BALANCE', 'Wallet balance is insufficient'],
      ['PRODUCT_CHANGED', 'Product details changed; refresh the cart'],
      ['OUT_OF_STOCK', 'Product stock is insufficient'],
    ] as const)(
      'maps %s persistence result to conflict',
      async (status, message) => {
        repository.purchaseWithWallet.mockResolvedValue({ status });

        await expect(service.purchase(userId, input)).rejects.toMatchObject({
          message,
          status: 409,
        });
      },
    );

    it('passes the authenticated owner to the atomic repository purchase', async () => {
      repository.purchaseWithWallet.mockResolvedValue({
        status: 'PAID',
        orderId: 'order-id',
        balanceAfterVnd: 4000,
        paidAt: new Date('2026-12-15T10:00:00.000Z'),
      });

      await expect(service.purchase(userId, input)).resolves.toMatchObject({
        id: 'order-id',
        balanceAfterVnd: 4000,
      });
      expect(repository.purchaseWithWallet).toHaveBeenCalledWith({
        ...input,
        userId,
      });
    });
  });
});
