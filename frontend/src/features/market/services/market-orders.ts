"use client";
import { isMarketOrder } from "../schemas/market-order.schema";

import { getProtectedApiClient } from "@/features/auth/services/auth-client";
import type { MarketOrder } from "../types/market";

type CreateOrderInput = {
  items: Array<{ productId: string; quantity: number }>;
};

const CHECKOUT_INTENT_STORAGE_KEY = "nihongo.market.checkout-intent";
let volatileCheckoutIntent: { fingerprint: string; key: string } | null = null;

// Keep one retry key per unchanged cart, including when browser storage is blocked.
function getCheckoutFingerprint(input: CreateOrderInput) {
  return JSON.stringify(
    [...input.items]
      .sort((left, right) => left.productId.localeCompare(right.productId))
      .map(({ productId, quantity }) => [productId, quantity]),
  );
}

export function getMarketCheckoutIdempotencyKey(input: CreateOrderInput) {
  const fingerprint = getCheckoutFingerprint(input);
  if (volatileCheckoutIntent?.fingerprint === fingerprint) {
    return volatileCheckoutIntent.key;
  }
  try {
    const stored = window.localStorage.getItem(CHECKOUT_INTENT_STORAGE_KEY);
    if (stored) {
      const value: unknown = JSON.parse(stored);
      if (
        value &&
        typeof value === "object" &&
        "fingerprint" in value &&
        value.fingerprint === fingerprint &&
        "key" in value &&
        typeof value.key === "string" &&
        /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
          value.key,
        )
      ) {
        volatileCheckoutIntent = { fingerprint, key: value.key };
        return value.key;
      }
    }
  } catch {
    // Keep a per-tab key if localStorage is unavailable.
  }
  const key = crypto.randomUUID();
  volatileCheckoutIntent = { fingerprint, key };
  try {
    window.localStorage.setItem(
      CHECKOUT_INTENT_STORAGE_KEY,
      JSON.stringify(volatileCheckoutIntent),
    );
  } catch {
    // The in-memory key remains reusable until this page is closed.
  }
  return key;
}

export function clearMarketCheckoutIdempotencyKey(key: string) {
  if (volatileCheckoutIntent?.key === key) volatileCheckoutIntent = null;
  try {
    const stored = window.localStorage.getItem(CHECKOUT_INTENT_STORAGE_KEY);
    if (stored && (JSON.parse(stored) as { key?: unknown }).key === key) {
      window.localStorage.removeItem(CHECKOUT_INTENT_STORAGE_KEY);
    }
  } catch {
    // A stale key is harmless; the next cart fingerprint gets a new key.
  }
}

// Send the authenticated checkout request with the caller's retry key.
export async function createMarketOrder(
  input: CreateOrderInput,
  idempotencyKey: string,
): Promise<MarketOrder> {
  const response = await getProtectedApiClient().post<unknown>(
    "/market/orders",
    input,
    { headers: { "Idempotency-Key": idempotencyKey } },
  );
  if (!isMarketOrder(response.data)) throw new Error("MARKET_ORDER_INVALID");
  return response.data;
}
