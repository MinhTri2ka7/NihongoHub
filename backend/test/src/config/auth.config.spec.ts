describe('auth envConfig', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('EMAIL_ENABLED', 'false');
    vi.stubEnv('AUTH_EMAIL_VERIFICATION_KEY', 'a'.repeat(64));
    vi.stubEnv('AUTH_EMAIL_VERIFICATION_KEY_ID', undefined);
    vi.stubEnv('AUTH_VERIFICATION_TOKEN_TTL_SECONDS', undefined);
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('uses a separate key, default key ID and five-minute token TTL', async () => {
    const { envConfig } = await import('../../../src/config/env.config.js');
    expect(envConfig.auth).toEqual({
      emailVerificationKey: 'a'.repeat(64),
      emailVerificationKeyId: 'v1',
      verificationTokenTtlSeconds: 300,
      refreshIdleTtlSeconds: 2592000,
      refreshAbsoluteTtlSeconds: 7776000,
      refreshCookieSecure: false,
      allowedOrigins: ['http://localhost:3001', 'http://localhost:5173'],
    });
  });

  it('allows no key until AuthModule is integrated', async () => {
    vi.stubEnv('AUTH_EMAIL_VERIFICATION_KEY', '');
    const { envConfig } = await import('../../../src/config/env.config.js');
    expect(envConfig.auth.emailVerificationKey).toBe('');
  });

  it.each(['60', '900'])(
    'accepts bounded TTL %s and a deployment key ID',
    async (ttl) => {
      vi.stubEnv('AUTH_VERIFICATION_TOKEN_TTL_SECONDS', ttl);
      vi.stubEnv('AUTH_EMAIL_VERIFICATION_KEY_ID', 'email-key_2026');
      const { envConfig } = await import('../../../src/config/env.config.js');
      expect(envConfig.auth.verificationTokenTtlSeconds).toBe(Number(ttl));
      expect(envConfig.auth.emailVerificationKeyId).toBe('email-key_2026');
    },
  );

  it.each([
    ['AUTH_EMAIL_VERIFICATION_KEY', 'private-bad-key'],
    ['AUTH_EMAIL_VERIFICATION_KEY_ID', 'private.key.with.dots'],
    ['AUTH_EMAIL_VERIFICATION_KEY_ID', 'x'.repeat(33)],
    ['AUTH_EMAIL_VERIFICATION_KEY_ID', ''],
    ['AUTH_VERIFICATION_TOKEN_TTL_SECONDS', '59'],
    ['AUTH_VERIFICATION_TOKEN_TTL_SECONDS', '901'],
    ['AUTH_VERIFICATION_TOKEN_TTL_SECONDS', '1.5'],
    ['AUTH_VERIFICATION_TOKEN_TTL_SECONDS', 'Infinity'],
    ['AUTH_VERIFICATION_TOKEN_TTL_SECONDS', ' 300'],
    ['AUTH_VERIFICATION_TOKEN_TTL_SECONDS', ''],
  ])(
    'rejects invalid %s without echoing the value (%#)',
    async (key, value) => {
      vi.stubEnv(key, value);
      const result = import('../../../src/config/env.config.js');
      await expect(result).rejects.toThrow();
      if (value.length > 4) await expect(result).rejects.not.toThrow(value);
    },
  );

  it('rejects using the JWT secret as the encryption key', async () => {
    vi.stubEnv('JWT_SECRET', 'a'.repeat(64));
    await expect(import('../../../src/config/env.config.js')).rejects.toThrow(
      'Auth verification and JWT keys must be separate',
    );
  });
});
