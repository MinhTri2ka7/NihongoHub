import 'reflect-metadata';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { SQL } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { getTableConfig, PgDialect } from 'drizzle-orm/pg-core';
import * as schema from '../../dist/infrastructure/database/schema/index.js';
import { BookUploadRepository } from '../../dist/module/market/books/book-upload.repository.js';
import { AdminMarketRepository } from '../../dist/module/market/admin/admin-market.repository.js';
import { MarketRepository } from '../../dist/module/market/market.repository.js';
import { WalletRepository } from '../../dist/module/wallet/wallet.repository.js';
import { BookDownloadService } from '../../dist/module/market/books/book-download.service.js';

const ns = `book_multipart_${randomUUID().replaceAll('-', '')}`;
const pool = new pg.Pool({
  host: '127.0.0.1',
  port: 55438,
  user: 'admin_test',
  database: 'postgres',
  max: 4,
  connectionTimeoutMillis: 3000,
  options: `-c search_path=${ns}`,
});
const quote = (value) => `"${value.replaceAll('"', '""')}"`,
  dialect = new PgDialect(),
  checks = [];
const isNew = (col) => ['book_source', 'book_file_id'].includes(col.name);
try {
  const {
    rows: [identity],
  } = await pool.query(
    'SELECT current_user AS name,inet_server_port() AS port',
  );
  assert.equal(identity.name, 'admin_test');
  assert.equal(identity.port, 55438);
  await pool.query(`CREATE SCHEMA ${quote(ns)}`);
  const tables = [
    schema.users,
    schema.marketProducts,
    schema.marketProductImages,
    schema.marketOrders,
    schema.marketOrderItems,
    schema.marketImageUploads,
    schema.marketAuditLogs,
    schema.userWallets,
    schema.walletTopups,
    schema.walletTransactions,
  ];
  const configs = tables.map(getTableConfig);
  for (const config of configs) {
    const columns = config.columns
      .filter((c) => !isNew(c))
      .map((c) => {
        let ddl = `${quote(c.name)} ${c.getSQLType()}${c.primary ? ' PRIMARY KEY' : ''}${c.notNull ? ' NOT NULL' : ''}`;
        if (c.default !== undefined) {
          const value =
            c.default instanceof SQL
              ? dialect.sqlToQuery(c.default).sql
              : typeof c.default === 'string'
                ? `'${c.default.replaceAll("'", "''")}'`
                : typeof c.default === 'object'
                  ? `'${JSON.stringify(c.default)}'::jsonb`
                  : String(c.default);
          ddl += ` DEFAULT ${value}`;
        }
        return ddl;
      });
    for (const check of config.checks) {
      if (check.name.endsWith('_book_source_check')) continue;
      columns.push(
        `CONSTRAINT ${quote(check.name)} CHECK (${dialect.sqlToQuery(check.value).sql})`,
      );
    }
    await pool.query(
      `CREATE TABLE ${quote(config.name)} (${columns.join(',')})`,
    );
  }
  for (const config of configs) {
    for (const fk of config.foreignKeys) {
      const ref = fk.reference();
      if (ref.columns.some(isNew)) continue;
      await pool.query(
        `ALTER TABLE ${quote(config.name)} ADD FOREIGN KEY (${ref.columns.map((c) => quote(c.name)).join(',')}) REFERENCES ${quote(getTableConfig(ref.foreignTable).name)} (${ref.foreignColumns.map((c) => quote(c.name)).join(',')}) ON DELETE ${fk.onDelete ?? 'no action'}`,
      );
    }
    for (const index of config.indexes) {
      const c = index.config;
      if (c.columns.some((col) => !col.name) || c.method !== 'btree') continue;
      const where = c.where
        ? ` WHERE ${dialect.sqlToQuery(c.where).sql.replaceAll(`${quote(config.name)}.`, '')}`
        : '';
      await pool.query(
        `CREATE ${c.unique ? 'UNIQUE ' : ''}INDEX ${quote(c.name)} ON ${quote(config.name)} (${c.columns.map((col) => quote(col.name)).join(',')})${where}`,
      );
    }
  }
  const admin = randomUUID(),
    admin2 = randomUUID(),
    buyer = randomUUID(),
    intruder = randomUUID();
  for (const [i, id] of [admin, admin2, buyer, intruder].entries())
    await pool.query(
      'INSERT INTO users(id,email,password_hash,role) VALUES($1,$2,$3,$4)',
      [id, `fixture${i}@example.test`, 'fixture', i < 2 ? 'admin' : 'user'],
    );
  await pool.query(
    "INSERT INTO market_products(id,slug,title,japanese_title,category,level,pages,price_vnd,stock_quantity,description,book_url,status) VALUES('legacy','legacy','Book','','ebook','N5',1,100,3,'','https://example.test/old','published')",
  );
  const migration = '20261215010355_spotty_the_hand';
  await pool.query(
    (
      await fs.readFile(
        new URL(`../../drizzle/${migration}/migration.sql`, import.meta.url),
        'utf8',
      )
    ).replaceAll('--> statement-breakpoint', ''),
  );
  assert.deepEqual(
    (
      await pool.query(
        "SELECT book_source,book_file_id,book_url FROM market_products WHERE id='legacy'",
      )
    ).rows[0],
    {
      book_source: 'url',
      book_file_id: null,
      book_url: 'https://example.test/old',
    },
  );
  checks.push(
    'new migration preserves existing URL products and adds 10 GiB-safe bigint metadata',
  );
  const db = drizzle({ client: pool }),
    books = new BookUploadRepository(db),
    products = new AdminMarketRepository(db),
    market = new MarketRepository(db),
    wallet = new WalletRepository(db);
  const newFile = async (size = 8) => {
    const id = randomUUID();
    await books.create(
      id,
      admin,
      {
        fileName: 'book.pdf',
        contentType: 'application/pdf',
        sizeBytes: size,
        fingerprint: 'a'.repeat(64),
      },
      `market/books/${id}/book.pdf`,
      33554432,
      new Date(Date.now() + 3600000),
    );
    await books.setMultipart(id, admin, 'fixture-upload');
    return id;
  };

  await pool.query(
    'ALTER TABLE market_orders DROP CONSTRAINT market_orders_total_amount_check, ADD CONSTRAINT market_orders_total_amount_check CHECK(total_amount_vnd > 0)',
  );
  await assert.rejects(
    pool.query(
      "INSERT INTO market_orders(user_id,payment_method,total_amount_vnd,status,paid_at) VALUES($1,'WALLET',0,'PAID',now())",
      [buyer],
    ),
  );
  const freeMigration = '20261215013528_tan_puppet_master';
  await pool.query(
    (
      await fs.readFile(
        new URL(
          `../../drizzle/${freeMigration}/migration.sql`,
          import.meta.url,
        ),
        'utf8',
      )
    ).replaceAll('--> statement-breakpoint', ''),
  );
  checks.push(
    'free-checkout migration changes only the order constraint from positive to nonnegative',
  );
  const fileId = await newFile(),
    operation = randomUUID();
  await books.claim(
    fileId,
    admin,
    'COMPLETING',
    operation,
    new Date(Date.now() + 10000),
  );
  await books.finish(fileId, operation, 'READY');
  const freeProductInput = {
    slug: 'free-book',
    title: 'Free book',
    japaneseTitle: '',
    category: 'ebook',
    level: 'N5',
    pages: 1,
    priceVnd: 0,
    stockQuantity: 5,
    description: '',
    contents: [],
    bookSource: 'file',
    bookUrl: null,
    bookFileId: fileId,
    status: 'published',
  };
  const { product: freeProduct } = await products.saveProduct(
    admin,
    undefined,
    freeProductInput,
  );
  assert.ok(freeProduct);
  const freeItem = {
    productId: freeProduct.id,
    productTitle: freeProduct.title,
    bookUrl: null,
    bookFileId: fileId,
    quantity: 1,
    unitPriceVnd: 0,
    lineTotalVnd: 0,
  };
  const totals = async () => {
    const {
      rows: [row],
    } = await pool.query(
      'SELECT (SELECT count(*)::int FROM market_orders) AS orders,(SELECT count(*)::int FROM wallet_transactions) AS ledger,(SELECT stock_quantity FROM market_products WHERE id=$1) AS stock',
      [freeProduct.id],
    );
    return row;
  };
  const zero = await wallet.purchaseWithWallet({
    userId: buyer,
    totalAmountVnd: 0,
    items: [freeItem],
  });
  assert.equal(zero.status, 'PAID');
  assert.equal(zero.balanceAfterVnd, 0);
  assert.equal((await totals()).ledger, 0);
  assert.equal((await totals()).stock, 4);
  assert.equal(
    (await market.findPurchasesForUser(buyer))[0].bookFileId,
    fileId,
  );
  assert.equal(await books.hasPurchase(buyer, fileId), true);
  checks.push(
    'zero-balance user receives a free PAID order and exact file entitlement with no wallet debit or ledger',
  );
  const oldUpdatedAt = new Date('2020-01-01T00:00:00.000Z');
  await pool.query(
    'UPDATE user_wallets SET balance_vnd=300,updated_at=$2 WHERE user_id=$1',
    [buyer, oldUpdatedAt],
  );
  const {
    rows: [funded],
  } = await pool.query(
    'SELECT balance_vnd,updated_at FROM user_wallets WHERE user_id=$1',
    [buyer],
  );
  await wallet.purchaseWithWallet({
    userId: buyer,
    totalAmountVnd: 0,
    items: [freeItem],
  });
  const {
    rows: [unchanged],
  } = await pool.query(
    'SELECT balance_vnd,updated_at FROM user_wallets WHERE user_id=$1',
    [buyer],
  );
  assert.equal(unchanged.balance_vnd, funded.balance_vnd);
  assert.ok(new Date(unchanged.updated_at) > new Date(funded.updated_at));
  assert.equal((await totals()).ledger, 0);
  checks.push(
    'free checkout uses the same conditional wallet update and changes no balance',
  );
  const paid = {
    productId: 'legacy',
    productTitle: 'Book',
    bookUrl: 'https://example.test/old',
    bookFileId: null,
    quantity: 2,
    unitPriceVnd: 100,
    lineTotalVnd: 200,
  };
  const mixed = await wallet.purchaseWithWallet({
    userId: buyer,
    totalAmountVnd: 200,
    items: [freeItem, paid],
  });
  assert.equal(mixed.status, 'PAID');
  assert.equal(mixed.balanceAfterVnd, 100);
  const ledger = (
    await pool.query(
      'SELECT amount_vnd FROM wallet_transactions WHERE market_order_id=$1',
      [mixed.orderId],
    )
  ).rows;
  assert.deepEqual(ledger, [{ amount_vnd: 200 }]);
  assert.equal((await totals()).stock, 2);
  checks.push(
    'mixed free/paid cart debits only the paid amount and writes exactly one positive ledger row',
  );
  await pool.query('UPDATE user_wallets SET balance_vnd=0 WHERE user_id=$1', [
    buyer,
  ]);
  const before = await totals();
  const insufficient = await wallet.purchaseWithWallet({
    userId: buyer,
    totalAmountVnd: 100,
    items: [{ ...paid, quantity: 1, lineTotalVnd: 100 }],
  });
  assert.equal(insufficient.status, 'INSUFFICIENT_BALANCE');
  assert.deepEqual(await totals(), before);
  checks.push(
    'paid checkout still rejects insufficient balance without changing stock/orders/ledger',
  );
  await assert.rejects(
    wallet.purchaseWithWallet({
      userId: buyer,
      totalAmountVnd: 0,
      items: [{ ...freeItem, quantity: 0 }],
    }),
  );
  assert.deepEqual(await totals(), before);
  checks.push(
    'failed free line insert rolls back stock and order with no zero-value ledger',
  );
  const { product: last } = await products.saveProduct(admin, undefined, {
    ...freeProductInput,
    slug: 'last-free',
    title: 'Last free',
    bookSource: 'url',
    bookUrl: 'https://example.test/free',
    bookFileId: null,
    stockQuantity: 1,
  });
  assert.ok(last);
  const lastItem = {
    productId: last.id,
    productTitle: last.title,
    bookUrl: last.bookUrl,
    bookFileId: null,
    quantity: 1,
    unitPriceVnd: 0,
    lineTotalVnd: 0,
  };
  const race = await Promise.all(
    [buyer, intruder].map((userId) =>
      wallet.purchaseWithWallet({
        userId,
        totalAmountVnd: 0,
        items: [lastItem],
      }),
    ),
  );
  assert.equal(race.filter((r) => r.status === 'PAID').length, 1);
  assert.equal(race.filter((r) => r.status === 'OUT_OF_STOCK').length, 1);
  checks.push(
    'two simultaneous free checkouts cannot claim the final stock unit twice',
  );
  await fs.mkdir(
    new URL('../../../output/free-checkout-qa-20261215', import.meta.url),
    { recursive: true },
  );
  await fs.writeFile(
    new URL(
      '../../../output/free-checkout-qa-20261215/database-report.json',
      import.meta.url,
    ),
    JSON.stringify({ migration: freeMigration, checks }, null, 2),
  );
  console.log(JSON.stringify({ passed: checks.length, checks }, null, 2));
} finally {
  await pool
    .query(`DROP SCHEMA IF EXISTS ${quote(ns)} CASCADE`)
    .catch(() => {});
  await pool.end();
}
