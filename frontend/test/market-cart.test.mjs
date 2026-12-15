import assert from 'node:assert/strict';
import test from 'node:test';
import { createMarketCart, MARKET_CART_KEY, MAX_CART_QUANTITY, parseCartItems } from '../src/features/market/services/market-cart.ts';

const catalogFixture = [
  { id: 'vocabulary-n5', priceVnd: 49000 },
  { id: 'grammar-n4', priceVnd: 39000 },
];

function setup(initial = null) {
  let saved = initial;
  const writes = [];
  const storage = {
    getItem: () => saved,
    setItem(key, value) { assert.equal(key, MARKET_CART_KEY); saved = value; writes.push(value); },
  };
  return { storage, writes, store: createMarketCart(() => storage), replace(value) { saved = value; } };
}

test('legacy ID-only carts restore with quantity one, then each add increments one row', () => {
  const { store, storage, writes } = setup('["grammar-n4"]');
  assert.equal(store.getServerSnapshot().hydrated, false);
  assert.deepEqual(store.getSnapshot().items, []);
  store.hydrate();
  assert.deepEqual(store.getSnapshot().items, [{ productId: 'grammar-n4', quantity: 1 }]);
  assert.equal(writes.length, 0);
  store.add('vocabulary-n5');
  store.add('vocabulary-n5');
  const expected = [{ productId: 'grammar-n4', quantity: 1 }, { productId: 'vocabulary-n5', quantity: 2 }];
  assert.deepEqual(JSON.parse(writes.at(-1)), expected);
  const restored = createMarketCart(() => storage);
  restored.hydrate();
  assert.deepEqual(restored.getSnapshot().items, expected);
  assert.deepEqual(store.getServerSnapshot().items, []);
});

test('cart strips prices and metadata, merges rows, and rejects malformed IDs and quantities', () => {
  assert.deepEqual(parseCartItems('{broken'), []);
  assert.deepEqual(parseCartItems('{"items":["x"]}'), []);
  assert.deepEqual(parseCartItems('["x","x",null,2,"","<script>","missing-product"]'), [{ productId: 'x', quantity: 1 }, { productId: 'missing-product', quantity: 1 }]);
  assert.deepEqual(parseCartItems(JSON.stringify([
    { productId: 'x', quantity: 2, priceVnd: 1000, title: 'Stale title' },
    { productId: 'x', quantity: 3 },
    { productId: 'bad', quantity: 0 }, { productId: 'bad', quantity: -1 },
    { productId: 'bad', quantity: 1.5 }, { productId: 'bad', quantity: '2' },
    { productId: 'bad', quantity: 100 }, { productId: '<script>', quantity: 1 },
  ])), [{ productId: 'x', quantity: 5 }]);
  const { store, writes } = setup();
  store.add('<script>');
  assert.equal(writes.length, 0);
});

test('quantity updates persist with bounds and unknown products are never inserted by an update', () => {
  const { store, writes } = setup();
  store.add('vocabulary-n5');
  store.setQuantity('vocabulary-n5', 4);
  assert.deepEqual(JSON.parse(writes.at(-1)), [{ productId: 'vocabulary-n5', quantity: 4 }]);
  for (const invalid of [0, -1, 100, 1.5, NaN, Infinity]) store.setQuantity('vocabulary-n5', invalid);
  store.setQuantity('missing-product', 3);
  assert.equal(writes.length, 2);
  store.setQuantity('vocabulary-n5', 1);
  assert.equal(store.getSnapshot().items[0].quantity, 1);
});

test('repeated additions stop at the supported quantity limit without duplicate rows', () => {
  const { store } = setup();
  for (let i = 0; i < MAX_CART_QUANTITY + 3; i++) store.add('vocabulary-n5');
  assert.deepEqual(store.getSnapshot().items, [{ productId: 'vocabulary-n5', quantity: MAX_CART_QUANTITY }]);
  assert.deepEqual(parseCartItems('[{"productId":"x","quantity":90},{"productId":"x","quantity":20}]'), [{ productId: 'x', quantity: 99 }]);
});

test('remove persists and external quantity changes notify subscribers without replacing unchanged snapshots', () => {
  const { store, writes, replace } = setup('["vocabulary-n5","grammar-n4"]');
  store.hydrate();
  let notifications = 0;
  const unsubscribe = store.subscribe(() => notifications++);
  store.remove('vocabulary-n5');
  assert.deepEqual(JSON.parse(writes[0]), [{ productId: 'grammar-n4', quantity: 1 }]);
  replace('[{"productId":"grammar-n4","quantity":3}]');
  store.reload();
  assert.equal(store.getSnapshot().items[0].quantity, 3);
  assert.equal(notifications, 2);
  const snapshot = store.getSnapshot();
  store.reload();
  assert.equal(store.getSnapshot(), snapshot);
  unsubscribe();
  store.remove('grammar-n4');
  assert.equal(notifications, 2);
});

test('storage failures preserve quantity edits in memory and report an error', () => {
  const store = createMarketCart(() => { throw new Error('Storage unavailable'); });
  store.hydrate();
  assert.equal(store.getSnapshot().hydrated, true);
  assert.equal(store.getSnapshot().storageError, true);
  store.add('vocabulary-n5');
  store.add('vocabulary-n5');
  store.setQuantity('vocabulary-n5', 4);
  assert.deepEqual(store.getSnapshot().items, [{ productId: 'vocabulary-n5', quantity: 4 }]);
  store.remove('vocabulary-n5');
  assert.deepEqual(store.getSnapshot().items, []);
  const writeFailure = createMarketCart(() => ({ getItem: () => '["grammar-n4"]', setItem() { throw new Error('Quota exceeded'); } }));
  writeFailure.add('vocabulary-n5');
  assert.equal(writeFailure.getSnapshot().storageError, true);
  assert.deepEqual(writeFailure.getSnapshot().items, [{ productId: 'grammar-n4', quantity: 1 }, { productId: 'vocabulary-n5', quantity: 1 }]);
});

test('restore and save never retain a stored price or extra product fields', () => {
  const { store, writes } = setup('[{"productId":"vocabulary-n5","quantity":2,"priceVnd":1,"title":"Outdated"}]');
  store.add('vocabulary-n5');
  assert.deepEqual(JSON.parse(writes.at(-1)), [{ productId: 'vocabulary-n5', quantity: 3 }]);
  const item = store.getSnapshot().items[0];
  const updatedCatalog = catalogFixture.map(product => ({ ...product, priceVnd: product.priceVnd + 10000 }));
  assert.equal(updatedCatalog.find(product => product.id === item.productId).priceVnd * item.quantity, (catalogFixture[0].priceVnd + 10000) * 3);
});
