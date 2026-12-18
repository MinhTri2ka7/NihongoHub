import 'reflect-metadata';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import pg from 'pg';
import { SQL } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { getTableConfig, PgDialect } from 'drizzle-orm/pg-core';
import { AdminMarketRepository } from '../../dist/module/market/admin/admin-market.repository.js';
import { AdminWalletRepository } from '../../dist/module/wallet/admin/admin-wallet.repository.js';
import { AuthRepository } from '../../dist/module/auth/auth.repository.js';
import * as schema from '../../dist/infrastructure/database/schema/index.js';

// This runner only accepts the disposable cluster created for this task.
const ns = `admin_test_${randomUUID().replaceAll('-', '')}`;
const pool = new pg.Pool({
  host: '127.0.0.1',
  port: 55438,
  user: 'admin_test',
  database: 'postgres',
  max: 4,
  connectionTimeoutMillis: 3000,
  options: `-c search_path=${ns}`,
});
const quote = (value) => `"${value.replaceAll('"', '""')}"`;
const dialect = new PgDialect();
const checks = [];
const queries = [];
try {
  const {
    rows: [identity],
  } = await pool.query(
    'SELECT current_user AS name, inet_server_port() AS port',
  );
  assert.equal(identity.name, 'admin_test');
  assert.equal(identity.port, 55438);
  await pool.query(`CREATE SCHEMA ${quote(ns)}`);
  await pool.query(`SET search_path TO ${quote(ns)}`);
  const baseline = [
    schema.users,
    schema.marketProducts,
    schema.marketProductImages,
    schema.marketOrders,
    schema.marketOrderItems,
    schema.userWallets,
    schema.walletTopups,
    schema.walletTransactions,
    schema.refreshTokens,
  ];
  for (const table of baseline) {
    const config = getTableConfig(table);
    const columns = config.columns
      .filter((col) => !(config.name === 'users' && col.name === 'role'))
      .map((col) => {
        let value = `${quote(col.name)} ${col.getSQLType()}${col.primary ? ' PRIMARY KEY' : ''}${col.notNull ? ' NOT NULL' : ''}`;
        if (col.default !== undefined) {
          const def =
            col.default instanceof SQL
              ? dialect.sqlToQuery(col.default).sql
              : typeof col.default === 'string'
                ? `'${col.default.replaceAll("'", "''")}'`
                : typeof col.default === 'object'
                  ? `'${JSON.stringify(col.default)}'::jsonb`
                  : String(col.default);
          value += ` DEFAULT ${def}`;
        }
        return value;
      });
    await pool.query(
      `CREATE TABLE ${quote(config.name)} (${columns.join(',')})`,
    );
  }
  await pool.query(
    'CREATE UNIQUE INDEX products_slug_test ON market_products(slug)',
  );
  await pool.query(
    'CREATE UNIQUE INDEX images_position_test ON market_product_images(product_id,display_order)',
  );
  await pool.query(
    'CREATE UNIQUE INDEX images_cover_test ON market_product_images(product_id) WHERE is_cover',
  );
  const sql = await fs.readFile(
    new URL(
      '../../drizzle/20261214163541_handy_venus/migration.sql',
      import.meta.url,
    ),
    'utf8',
  );
  await pool.query(sql.replaceAll('--> statement-breakpoint', ''));
  await pool.query(
    await fs.readFile(
      new URL(
        '../../drizzle/20261214164736_colorful_typhoid_mary/migration.sql',
        import.meta.url,
      ),
      'utf8',
    ),
  );
  checks.push(
    'new migration applies to baseline schema in disposable PostgreSQL',
  );
  const db = drizzle({
    client: pool,
    logger: {
      logQuery(query, params) {
        queries.push({ query, params });
      },
    },
  });
  const repo = new AdminMarketRepository(db);
  const wallets = new AdminWalletRepository(db);
  const auth = new AuthRepository(db);
  const admin = randomUUID();
  const buyer = randomUUID();
  await pool.query(
    "INSERT INTO users(id,email,password_hash,role,email_verified_at) VALUES ($1,'admin@example.test','hash','admin',now()),($2,'buyer@example.test','hash','user',now())",
    [admin, buyer],
  );
  const input = {
    slug: 'alpha',
    title: 'Từ vựng 100%_N5',
    japaneseTitle: '単語',
    category: 'ebook',
    level: 'N5',
    pages: 100,
    priceVnd: 79000,
    stockQuantity: 10,
    description: 'Test',
    contents: ['A', 'B'],
    status: 'draft',
  };
  const first = await repo.saveProduct(admin, undefined, input);
  assert.ok(first.product);
  checks.push('product create and audit commit');
  const second = await repo.saveProduct(admin, undefined, {
    ...input,
    slug: 'beta',
    title: 'Từ vựng 100xxN5',
    status: 'published',
  });
  assert.ok(second.product);
  const third = await repo.saveProduct(admin, undefined, {
    ...input,
    slug: 'gamma',
    title: 'Từ vựng C',
    status: 'published',
  });
  assert.ok(third.product);
  const list1 = await repo.listProducts({ page: 1, pageSize: 2 });
  const list2 = await repo.listProducts({ page: 2, pageSize: 2 });
  assert.equal(list1.total, 3);
  assert.equal(list1.items.length, 2);
  assert.equal(list2.items.length, 1);
  assert.equal(
    new Set([...list1.items, ...list2.items].map((p) => p.id)).size,
    3,
  );
  assert.equal(
    (await repo.listProducts({ page: 1, pageSize: 20, status: 'published' }))
      .items.length,
    2,
  );
  assert.equal(
    (await repo.listProducts({ page: 1, pageSize: 20, search: '100%_' })).items
      .length,
    1,
  );
  checks.push(
    'ID-first pagination, status before limit, literal wildcard search',
  );
  const imageId = randomUUID();
  await repo.createUpload({
    id: imageId,
    createdBy: admin,
    objectKey: `market/uploads/${imageId}`,
    finalObjectKey: `market/images/${imageId}`,
    contentType: 'image/png',
    sizeBytes: 32,
    expiresAt: new Date(Date.now() + 600000),
  });
  assert.equal(
    (
      await repo.saveProduct(admin, first.product.id, {
        ...input,
        expectedUpdatedAt: first.product.updatedAt.toISOString(),
        coverImageId: imageId,
      })
    ).error,
    'image',
  );
  const transitions = await Promise.all([
    repo.transitionUpload(imageId, admin, 'READY'),
    repo.transitionUpload(imageId, admin, 'READY'),
  ]);
  assert.equal(transitions.filter(Boolean).length, 1);
  checks.push(
    'pending images cannot attach; concurrent READY transition has one winner',
  );
  const saved = await repo.saveProduct(admin, first.product.id, {
    ...input,
    expectedUpdatedAt: first.product.updatedAt.toISOString(),
    coverImageId: imageId,
  });
  assert.ok(saved.product);
  assert.equal(saved.product.coverImageId, imageId);
  const attempts = await Promise.all(
    [1, 2].map((value) =>
      repo.saveProduct(admin, first.product.id, {
        ...input,
        title: `Updated ${value}`,
        expectedUpdatedAt: saved.product.updatedAt.toISOString(),
      }),
    ),
  );
  assert.equal(attempts.filter((r) => r.product).length, 1);
  assert.equal(attempts.filter((r) => r.error === 'conflict').length, 1);
  checks.push(
    'cover attach atomic; competing product edits reject stale version',
  );
  await assert.rejects(repo.saveProduct(admin, undefined, input));
  const {
    rows: [auditCount],
  } = await pool.query(
    'SELECT count(*)::integer AS total FROM market_audit_logs',
  );
  assert.equal(auditCount.total, 5);
  assert.equal(
    (await repo.findUpload(imageId, admin)).productId,
    first.product.id,
  );
  checks.push('duplicate slug rolls back without extra product or audit');
  const order1 = randomUUID(),
    order2 = randomUUID();
  await pool.query(
    "INSERT INTO market_orders(id,user_id,total_amount_vnd,status,payment_method,paid_at) VALUES ($1,$3,158000,'PAID','WALLET',now()),($2,$3,79000,'PAID','WALLET',now())",
    [order1, order2, buyer],
  );
  await pool.query(
    "INSERT INTO market_order_items(order_id,product_id,product_title,quantity,unit_price_vnd,line_total_vnd) VALUES ($1,$3,'A',1,79000,79000),($1,$4,'B',1,79000,79000),($2,$3,'A',1,79000,79000)",
    [order1, order2, first.product.id, second.product.id],
  );
  const orderPage = await repo.listOrders({ page: 1, pageSize: 1 });
  const orderPage2 = await repo.listOrders({ page: 2, pageSize: 1 });
  assert.equal(orderPage.total, 2);
  assert.equal(orderPage.items.length, 1);
  assert.notEqual(orderPage.items[0].id, orderPage2.items[0].id);
  assert.equal((await repo.findOrder(order1)).items.length, 2);
  checks.push(
    'orders with multiple lines do not duplicate or split across pages',
  );
  await pool.query(
    'INSERT INTO user_wallets(user_id,balance_vnd) VALUES ($1,100000)',
    [buyer],
  );
  await pool.query(
    "INSERT INTO wallet_topups(user_id,amount_vnd,payment_code,status) VALUES ($1,100000,'TESTTOPUP','REVIEW_REQUIRED')",
    [buyer],
  );
  await pool.query(
    "INSERT INTO wallet_transactions(user_id,type,amount_vnd,balance_after_vnd,market_order_id) VALUES ($1,'DEBIT',79000,100000,$2)",
    [buyer, order2],
  );
  assert.equal(
    (await wallets.listWallets({ page: 1, pageSize: 20, search: 'buyer' }))
      .total,
    1,
  );
  assert.equal(
    (
      await wallets.listTopups({
        page: 1,
        pageSize: 20,
        status: 'REVIEW_REQUIRED',
      })
    ).total,
    1,
  );
  assert.equal(
    (await wallets.listTransactions({ page: 1, pageSize: 20, type: 'DEBIT' }))
      .total,
    1,
  );
  checks.push(
    'wallet, top-up and ledger pagination execute against PostgreSQL',
  );
  const session = await auth.createSession({
    userId: admin,
    sessionId: randomUUID(),
    tokenHash: 'old-hash',
    expectedPasswordHash: 'hash',
    expiresAt: new Date(Date.now() + 60000),
    absoluteExpiresAt: new Date(Date.now() + 120000),
  });
  assert.equal(session.role, 'admin');
  await pool.query("UPDATE users SET role='user' WHERE id=$1", [admin]);
  const refreshed = await auth.rotateRefreshToken({
    oldTokenHash: 'old-hash',
    newTokenHash: 'new-hash',
    now: new Date(),
    expiresAt: new Date(Date.now() + 60000),
  });
  assert.equal(refreshed.role, 'user');
  checks.push('session reads role and refresh picks up downgraded role');
  const listSql = queries.find(
    (q) => q.query.includes('page_ids') && q.query.includes('market_products'),
  );
  assert.match(listSql.query, /from \(select "id"/i);
  assert.ok(
    listSql.query.indexOf('limit') < listSql.query.indexOf('left join'),
  );
  const plan = await pool.query(
    `EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) ${listSql.query}`,
    listSql.params,
  );
  const output = {
    checks,
    query: listSql.query,
    plan: plan.rows[0]['QUERY PLAN'],
  };
  await fs.writeFile(
    new URL(
      '../../../output/admin-qa-20261214/database-report.json',
      import.meta.url,
    ),
    JSON.stringify(output, null, 2),
  );
  console.log(JSON.stringify({ passed: checks.length, checks }, null, 2));
} finally {
  await pool
    .query(`DROP SCHEMA IF EXISTS ${quote(ns)} CASCADE`)
    .catch(() => {});
  await pool.end();
}
