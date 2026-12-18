import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminMarketController } from '../../../../../src/module/market/admin/admin-market.controller.js';
import { AdminMarketService } from '../../../../../src/module/market/admin/admin-market.service.js';
import { AdminWalletController } from '../../../../../src/module/wallet/admin/admin-wallet.controller.js';
import { AdminWalletService } from '../../../../../src/module/wallet/admin/admin-wallet.service.js';
import { JwtSignService } from '../../../../../src/common/verifications/jwt-sign.service.js';
import { VerificationsModule } from '../../../../../src/common/verifications/verifications.module.js';
import { AuthGuard } from '../../../../../src/module/auth/auth.guard.js';
import { RolesGuard } from '../../../../../src/module/auth/roles.guard.js';

const product = {
  slug: 'tu-vung-n5',
  title: 'Từ vựng N5',
  japaneseTitle: '単語',
  category: 'ebook',
  level: 'N5',
  pages: 100,
  priceVnd: 79000,
  stockQuantity: 10,
  description: '',
  contents: [],
  status: 'draft',
};
describe('Admin market and wallet HTTP / signed JWT authorization', () => {
  let app: INestApplication;
  let admin: string;
  let user: string;
  let legacy: string;
  const market = {
    listProducts: vi.fn(),
    saveProduct: vi.fn(),
    requestImageUpload: vi.fn(),
    confirmImage: vi.fn(),
    overview: vi.fn(),
    listOrders: vi.fn(),
    listAudit: vi.fn(),
  };
  const wallet = {
    listWallets: vi.fn(),
    listTransactions: vi.fn(),
    listTopups: vi.fn(),
    overview: vi.fn(),
  };
  beforeEach(async () => {
    vi.resetAllMocks();
    const module = await Test.createTestingModule({
      imports: [VerificationsModule],
      controllers: [AdminMarketController, AdminWalletController],
      providers: [
        AuthGuard,
        RolesGuard,
        { provide: AdminMarketService, useValue: market },
        { provide: AdminWalletService, useValue: wallet },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
    const signer = module.get(JwtSignService);
    admin = await signer.signToken({
      sub: '00000000-0000-4000-8000-000000000001',
      role: 'admin',
    });
    user = await signer.signToken({
      sub: '00000000-0000-4000-8000-000000000002',
      role: 'user',
    });
    legacy = await signer.signToken({
      sub: '00000000-0000-4000-8000-000000000003',
    });
    market.listProducts.mockResolvedValue({
      items: [],
      page: 1,
      pageSize: 20,
      total: 0,
    });
  });
  afterEach(async () => {
    await app?.close();
  });
  it.each([
    '/admin/market/products',
    '/admin/market/overview',
    '/admin/market/orders',
    '/admin/market/audit-logs',
    '/admin/wallet/wallets',
    '/admin/wallet/transactions',
    '/admin/wallet/top-ups',
    '/admin/wallet/overview',
  ])('rejects missing, user, legacy and forged tokens on %s', async (path) => {
    await request(app.getHttpServer()).get(path).expect(401);
    for (const token of [user, legacy])
      await request(app.getHttpServer())
        .get(path)
        .set('Authorization', `Bearer ${token}`)
        .expect(403);
    const parts = user.split('.');
    parts[1] = Buffer.from(
      JSON.stringify({ sub: 'attacker', role: 'admin' }),
    ).toString('base64url');
    await request(app.getHttpServer())
      .get(path)
      .set('Authorization', `Bearer ${parts.join('.')}`)
      .expect(401);
    expect(market.listProducts).not.toHaveBeenCalled();
  });
  it('accepts an admin JWT and validates page/filter before service', async () => {
    await request(app.getHttpServer())
      .get('/admin/market/products?page=2&pageSize=5&status=draft')
      .set('Authorization', `Bearer ${admin}`)
      .expect(200);
    expect(market.listProducts).toHaveBeenCalledWith(
      expect.objectContaining({ page: 2, pageSize: 5, status: 'draft' }),
    );
    market.listProducts.mockClear();
    for (const query of [
      'page=0',
      'pageSize=101',
      'status=deleted',
      'role=admin',
      'category=anything',
    ]) {
      await request(app.getHttpServer())
        .get(`/admin/market/products?${query}`)
        .set('Authorization', `Bearer ${admin}`)
        .expect(400);
    }
    expect(market.listProducts).not.toHaveBeenCalled();
  });
  it('rejects upload requests without admin role or valid metadata', async () => {
    await request(app.getHttpServer())
      .post('/admin/market/images/upload-url')
      .set('Authorization', `Bearer ${user}`)
      .send({})
      .expect(403);
    for (const body of [
      { fileName: 'x.svg', contentType: 'image/svg+xml', sizeBytes: 10 },
      { fileName: 'x.jpg', contentType: 'image/jpeg', sizeBytes: 5242881 },
      {
        fileName: 'x.jpg',
        contentType: 'image/jpeg',
        sizeBytes: 12,
        objectKey: 'overwrite',
      },
    ]) {
      await request(app.getHttpServer())
        .post('/admin/market/images/upload-url')
        .set('Authorization', `Bearer ${admin}`)
        .send(body)
        .expect(400);
    }
    expect(market.requestImageUpload).not.toHaveBeenCalled();
  });
  it('creates products under authenticated identity and forbids role injection', async () => {
    market.saveProduct.mockResolvedValue({ id: 'new', ...product });
    await request(app.getHttpServer())
      .post('/admin/market/products')
      .set('Authorization', `Bearer ${admin}`)
      .send(product)
      .expect(201);
    expect(market.saveProduct).toHaveBeenCalledWith(
      '00000000-0000-4000-8000-000000000001',
      undefined,
      expect.objectContaining(product),
    );
    await request(app.getHttpServer())
      .post('/admin/market/products')
      .set('Authorization', `Bearer ${admin}`)
      .send({ ...product, role: 'admin' })
      .expect(400);
  });
  it('documents bearer security, DTOs and failure statuses for all admin routes', () => {
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().addBearerAuth(undefined, 'access-token').build(),
    );
    for (const item of Object.values(doc.paths))
      for (const operation of Object.values(item!)) {
        if (
          !operation ||
          typeof operation !== 'object' ||
          !('responses' in operation)
        )
          continue;
        expect(operation.security).toEqual([{ 'access-token': [] }]);
        expect(operation.responses).toHaveProperty('401');
        expect(operation.responses).toHaveProperty('403');
      }
    const upload = doc.paths['/admin/market/images/upload-url']?.post;
    expect(upload?.responses).toHaveProperty('201');
    expect(upload?.requestBody).toBeDefined();
    expect(doc.components?.schemas?.SaveAdminProductDto).toMatchObject({
      required: expect.arrayContaining(['stockQuantity']),
    });
    expect(doc.components?.schemas?.AdminProductsDto).toMatchObject({
      properties: expect.objectContaining({ items: expect.any(Object) }),
    });
  });
});
