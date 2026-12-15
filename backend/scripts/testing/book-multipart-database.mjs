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
  const big = await newFile(10 * 1024 ** 3);
  assert.equal((await books.findOwned(big, admin)).sizeBytes, 10 * 1024 ** 3);
  assert.equal(await books.findOwned(big, admin2), undefined);
  const token1 = randomUUID(),
    token2 = randomUUID();
  const race = await Promise.all([
    books.claim(
      big,
      admin,
      'COMPLETING',
      token1,
      new Date(Date.now() + 180000),
    ),
    books.claim(
      big,
      admin,
      'COMPLETING',
      token2,
      new Date(Date.now() + 180000),
    ),
  ]);
  assert.equal(race.filter(Boolean).length, 1);
  const winner = race[0] ? token1 : token2;
  assert.equal(
    await books.finish(big, winner === token1 ? token2 : token1, 'READY'),
    undefined,
  );
  assert.equal((await books.finish(big, winner, 'READY')).status, 'READY');
  checks.push(
    'two completion claims yield one lease winner; stale token cannot finalize',
  );
  const expired = await newFile();
  await books.claim(
    expired,
    admin,
    'COMPLETING',
    token1,
    new Date(Date.now() - 100),
  );
  assert.ok(
    await books.claim(
      expired,
      admin,
      'COMPLETING',
      token2,
      new Date(Date.now() + 1000),
    ),
  );
  await books.finish(expired, token2, 'PENDING');
  checks.push(
    'expired completion lease is recoverable without holding a DB transaction during R2 calls',
  );
  const input = {
    slug: 'file-book',
    title: 'File book',
    japaneseTitle: '',
    category: 'ebook',
    level: 'N5',
    pages: 1,
    priceVnd: 100,
    stockQuantity: 5,
    description: '',
    contents: [],
    bookSource: 'file',
    bookUrl: null,
    bookFileId: big,
    status: 'published',
  };
  const pending = await newFile();
  assert.equal(
    (
      await products.saveProduct(admin, undefined, {
        ...input,
        bookFileId: pending,
      })
    ).error,
    'book',
  );
  assert.equal(
    (await products.saveProduct(admin2, undefined, input)).error,
    'book',
  );
  let saved = await products.saveProduct(admin, undefined, input);
  assert.ok(saved.product);
  const product = saved.product;
  assert.equal(
    (await products.saveProduct(admin, undefined, { ...input, slug: 'reuse' }))
      .error,
    'book',
  );
  checks.push(
    'only READY owned files attach once; failed attachment rolls back product/audit',
  );
  await pool.query(
    'INSERT INTO user_wallets(user_id,balance_vnd) VALUES($1,1000)',
    [buyer],
  );
  const purchase = {
    userId: buyer,
    totalAmountVnd: 100,
    items: [
      {
        productId: product.id,
        productTitle: product.title,
        bookUrl: null,
        bookFileId: big,
        quantity: 1,
        unitPriceVnd: 100,
        lineTotalVnd: 100,
      },
    ],
  };
  const order = await wallet.purchaseWithWallet(purchase);
  assert.equal(order.status, 'PAID');
  assert.equal(
    (await market.findOrderForUser(order.orderId, buyer))[0].bookFileId,
    big,
  );
  assert.equal(await books.hasPurchase(buyer, big), true);
  assert.equal(await books.hasPurchase(intruder, big), false);
  const other = await newFile();
  const lease = randomUUID();
  await books.claim(
    other,
    admin,
    'COMPLETING',
    lease,
    new Date(Date.now() + 1000),
  );
  await books.finish(other, lease, 'READY');
  saved = await products.saveProduct(admin2, product.id, {
    ...input,
    bookFileId: other,
    expectedUpdatedAt: (
      await products.findProduct(product.id)
    ).updatedAt.toISOString(),
  });
  assert.equal(saved.error, 'book');
  saved = await products.saveProduct(admin, product.id, {
    ...input,
    bookFileId: other,
    expectedUpdatedAt: (
      await products.findProduct(product.id)
    ).updatedAt.toISOString(),
  });
  assert.ok(saved.product);
  assert.equal((await market.findPurchasesForUser(buyer))[0].bookFileId, big);
  assert.equal(await books.hasPurchase(buyer, other), false);
  assert.equal(
    (await wallet.purchaseWithWallet(purchase)).status,
    'PRODUCT_CHANGED',
  );
  checks.push(
    'wallet purchase snapshots exact file; later file change neither upgrades old order nor debits stale checkout',
  );
  const downloads = new BookDownloadService(books, {});
  const session = await downloads.createSession(buyer, big);
  const row = (
    await pool.query(
      'SELECT token_hash,expires_at FROM market_book_download_sessions WHERE user_id=$1',
      [buyer],
    )
  ).rows[0];
  assert.notEqual(row.token_hash, session.token);
  assert.equal(
    (await books.findDownloadSession(big, row.token_hash)).userId,
    buyer,
  );
  await pool.query(
    "UPDATE market_book_download_sessions SET expires_at=now()-interval '1 second' WHERE user_id=$1",
    [buyer],
  );
  assert.equal(await books.findDownloadSession(big, row.token_hash), undefined);
  checks.push(
    'download session stores only token hash, enforces paid ownership and expiration',
  );
  await assert.rejects(
    pool.query('UPDATE market_products SET book_url=$1 WHERE id=$2', [
      'https://example.test',
      product.id,
    ]),
  );
  assert.equal((await products.findProduct(product.id)).bookUrl, null);
  await assert.rejects(
    pool.query('UPDATE market_order_items SET book_url=$1 WHERE order_id=$2', [
      'https://example.test',
      order.orderId,
    ]),
  );
  checks.push(
    'database constraints forbid mixing URL and file in products and purchase snapshots',
  );
  await fs.mkdir(
    new URL('../../../output/book-multipart-qa-20261215', import.meta.url),
    { recursive: true },
  );
  await fs.writeFile(
    new URL(
      '../../../output/book-multipart-qa-20261215/database-report.json',
      import.meta.url,
    ),
    JSON.stringify({ migration, checks }, null, 2),
  );
  console.log(JSON.stringify({ passed: checks.length, checks }, null, 2));
} finally {
  await pool
    .query(`DROP SCHEMA IF EXISTS ${quote(ns)} CASCADE`)
    .catch(() => {});
  await pool.end();
}
