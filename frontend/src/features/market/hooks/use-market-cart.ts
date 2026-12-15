'use client';

import { useSyncExternalStore } from 'react';
import { createMarketCart, MARKET_CART_KEY } from '../services/market-cart';

const cart = createMarketCart(() => window.localStorage);

function subscribe(listener: () => void) {
  const unsubscribe = cart.subscribe(listener);
  cart.hydrate();
  function onStorage(event: StorageEvent) {
    if (event.key === MARKET_CART_KEY || event.key === null) cart.reload();
  }
  window.addEventListener('storage', onStorage);
  return () => {
    unsubscribe();
    window.removeEventListener('storage', onStorage);
  };
}

export function useMarketCart() {
  const snapshot = useSyncExternalStore(subscribe, cart.getSnapshot, cart.getServerSnapshot);
  return { ...snapshot, add: cart.add, remove: cart.remove, setQuantity: cart.setQuantity };
}
