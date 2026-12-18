import type { MarketOrder, MarketOrderItem } from "../types/market";
// Validate API data before exposing it to the cart screen.
function isOrderItem(value: unknown): value is MarketOrderItem {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.productId === "string" &&
    typeof item.productTitle === "string" &&
    (item.bookFileId === undefined ||
      item.bookFileId === null ||
      (typeof item.bookFileId === "string" &&
        /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(
          item.bookFileId,
        ))) &&
    !(item.bookUrl && item.bookFileId) &&
    (item.bookUrl === null || isHttpsUrl(item.bookUrl)) &&
    Number.isInteger(item.quantity) &&
    Number(item.quantity) > 0 &&
    Number.isInteger(item.unitPriceVnd) &&
    Number(item.unitPriceVnd) >= 0 &&
    Number.isInteger(item.lineTotalVnd) &&
    Number(item.lineTotalVnd) >= 0
  );
}

function isHttpsUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

export function isMarketOrder(value: unknown): value is MarketOrder {
  if (!value || typeof value !== "object") return false;
  const order = value as Record<string, unknown>;
  return (
    typeof order.id === "string" &&
    Array.isArray(order.items) &&
    order.items.length > 0 &&
    order.items.every(isOrderItem) &&
    Number.isInteger(order.totalAmountVnd) &&
    Number(order.totalAmountVnd) >= 0 &&
    (order.paymentCode === null || typeof order.paymentCode === "string") &&
    order.paymentMethod === "WALLET" &&
    order.status === "PAID" &&
    order.expiresAt === null &&
    (order.paidAt === null || typeof order.paidAt === "string") &&
    (order.balanceAfterVnd === null ||
      (Number.isInteger(order.balanceAfterVnd) &&
        Number(order.balanceAfterVnd) >= 0))
  );
}
