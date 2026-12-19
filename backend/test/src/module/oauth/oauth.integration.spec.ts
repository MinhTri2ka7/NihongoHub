import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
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
import { OAuthController } from '../../../../src/module/oauth/oauth.controller.js';
import { OAuthSigningService } from '../../../../src/module/oauth/oauth-signing.service.js';
import { OAuthDelegationService } from '../../../../src/module/oauth/oauth-delegation.service.js';
import {
  OAuthProtocolError,
  OAuthTokenService,
} from '../../../../src/module/oauth/oauth-token.service.js';

vi.mock('../../../../src/config/env.config.js', () => ({
  envConfig: {
    oauth: { issuer: 'https://api.example.com', clientId: 'codex' },
  },
}));

describe('OAuth HTTP endpoints', () => {
  let app: INestApplication;
  const tokens = { exchangeCode: vi.fn(), refresh: vi.fn(), revoke: vi.fn() };
  const signing = { jwks: vi.fn() };
  const delegation = { exchange: vi.fn() };
  beforeAll(async () => {
    const module = await Test.createTestingModule({
      controllers: [OAuthController],
      providers: [
        { provide: OAuthTokenService, useValue: tokens },
        { provide: OAuthSigningService, useValue: signing },
        { provide: OAuthDelegationService, useValue: delegation },
      ],
    }).compile();
    app = module.createNestApplication();
    await app.init();
  });
  afterAll(async () => app.close());
  beforeEach(() => vi.resetAllMocks());

  it('accepts form-encoded code exchanges and disables caching', async () => {
    tokens.exchangeCode.mockResolvedValue({
      access_token: 'synthetic',
      token_type: 'Bearer',
    });
    const response = await request(app.getHttpServer())
      .post('/oauth/token')
      .type('form')
      .send({
        grant_type: 'authorization_code',
        client_id: 'codex',
        resource: 'https://mcp.example.com/mcp',
        code: 'code',
        code_verifier: 'verifier',
        redirect_uri: 'http://127.0.0.1/callback',
      })
      .expect(200);
    expect(response.headers['cache-control']).toBe('no-store');
    expect(tokens.exchangeCode).toHaveBeenCalledWith({
      clientId: 'codex',
      resource: 'https://mcp.example.com/mcp',
      code: 'code',
      verifier: 'verifier',
      redirectUri: 'http://127.0.0.1/callback',
    });
  });

  it('returns OAuth errors for invalid grants and rejects JSON requests', async () => {
    tokens.refresh.mockRejectedValue(new OAuthProtocolError('invalid_grant'));
    await request(app.getHttpServer())
      .post('/oauth/token')
      .type('form')
      .send({
        grant_type: 'refresh_token',
        client_id: 'codex',
        resource: 'https://mcp.example.com/mcp',
        refresh_token: 'invalid',
      })
      .expect(400, { error: 'invalid_grant' });
    await request(app.getHttpServer())
      .post('/oauth/token')
      .send({})
      .expect(400, { error: 'invalid_request' });
  });

  it('serves public keys and revokes refresh sessions', async () => {
    signing.jwks.mockReturnValue({ keys: [{ kty: 'RSA' }] });
    await request(app.getHttpServer())
      .get('/oauth/jwks')
      .expect(200, { keys: [{ kty: 'RSA' }] });
    tokens.revoke.mockResolvedValue(undefined);
    await request(app.getHttpServer())
      .post('/oauth/revoke')
      .type('form')
      .send({ client_id: 'codex', token: 'synthetic' })
      .expect(200);
    expect(tokens.revoke).toHaveBeenCalledWith('synthetic', 'codex');
  });
});
