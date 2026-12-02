import { MODULE_METADATA } from '@nestjs/common/constants';
import { HttpException } from '@nestjs/common';
import { createCipheriv, randomBytes, randomUUID } from 'node:crypto';
import { envConfig } from '../../../../src/config/env.config.js';
import { AuthModule } from '../../../../src/module/auth/auth.module.js';
import { AuthPasswordService } from '../../../../src/module/auth/auth-password.service.js';
import { AuthVerificationTokenService } from '../../../../src/module/auth/auth-verification-token.service.js';
import type { VerificationInput } from '../../../../src/module/auth/dto/verification-token.dto.js';

vi.mock('../../../../src/config/env.config.js', () => ({
  envConfig: {
    auth: {
      emailVerificationKey: 'a'.repeat(64),
      emailVerificationKeyId: 'test-key',
      verificationTokenTtlSeconds: 300,
    },
  },
}));

const secret = 'JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP';
const passwordHash =
  '$argon2id$v=19$m=65536,t=3,p=1$c2FsdC1mb3ItdGVzdHMhIQ$dGVzdC1oYXNoLWZvci1wYXlsb2FkLXZhbGlkYXRpb24';
const registration: VerificationInput = {
  purpose: 'register',
  user: { email: 'learner@example.com', passwordHash },
  secret,
};
const reset: VerificationInput = {
  purpose: 'password-reset',
  user: {
    userId: '00000000-0000-4000-8000-000000000001',
    email: 'learner@example.com',
    credentialVersion: 2,
  },
  secret,
};

function payload() {
  const iat = Math.floor(Date.now() / 1000);
  return {
    ...registration,
    version: 1,
    jti: randomUUID(),
    iat,
    exp: iat + 300,
  };
}

// Independently seal malformed server payloads to exercise validation after GCM.
function seal(value: unknown): string {
  const nonce = randomBytes(12);
  const cipher = createCipheriv(
    'aes-256-gcm',
    Buffer.from('a'.repeat(64), 'hex'),
    nonce,
  );
  cipher.setAAD(Buffer.from('nihongo:auth:verification:v1:test-key'));
  const encrypted = Buffer.concat([
    cipher.update(typeof value === 'string' ? value : JSON.stringify(value)),
    cipher.final(),
  ]);
  return [
    'v1',
    'test-key',
    nonce.toString('base64url'),
    encrypted.toString('base64url'),
    cipher.getAuthTag().toString('base64url'),
  ].join('.');
}

function expectTokenError(
  action: () => unknown,
  code = 'INVALID_TOKEN',
  status = 401,
) {
  let error: unknown;
  try {
    action();
  } catch (value) {
    error = value;
  }
  expect(error).toBeInstanceOf(HttpException);
  expect((error as HttpException).getStatus()).toBe(status);
  expect((error as HttpException).getResponse()).toMatchObject({
    errorCode: code,
  });
  expect((error as Error).cause).toBeUndefined();
  expect(JSON.stringify(error)).not.toContain(secret);
  expect(JSON.stringify(error)).not.toContain(passwordHash);
  expect(JSON.stringify(error)).not.toContain('learner@example.com');
}

