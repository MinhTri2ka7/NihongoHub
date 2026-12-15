import { describe, expect, it, vi, beforeEach } from 'vitest';
import { MarketService } from '../../../../src/module/market/market.service.js';
const id = '00000000-0000-4000-8000-000000000001';
describe('Free book checkout pricing', () => {
  const repository = { findPurchasableProducts: vi.fn() },
    wallet = { purchase: vi.fn() },
    redis = { acquireLock: vi.fn(), extendLock: vi.fn(), releaseLock: vi.fn() };
  let service: MarketService;
  beforeEach(() => {
    vi.resetAllMocks();
    repository.findPurchasableProducts.mockResolvedValue([
      {
        id: 'free',
        title: 'Free',
        bookUrl: null,
        bookFileId: id,
        priceVnd: 0,
        stockQuantity: 5,
      },
    ]);
    redis.acquireLock.mockResolvedValue(true);
    redis.extendLock.mockResolvedValue(true);
    wallet.purchase.mockImplementation(async (_user, input) => ({
      id,
      totalAmountVnd: input.totalAmountVnd,
      paidAt: new Date(),
      balanceAfterVnd: 0,
      items: input.items,
    }));
    service = new MarketService(
      repository as never,
      {} as never,
      wallet as never,
      redis as never,
    );
  });
  it('accepts an authoritative 0 total and retains the paid book entitlement snapshot', async () => {
    const order = await service.createOrder(
      id,
      { items: [{ productId: 'free', quantity: 1 }] },
      id,
    );
    expect(order).toMatchObject({
      status: 'PAID',
      totalAmountVnd: 0,
      balanceAfterVnd: 0,
      items: [{ bookFileId: id, unitPriceVnd: 0, lineTotalVnd: 0 }],
    });
    expect(wallet.purchase).toHaveBeenCalledWith(
      id,
      expect.objectContaining({ totalAmountVnd: 0 }),
    );
    expect(redis.releaseLock).not.toHaveBeenCalled();
  });
  it('charges only paid items in a mixed cart using current DB prices', async () => {
    repository.findPurchasableProducts.mockResolvedValue([
      {
        id: 'free',
        title: 'Free',
        bookUrl: null,
        bookFileId: id,
        priceVnd: 0,
        stockQuantity: 5,
      },
      {
        id: 'paid',
        title: 'Paid',
        bookUrl: 'https://example.test',
        bookFileId: null,
        priceVnd: 100,
        stockQuantity: 5,
      },
    ]);
    const order = await service.createOrder(
      id,
      {
        items: [
          { productId: 'free', quantity: 2 },
          { productId: 'paid', quantity: 3 },
        ],
      },
      id,
    );
    expect(order.totalAmountVnd).toBe(300);
    expect(order.items.map((item) => item.lineTotalVnd)).toEqual([0, 300]);
  });
  it.each([-1, 2147483648])(
    'still rejects invalid authoritative prices %s before touching the wallet',
    async (price) => {
      repository.findPurchasableProducts.mockResolvedValue([
        {
          id: 'free',
          title: 'Book',
          bookUrl: null,
          priceVnd: price,
          stockQuantity: 1,
        },
      ]);
      await expect(
        service.createOrder(
          id,
          { items: [{ productId: 'free', quantity: 1 }] },
          id,
        ),
      ).rejects.toMatchObject({ status: 400 });
      expect(wallet.purchase).not.toHaveBeenCalled();
      expect(redis.releaseLock).toHaveBeenCalled();
    },
  );
});
