import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import request from 'supertest';
import { Readable } from 'node:stream';
import { VerificationsModule } from '../../../../../src/common/verifications/verifications.module.js';
import { JwtSignService } from '../../../../../src/common/verifications/jwt-sign.service.js';
import { AuthGuard } from '../../../../../src/module/auth/auth.guard.js';
import { RolesGuard } from '../../../../../src/module/auth/roles.guard.js';
import { BookUploadController } from '../../../../../src/module/market/books/book-upload.controller.js';
import { BookUploadService } from '../../../../../src/module/market/books/book-upload.service.js';
import { BookDownloadController } from '../../../../../src/module/market/books/book-download.controller.js';
import { BookDownloadService } from '../../../../../src/module/market/books/book-download.service.js';
import { BookUploadRepository } from '../../../../../src/module/market/books/book-upload.repository.js';
import { R2StoreService } from '../../../../../src/infrastructure/storage/r2-store.service.js';
const id = '00000000-0000-4000-8000-000000000001',
  other = '00000000-0000-4000-8000-000000000002';
describe('Book multipart and native download HTTP', () => {
  let app: INestApplication, admin: string, user: string;
  const uploads = {
    create: vi.fn(),
    get: vi.fn(),
    partUrl: vi.fn(),
    complete: vi.fn(),
    abort: vi.fn(),
  };
  const repository = {
    findReady: vi.fn(),
    hasPurchase: vi.fn(),
    createDownloadSession: vi.fn(),
    findDownloadSession: vi.fn(),
  };
  const storage = { getObjectRange: vi.fn() };
  beforeEach(async () => {
    vi.resetAllMocks();
    for (const fn of Object.values(uploads))
      fn.mockResolvedValue({ fileId: id, status: 'PENDING' });
    repository.findReady.mockResolvedValue({
      id,
      fileName: '日本語.pdf',
      sizeBytes: 8,
      objectKey: 'private',
    });
    repository.hasPurchase.mockResolvedValue(true);
    repository.findDownloadSession.mockResolvedValue({ userId: other });
    storage.getObjectRange.mockResolvedValue({
      Body: Readable.from([Buffer.from('PDF-data')]),
      ContentLength: 8,
    });
    const module = await Test.createTestingModule({
      imports: [VerificationsModule],
      controllers: [BookUploadController, BookDownloadController],
      providers: [
        AuthGuard,
        RolesGuard,
        BookDownloadService,
        { provide: BookUploadService, useValue: uploads },
        { provide: BookUploadRepository, useValue: repository },
        { provide: R2StoreService, useValue: storage },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
    const signer = module.get(JwtSignService);
    admin = await signer.signToken({ sub: id, role: 'admin' });
    user = await signer.signToken({ sub: other, role: 'user' });
  });
  afterEach(async () => app.close());
  it.each([
    ['post', ''],
    ['get', `/${id}`],
    ['post', `/${id}/parts/1/url`],
    ['post', `/${id}/complete`],
    ['post', `/${id}/abort`],
  ])('requires signed admin JWT for %s upload %s', async (method, tail) => {
    for (const [token, status] of [
      [undefined, 401],
      [user, 403],
      [admin, method === 'post' && tail === '' ? 400 : 200],
    ] as const) {
      let req = (request(app.getHttpServer()) as any)[method](
        '/admin/market/books/uploads' + tail,
      );
      if (token) req = req.set('Authorization', `Bearer ${token}`);
      await req.expect(status);
    }
  });
  it('validates bounded file metadata and forbids injected owner/key/upload IDs', async () => {
    const input = {
      fileName: '日本語.pdf',
      contentType: 'application/pdf',
      sizeBytes: 10 * 1024 ** 3,
      fingerprint: 'a'.repeat(64),
    };
    await request(app.getHttpServer())
      .post('/admin/market/books/uploads')
      .set('Authorization', `Bearer ${admin}`)
      .send(input)
      .expect(201);
    expect(uploads.create).toHaveBeenCalledWith(id, input);
    for (const bad of [
      { ...input, sizeBytes: input.sizeBytes + 1 },
      { ...input, sizeBytes: '8' },
      { ...input, fileName: '../book.pdf' },
      { ...input, objectKey: 'overwrite' },
      { ...input, fingerprint: 'bad' },
    ])
      await request(app.getHttpServer())
        .post('/admin/market/books/uploads')
        .set('Authorization', `Bearer ${admin}`)
        .send(bad)
        .expect(400);
  });
  it('forwards renewal of a failed part to the same owner/session and rejects noninteger parts', async () => {
    await request(app.getHttpServer())
      .post(`/admin/market/books/uploads/${id}/parts/2/url`)
      .set('Authorization', `Bearer ${admin}`)
      .expect(200);
    expect(uploads.partUrl).toHaveBeenCalledWith(id, id, 2);
    await request(app.getHttpServer())
      .post(`/admin/market/books/uploads/${id}/parts/1.5/url`)
      .set('Authorization', `Bearer ${admin}`)
      .expect(400);
  });
  async function cookie() {
    const res = await request(app.getHttpServer())
      .post(`/market/books/${id}/download-session`)
      .set('Authorization', `Bearer ${user}`)
      .expect(201);
    expect(res.body).not.toHaveProperty('token');
    expect(res.headers['set-cookie'][0]).toContain('HttpOnly');
    expect(res.headers['set-cookie'][0]).toContain(
      `Path=/market/books/${id}/download`,
    );
    return res.headers['set-cookie'][0].split(';')[0];
  }
  it('sets a private cookie then streams a native attachment without a bearer token in the URL', async () => {
    const token = await cookie();
    const response = await request(app.getHttpServer())
      .get(`/market/books/${id}/download`)
      .set('Cookie', token)
      .expect(200);
    expect(response.headers['content-disposition']).toContain(
      "filename*=UTF-8''%E6%97%A5",
    );
    expect(response.headers['content-length']).toBe('8');
    expect(response.headers['cache-control']).toBe('private, no-store');
    expect(response.body.toString()).toBe('PDF-data');
  });
  it('serves HEAD without fetching R2 and supports resumable 206 with a valid Content-Range', async () => {
    const token = await cookie();
    await request(app.getHttpServer())
      .head(`/market/books/${id}/download`)
      .set('Cookie', token)
      .expect(200);
    expect(storage.getObjectRange).not.toHaveBeenCalled();
    storage.getObjectRange.mockResolvedValue({
      Body: Readable.from([Buffer.from('data')]),
      ContentLength: 4,
      ContentRange: 'bytes 4-7/8',
    });
    const res = await request(app.getHttpServer())
      .get(`/market/books/${id}/download`)
      .set('Cookie', token)
      .set('Range', 'bytes=4-')
      .expect(206);
    expect(res.headers['content-range']).toBe('bytes 4-7/8');
    expect(res.body.toString()).toBe('data');
  });
  it('returns 416 with resource size and denies missing/expired cookies and unpaid users', async () => {
    const token = await cookie();
    const invalid = await request(app.getHttpServer())
      .get(`/market/books/${id}/download`)
      .set('Cookie', token)
      .set('Range', 'bytes=99-')
      .expect(416);
    expect(invalid.headers['content-range']).toBe('bytes */8');
    await request(app.getHttpServer())
      .get(`/market/books/${id}/download`)
      .expect(401);
    repository.hasPurchase.mockResolvedValue(false);
    await request(app.getHttpServer())
      .get(`/market/books/${id}/download`)
      .set('Cookie', token)
      .expect(404);
  });
  it('documents cookie and JWT security, part renewal, and streamed status codes', () => {
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder()
        .addBearerAuth({ type: 'http', scheme: 'bearer' }, 'access-token')
        .addCookieAuth(
          'bookDownload',
          { type: 'apiKey', in: 'cookie' },
          'book-download',
        )
        .build(),
    );
    expect(
      doc.paths['/admin/market/books/uploads/{id}/parts/{partNumber}/url']?.post
        ?.responses['200'],
    ).toHaveProperty('content');
    expect(doc.paths['/market/books/{fileId}/download']?.get?.security).toEqual(
      [{ 'book-download': [] }],
    );
    expect(
      doc.paths['/market/books/{fileId}/download']?.get?.responses,
    ).toHaveProperty('206');
    expect(
      doc.paths['/market/books/{fileId}/download']?.get?.responses,
    ).toHaveProperty('416');
    expect(
      doc.paths['/market/books/{fileId}/download-session']?.post?.security,
    ).toEqual([{ 'access-token': [] }]);
  });
});
