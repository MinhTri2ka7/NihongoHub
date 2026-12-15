"use client";

import { useCallback, useEffect, useState } from "react";
import { getMarketPurchases } from "../services/market-purchases";
import type { MarketPurchase } from "../types/market";

export function usePurchases() {
  const [items, setItems] = useState<MarketPurchase[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const reload = useCallback(() => {
    setLoading(true);
    setError(false);
    setReloadKey((key) => key + 1);
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    getMarketPurchases(controller.signal)
      .then(setItems)
      .catch(() => {
        if (!controller.signal.aborted) setError(true);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [reloadKey]);

  return { items, loading, error, reload };
}
