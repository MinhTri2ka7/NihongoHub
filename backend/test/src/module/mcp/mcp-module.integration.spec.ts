import { type INestApplication } from '@nestjs/common';
import { connectMcpClient } from '@nestjs/mcp/testing';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { DatabaseService } from '../../../../src/infrastructure/database/database.service.js';
import { NihongoMcpModule } from '../../../../src/module/mcp/nihongo-mcp.module.js';
import { OAuthRepository } from '../../../../src/module/oauth/oauth.repository.js';
import { OAuthSigningService } from '../../../../src/module/oauth/oauth-signing.service.js';
import { AdminQuizService } from '../../../../src/module/quiz/admin/admin-quiz.service.js';

vi.mock('../../../../src/config/env.config.js', async (importOriginal) => {
  const original =
    await importOriginal<
      typeof import('../../../../src/config/env.config.js')
    >();
  const { generateKeyPairSync } = await import('node:crypto');
  const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
  return {
    ...original,
    envConfig: {
      ...original.envConfig,
      auth: {
        ...original.envConfig.auth,
        emailVerificationKey: '1'.repeat(64),
      },
      oauth: {
        ...original.envConfig.oauth,
        issuer: 'https://nihongo.example',
        resource: 'https://nihongo.example/mcp',
        clientId: 'test-codex',
        keyId: 'test',
        signingPrivateKey: privateKey
          .export({ type: 'pkcs8', format: 'pem' })
          .toString(),
      },
    },
  };
});

describe('NihongoMcpModule wiring', () => {
  let app: INestApplication;
  const findActiveGrant = vi.fn().mockResolvedValue({ scope: 'content:read' });
  const list = vi.fn().mockResolvedValue({ items: [] });

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [NihongoMcpModule],
    })
      .overrideProvider(DatabaseService)
      .useValue({})
      .overrideProvider(OAuthRepository)
      .useValue({ findActiveGrant })
      .overrideProvider(AdminQuizService)
      .useValue({ list })
      .compile();
    app = module.createNestApplication();
    await app.init();
  });

  afterAll(async () => {
    await app?.close();
  });

  it('publishes resource metadata and challenges unauthenticated requests', async () => {
    const metadata = await request(app.getHttpServer())
      .get('/.well-known/oauth-protected-resource/mcp')
      .set('Host', 'nihongo.example')
      .expect(200);
    expect(metadata.body.resource).toBe('https://nihongo.example/mcp');
    const challenge = await request(app.getHttpServer())
      .post('/mcp')
      .set('Host', 'nihongo.example')
      .send({})
      .expect(401);
    expect(challenge.headers['www-authenticate']).toContain(
      'resource_metadata=',
    );
  });

  it('verifies a signed OAuth token and calls the admin service directly', async () => {
    const token = app.get(OAuthSigningService).signAccessToken({
      userId: '11111111-1111-4111-8111-111111111111',
      sessionId: '22222222-2222-4222-8222-222222222222',
      clientId: 'test-codex',
      resource: 'https://nihongo.example/mcp',
      scope: 'content:read',
      expiresIn: 60,
    });
    const client = await connectMcpClient(app, {
      token,
      era: 'legacy',
      headers: { host: 'nihongo.example' },
    });
    try {
      const result = await client.callTool({
        name: 'list_quiz',
        arguments: { page: 2 },
      });
      expect(result.isError).not.toBe(true);
      expect(findActiveGrant).toHaveBeenCalled();
      expect(list).toHaveBeenCalledWith(expect.objectContaining({ page: 2 }));
    } finally {
      await client.close();
    }
  });
});
