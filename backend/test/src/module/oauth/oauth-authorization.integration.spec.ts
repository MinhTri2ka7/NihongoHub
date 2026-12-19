import type { INestApplication } from '@nestjs/common';
import { UnauthorizedException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { createHash, randomUUID } from 'node:crypto';
import request from 'supertest';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { JwtVerifyService } from '../../../../src/common/verifications/jwt-verify.service.js';
import { RedisService } from '../../../../src/infrastructure/redis/redis.service.js';
import {
  OAuthAuthorizationController,
  OAuthMetadataController,
} from '../../../../src/module/oauth/oauth-authorization.controller.js';
import { OAuthAuthorizationService } from '../../../../src/module/oauth/oauth-authorization.service.js';
import { OAuthRepository } from '../../../../src/module/oauth/oauth.repository.js';
import { OAuthService } from '../../../../src/module/oauth/oauth.service.js';

vi.mock('../../../../src/config/env.config.js', () => ({
  envConfig: {
    oauth: {
      issuer: 'https://api.example.com',
      resource: 'https://mcp.example.com/mcp',
      clientId: 'codex',
      redirectUris: ['http://127.0.0.1:1234/callback'],
      consentUrl: 'http://localhost:3001/oauth/consent',
    },
  },
}));

describe('OAuth authorization and consent', () => {
  let app: INestApplication;
  let codes: OAuthService;
  const admin = randomUUID();
  const store = new Map<string, string>();
  const redis = {
    set: vi.fn(async (key: string, value: string) => {
      store.set(key, value);
    }),
    get: vi.fn(async (key: string) => store.get(key) ?? null),
    take: vi.fn(async (key: string) => {
      const value = store.get(key) ?? null;
      store.delete(key);
      return value;
    }),
  };
  const repository = { isCurrentAdmin: vi.fn() };
  const jwt = {
    verifyToken: vi.fn(async (token: string) => {
      if (token === 'admin-token') return { sub: admin, role: 'admin' };
      if (token === 'user-token') return { sub: randomUUID(), role: 'user' };
      throw new UnauthorizedException();
    }),
  };
  const verifier = 'a'.repeat(43);
  const query = {
    response_type: 'code',
    client_id: 'codex',
    redirect_uri: 'http://127.0.0.1:1234/callback',
    resource: 'https://mcp.example.com/mcp',
    scope: 'content:read content:write',
    state: 'client-state',
    code_challenge_method: 'S256',
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
  };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [OAuthAuthorizationController, OAuthMetadataController],
      providers: [
        OAuthAuthorizationService,
        OAuthService,
        { provide: RedisService, useValue: redis },
        { provide: OAuthRepository, useValue: repository },
        { provide: JwtVerifyService, useValue: jwt },
      ],
    }).compile();
    codes = module.get(OAuthService);
    app = module.createNestApplication();
    await app.init();
  });
  afterAll(async () => {
    await app?.close();
  });
  beforeEach(() => {
    store.clear();
    vi.clearAllMocks();
    repository.isCurrentAdmin.mockResolvedValue(true);
  });
  async function start() {
    const response = await request(app.getHttpServer())
      .get('/oauth/authorize')
      .query(query)
      .expect(302);
    const location = new URL(response.headers.location);
    expect(location.origin + location.pathname).toBe(
      'http://localhost:3001/oauth/consent',
    );
    expect(response.headers['cache-control']).toBe('no-store');
    return location.searchParams.get('requestId')!;
  }
  it('publishes metadata and documents the routes', async () => {
    const response = await request(app.getHttpServer())
      .get('/.well-known/oauth-authorization-server')
      .expect(200);
    expect(response.body).toMatchObject({
      issuer: 'https://api.example.com',
      authorization_endpoint: 'https://api.example.com/oauth/authorize',
      code_challenge_methods_supported: ['S256'],
    });
    const doc = SwaggerModule.createDocument(
      app,
      new DocumentBuilder().addBearerAuth(undefined, 'access-token').build(),
    );
    expect(doc.paths['/oauth/authorize']?.get).toBeDefined();
    expect(doc.paths['/oauth/consent']?.post?.security).toBeDefined();
  });
  it('approves once and issues a code bound to the original PKCE request', async () => {
    const requestId = await start();
    await request(app.getHttpServer())
      .post('/oauth/consent/details')
      .set('Authorization', 'Bearer admin-token')
      .send({ requestId })
      .expect(200)
      .expect(({ body }) =>
        expect(body).toMatchObject({
          clientId: 'codex',
          scopes: ['content:read', 'content:write'],
        }),
      );
    const response = await request(app.getHttpServer())
      .post('/oauth/consent')
      .set('Authorization', 'Bearer admin-token')
      .send({ requestId, approved: true, scope: 'market:read' })
      .expect(200);
    const callback = new URL(response.body.redirectTo);
    expect(callback.searchParams.get('state')).toBe(query.state);
    const code = callback.searchParams.get('code')!;
    const grant = await codes.consumeCode({
      code,
      verifier,
      clientId: query.client_id,
      redirectUri: query.redirect_uri,
      resource: query.resource,
    });
    expect(grant).toMatchObject({
      userId: admin,
      scopes: ['content:read', 'content:write'],
    });
    await expect(
      codes.consumeCode({
        code,
        verifier,
        clientId: query.client_id,
        redirectUri: query.redirect_uri,
        resource: query.resource,
      }),
    ).rejects.toThrow();
    await request(app.getHttpServer())
      .post('/oauth/consent')
      .set('Authorization', 'Bearer admin-token')
      .send({ requestId, approved: true })
      .expect(400);
  });
  it('returns access_denied and state when the admin declines', async () => {
    const requestId = await start();
    const response = await request(app.getHttpServer())
      .post('/oauth/consent')
      .set('Authorization', 'Bearer admin-token')
      .send({ requestId, approved: false })
      .expect(200);
    const callback = new URL(response.body.redirectTo);
    expect(callback.searchParams.get('error')).toBe('access_denied');
    expect(callback.searchParams.get('state')).toBe(query.state);
    expect(callback.searchParams.has('code')).toBe(false);
  });
  it('rejects invalid requests without redirecting', async () => {
    for (const change of [
      { redirect_uri: 'https://evil.example/callback' },
      { client_id: 'other' },
      { resource: 'https://evil.example' },
      { scope: 'content:admin' },
      { code_challenge_method: 'plain' },
      { code_challenge: 'short' },
      { state: '' },
      { response_type: 'token' },
      { scope: 'content:read content:read' },
    ]) {
      const response = await request(app.getHttpServer())
        .get('/oauth/authorize')
        .query({ ...query, ...change })
        .expect(400);
      expect(response.headers.location).toBeUndefined();
    }
    expect(store.size).toBe(0);
  });
  it('requires a current admin and a boolean decision', async () => {
    const requestId = await start();
    await request(app.getHttpServer())
      .post('/oauth/consent')
      .send({ requestId, approved: true })
      .expect(401);
    await request(app.getHttpServer())
      .post('/oauth/consent')
      .set('Authorization', 'Bearer user-token')
      .send({ requestId, approved: true })
      .expect(403);
    repository.isCurrentAdmin.mockResolvedValue(false);
    await request(app.getHttpServer())
      .post('/oauth/consent')
      .set('Authorization', 'Bearer admin-token')
      .send({ requestId, approved: true })
      .expect(403);
    repository.isCurrentAdmin.mockResolvedValue(true);
    await request(app.getHttpServer())
      .post('/oauth/consent')
      .set('Authorization', 'Bearer admin-token')
      .send({ requestId, approved: 'true' })
      .expect(400);
    await request(app.getHttpServer())
      .post('/oauth/consent')
      .set('Authorization', 'Bearer admin-token')
      .send({ requestId: 'x', approved: true })
      .expect(400);
  });
  it('allows only one concurrent consent and rejects expired requests', async () => {
    const requestId = await start();
    const send = () =>
      request(app.getHttpServer())
        .post('/oauth/consent')
        .set('Authorization', 'Bearer admin-token')
        .send({ requestId, approved: false });
    const responses = await Promise.all([send(), send()]);
    expect(responses.map((r) => r.status).sort()).toEqual([200, 400]);
    const expired = await start();
    store.clear();
    await request(app.getHttpServer())
      .post('/oauth/consent/details')
      .set('Authorization', 'Bearer admin-token')
      .send({ requestId: expired })
      .expect(400);
  });
});
