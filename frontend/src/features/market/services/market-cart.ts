export const MARKET_CART_KEY = 'nihongo.market.cart';
export const MAX_CART_QUANTITY = 99;

export type MarketCartItem = { productId: string; quantity: number };

type CartStorage = Pick<Storage, 'getItem' | 'setItem'>;
type CartSnapshot = {
  items: readonly MarketCartItem[];
  hydrated: boolean;
  storageError: boolean;
};

export function parseCartItems(raw: string | null): MarketCartItem[] {
  try {
    const value: unknown = JSON.parse(raw ?? '[]');
    if (!Array.isArray(value)) return [];
    const items = new Map<string, MarketCartItem>();
    for (const entry of value) {
      const productId: unknown = typeof entry === 'string' ? entry : entry?.productId;
      const quantity: unknown = typeof entry === 'string' ? 1 : entry?.quantity;
      if (typeof productId !== 'string' || !/^[a-zA-Z0-9_-]{1,100}$/.test(productId)
        || typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 1 || quantity > MAX_CART_QUANTITY) continue;
      if (typeof entry === 'string' && items.has(productId)) continue;
      const previous = items.get(productId)?.quantity ?? 0;
      items.set(productId, { productId, quantity: Math.min(MAX_CART_QUANTITY, previous + quantity) });
    }
    return [...items.values()];
  } catch {
    return [];
  }
}

export function createMarketCart(getStorage: () => CartStorage) {
  const initial: CartSnapshot = { items: [], hydrated: false, storageError: false };
  let snapshot = initial;
  const listeners = new Set<() => void>();

  function publish(next: CartSnapshot) {
    if (next.hydrated === snapshot.hydrated && next.storageError === snapshot.storageError
      && next.items.length === snapshot.items.length
      && next.items.every((item, index) => item.productId === snapshot.items[index].productId
        && item.quantity === snapshot.items[index].quantity)) return;
    snapshot = next;
    listeners.forEach(listener => listener());
  }

  function reload() {
    try {
      publish({ items: parseCartItems(getStorage().getItem(MARKET_CART_KEY)), hydrated: true, storageError: false });
    } catch {
      publish({ ...snapshot, hydrated: true, storageError: true });
    }
  }

  function save(items: readonly MarketCartItem[]) {
    let storageError = false;
    try {
      getStorage().setItem(MARKET_CART_KEY, JSON.stringify(items.map(({ productId, quantity }) => ({ productId, quantity }))));
    } catch {
      storageError = true;
    }
    publish({ items, hydrated: true, storageError });
  }

  return {
    getSnapshot: () => snapshot,
    getServerSnapshot: () => initial,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    hydrate() { if (!snapshot.hydrated) reload(); },
    reload,
    add(productId: string) {
      if (!/^[a-zA-Z0-9_-]{1,100}$/.test(productId)) return;
      if (!snapshot.hydrated) reload();
      const existing = snapshot.items.find(item => item.productId === productId);
      if (existing?.quantity === MAX_CART_QUANTITY) return;
      save(existing
        ? snapshot.items.map(item => item.productId === productId ? { productId, quantity: item.quantity + 1 } : item)
        : [...snapshot.items, { productId, quantity: 1 }]);
    },
    setQuantity(productId: string, quantity: number) {
      if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_CART_QUANTITY) return;
      if (!snapshot.hydrated) reload();
      if (!snapshot.items.some(item => item.productId === productId)) return;
      save(snapshot.items.map(item => item.productId === productId ? { productId, quantity } : item));
    },
    remove(productId: string) {
      if (!snapshot.hydrated) reload();
      save(snapshot.items.filter(item => item.productId !== productId));
    },
  };
}
