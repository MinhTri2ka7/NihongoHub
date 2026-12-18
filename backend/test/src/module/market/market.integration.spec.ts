import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MarketController } from '../../../../src/module/market/market.controller.js';
import { MarketService } from '../../../../src/module/market/market.service.js';
import { JwtVerifyService } from '../../../../src/common/verifications/jwt-verify.service.js';

describe('MarketController HTTP integration', () => {
  let app: INestApplication;
  const market = {
    listPublishedProducts: vi.fn(),
    getPublishedProduct: vi.fn(),
    getPublishedProductImage: vi.fn(),
  };

  beforeEach(async () => {
    vi.resetAllMocks();
    const moduleRef = await Test.createTestingModule({
      controllers: [MarketController],
      providers: [
        { provide: MarketService, useValue: market },
        { provide: JwtVerifyService, useValue: { verifyToken: vi.fn() } },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.init();
  });

  afterEach(async () => app.close());

  it('serves the published product list without authentication', async () => {
    const payload = { items: [{ id: 'book-1', coverImagePath: null }] };
    market.listPublishedProducts.mockResolvedValue(payload);

    await request(app.getHttpServer())
      .get('/market/products')
      .expect(200, payload);
  });

  it('serves a product detail by slug', async () => {
    const product = { id: 'book-1', slug: 'n5', coverImagePath: null };
    market.getPublishedProduct.mockResolvedValue(product);

    await request(app.getHttpServer())
      .get('/market/products/n5')
      .expect(200, product);
    expect(market.getPublishedProduct).toHaveBeenCalledWith('n5');
  });

  it('streams an image with its content type', async () => {
    market.getPublishedProductImage.mockResolvedValue({
      body: Buffer.from('<svg/>'),
      contentType: 'image/svg+xml',
      contentLength: 6,
    });

    await request(app.getHttpServer())
      .get('/market/products/n5/images/5d3e6000-1178-4d8a-8db5-6f58fe310710')
      .expect('Content-Type', /image\/svg\+xml/)
      .expect(200);
  });

  it('documents public catalog routes in OpenAPI without bearer auth', () => {
    const document = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .addBearerAuth({ type: 'http', scheme: 'bearer' }, 'access-token')
        .build(),
    );
    const listOperation = document.paths['/market/products']?.get;
    expect(listOperation?.security).toBeUndefined();
    expect(document.paths['/market/products/{slug}']?.get).toBeDefined();
    expect(
      document.paths['/market/products/{slug}/images/{imageId}']?.get,
    ).toBeDefined();
  });
});
