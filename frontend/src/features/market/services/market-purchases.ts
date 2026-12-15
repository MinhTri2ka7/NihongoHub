"use client";

import { getProtectedApiClient } from "@/features/auth/services/auth-client";
import type { MarketPurchase } from "../types/market";

function isPurchase(value: unknown): value is MarketPurchase {
  if (!value || typeof value !== "object") return false;
  const item = value as Record<string, unknown>;
  if (item.bookUrl !== null) {
    if (typeof item.bookUrl !== "string") return false;
    try {
      if (new URL(item.bookUrl).protocol !== "https:") return false;
    } catch {
      return false;
    }
  }
  return (
    (item.bookFileId === undefined ||
      item.bookFileId === null ||
      (typeof item.bookFileId === "string" &&
        /^[a-f0-9]{8}-[a-f0-9]{4}-[1-8][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(
          item.bookFileId,
        ))) &&
    !(item.bookUrl && item.bookFileId) &&
    typeof item.productId === "string" &&
    typeof item.productTitle === "string" &&
    (item.purchasedAt === null || typeof item.purchasedAt === "string")
  );
}

export async function getMarketPurchases(signal?: AbortSignal) {
  const response = await getProtectedApiClient().get<unknown>(
    "/market/purchases",
    { signal },
  );
  if (
    !response.data ||
    typeof response.data !== "object" ||
    !Array.isArray((response.data as { items?: unknown }).items)
  ) {
    throw new Error("MARKET_PURCHASES_RESPONSE_INVALID");
  }
  const items = (response.data as { items: unknown[] }).items;
  if (!items.every(isPurchase)) {
    throw new Error("MARKET_PURCHASES_RESPONSE_INVALID");
  }
  return items;
}