describe('AuthVerificationTokenService', () => {
  let service: AuthVerificationTokenService;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date('2026-11-25T00:00:00Z'));
    envConfig.auth.emailVerificationKey = 'a'.repeat(64);
    envConfig.auth.emailVerificationKeyId = 'test-key';
    envConfig.auth.verificationTokenTtlSeconds = 300;
    service = new AuthVerificationTokenService();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it.each([registration, reset])(
    'round-trips the $purpose payload without exposing its data',
    (input) => {
      const issued = service.issueToken(input);
      const value = service.readToken(issued.verificationToken, input.purpose);
      expect(issued.expiresIn).toBe(300);
      expect(value).toMatchObject(input);
      expect(value.version).toBe(1);
      expect(value.exp - value.iat).toBe(300);
      expect(value.jti).toMatch(/^[a-f\d-]{36}$/);
      expect(issued.verificationToken).not.toContain(secret);
      expect(issued.verificationToken).not.toContain(input.user.email);
      expect(issued.verificationToken).not.toContain(passwordHash);
    },
  );

  it('creates independent nonces and token IDs for repeated issuance', () => {
    const first = service.issueToken(registration).verificationToken;
    const second = service.issueToken(registration).verificationToken;
    expect(first.split('.')[2]).not.toBe(second.split('.')[2]);
    expect(service.readToken(first, 'register').jti).not.toBe(
      service.readToken(second, 'register').jti,
    );
  });

  it('rejects cross-purpose tokens and treats expiration as a hard boundary', () => {
    const { verificationToken } = service.issueToken(registration);
    expectTokenError(() =>
      service.readToken(verificationToken, 'password-reset'),
    );
    vi.setSystemTime(new Date('2026-11-25T00:04:59Z'));
    expect(service.readToken(verificationToken, 'register').purpose).toBe(
      'register',
    );
    vi.setSystemTime(new Date('2026-11-25T00:05:00Z'));
    expectTokenError(
      () => service.readToken(verificationToken, 'register'),
      'TOKEN_EXPIRED',
      410,
    );
  });

  it.each([2, 3, 4])('rejects tampering with envelope segment %i', (index) => {
    const parts = service.issueToken(registration).verificationToken.split('.');
    const bytes = Buffer.from(parts[index], 'base64url');
    bytes[0] ^= 1;
    parts[index] = bytes.toString('base64url');
    expectTokenError(() => service.readToken(parts.join('.'), 'register'));
  });

  it('rejects a different key even when the key ID is the same', () => {
    const { verificationToken } = service.issueToken(registration);
    envConfig.auth.emailVerificationKey = 'b'.repeat(64);
    const other = new AuthVerificationTokenService();
    expectTokenError(() => other.readToken(verificationToken, 'register'));
  });

  it('authenticates the key ID rather than accepting a relabeled header', () => {
    const parts = service.issueToken(registration).verificationToken.split('.');
    parts[1] = 'replacement-key';
    envConfig.auth.emailVerificationKeyId = 'replacement-key';
    const other = new AuthVerificationTokenService();
    expectTokenError(() => other.readToken(parts.join('.'), 'register'));
  });

  it.each([
    null,
    { ...registration, iat: 1 },
    { ...registration, jti: randomUUID() },
  ])(
    'rejects extra server-managed fields and invalid issue input (%#)',
    (input) => {
      expectTokenError(() => service.issueToken(input as VerificationInput));
    },
  );

  it.each([
    '',
    null,
    123,
    'x'.repeat(8193),
    'v1.test-key',
    'v2.test-key.AA.AA.AA',
    'v1.unknown-key.AA.AA.AA',
    'v1.test-key.AA.AA.AA.extra',
    'v1.test-key.@@.AA.AA',
  ])('rejects malformed envelopes (%#)', (token) => {
    expectTokenError(() => service.readToken(token, 'register'));
  });

  it('rejects alternate base64 encodings and invalid ciphertext or tag lengths', () => {
    const token = service.issueToken(registration).verificationToken;
    for (const [index, replacement] of [
      [2, token.split('.')[2] + '='],
      [2, Buffer.alloc(11).toString('base64url')],
      [3, Buffer.alloc(4097).toString('base64url')],
      [4, Buffer.alloc(15).toString('base64url')],
    ] as const) {
      const parts = token.split('.');
      parts[index] = replacement;
      expectTokenError(() => service.readToken(parts.join('.'), 'register'));
    }
  });

  it.each([
    { version: 2 },
    { jti: 'invalid-id' },
    { purpose: 'login' },
    { secret: 'invalid-secret' },
    { secret: secret.toLowerCase() },
    { iat: Number.MAX_SAFE_INTEGER },
    { exp: Number.MAX_SAFE_INTEGER },
    { exp: 0 },
    { extra: 'unexpected-field' },
    { user: { email: 'Learner@example.com', passwordHash } },
    { user: { email: 'bad-email', passwordHash } },
    { user: { email: 'learner@example.com', passwordHash: 'raw-password' } },
    { user: { ...registration.user, userId: reset.user } },
  ])('rejects authenticated payloads with invalid fields (%#)', (overrides) => {
    expectTokenError(() =>
      service.readToken(seal({ ...payload(), ...overrides }), 'register'),
    );
  });

  it.each(['not-json', 'null', '[]'])(
    'rejects authenticated non-payload plaintext (%#)',
    (value) => {
      expectTokenError(() => service.readToken(seal(value), 'register'));
    },
  );

  it.each([
    { ...reset.user, userId: 'not-a-uuid' },
    { ...reset.user, credentialVersion: -1 },
    { ...reset.user, credentialVersion: 1.5 },
    { ...reset.user, passwordHash },
  ])('rejects invalid reset identities (%#)', (user) => {
    expectTokenError(() =>
      service.readToken(
        seal({ ...payload(), ...reset, user }),
        'password-reset',
      ),
    );
  });

  it('refuses to issue a token with raw password or extra identity fields', () => {
    expectTokenError(() =>
      service.issueToken({
        ...registration,
        user: { email: 'learner@example.com', passwordHash: 'raw-password' },
      }),
    );
    expectTokenError(() =>
      service.issueToken({
        ...registration,
        password: 'raw-password',
      } as VerificationInput),
    );
  });

  it('fails closed when no encryption key is configured', () => {
    envConfig.auth.emailVerificationKey = '';
    expect(() => new AuthVerificationTokenService()).toThrow(
      'Auth verification encryption key is not configured',
    );
  });

  it('registers and exports the auth password and verification services', () => {
    const providers = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      AuthModule,
    );
    const exports = Reflect.getMetadata(MODULE_METADATA.EXPORTS, AuthModule);
    expect(providers).toContain(AuthPasswordService);
    expect(providers).toContain(AuthVerificationTokenService);
    expect(exports).toContain(AuthPasswordService);
    expect(exports).toContain(AuthVerificationTokenService);
  });
});
