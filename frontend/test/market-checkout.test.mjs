import assert from "node:assert/strict";
import test from "node:test";
import { isMarketOrder } from "../src/features/market/schemas/market-order.schema.ts";
import { marketCheckoutError } from "../src/features/market/services/market-checkout-error.ts";
const free = {
  id: "order",
  items: [
    {
      productId: "free",
      productTitle: "Miễn phí",
      bookUrl: null,
      bookFileId: "00000000-0000-4000-8000-000000000001",
      quantity: 1,
      unitPriceVnd: 0,
      lineTotalVnd: 0,
    },
  ],
  totalAmountVnd: 0,
  paymentCode: null,
  paymentMethod: "WALLET",
  status: "PAID",
  expiresAt: null,
  paidAt: new Date().toISOString(),
  balanceAfterVnd: 0,
};
test("checkout accepts a settled free book without requiring wallet funds", () => {
  assert.equal(isMarketOrder(free), true);
  assert.equal(isMarketOrder({ ...free, totalAmountVnd: -1 }), false);
  assert.equal(isMarketOrder({ ...free, totalAmountVnd: 0.5 }), false);
  assert.equal(
    isMarketOrder({
      ...free,
      totalAmountVnd: 100,
      items: [{ ...free.items[0], unitPriceVnd: 100, lineTotalVnd: 100 }],
    }),
    true,
  );
});
test("only insufficient balance suggests topping up the wallet", () => {
  assert.equal(
    marketCheckoutError({
      response: { status: 409, data: { code: "WALLET_INSUFFICIENT_BALANCE" } },
    }).action,
    "top-up",
  );
  for (const error of [
    { response: { status: 400, data: { code: "BAD_REQUEST" } } },
    { response: { status: 503, data: { code: "SERVICE_UNAVAILABLE" } } },
    { response: { status: 409, data: { code: "MARKET_OUT_OF_STOCK" } } },
    { response: { status: 409, data: { code: "MARKET_CHECKOUT_DUPLICATE" } } },
    Error("network"),
  ])
    assert.notEqual(marketCheckoutError(error).action, "top-up");
});
test("checkout errors direct expired sessions, stock changes and uncertain results to the right action", () => {
  assert.equal(
    marketCheckoutError({
      response: { status: 401, data: { code: "TOKEN_EXPIRED" } },
    }).action,
    "login",
  );
  assert.equal(
    marketCheckoutError({
      response: { status: 409, data: { code: "MARKET_OUT_OF_STOCK" } },
    }).refreshCatalog,
    true,
  );
  assert.equal(
    marketCheckoutError({
      response: { status: 409, data: { code: "MARKET_CHECKOUT_DUPLICATE" } },
    }).action,
    "purchases",
  );
  assert.equal(marketCheckoutError(Error("network")).action, "purchases");
  assert.equal(
    marketCheckoutError({
      response: { status: 500, data: { message: "secret" } },
    }).message.includes("secret"),
    false,
  );
});
