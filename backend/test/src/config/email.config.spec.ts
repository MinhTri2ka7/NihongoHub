describe('email envConfig', () => {
  beforeEach(() => {
    vi.resetModules();
    vi.stubEnv('EMAIL_ENABLED', 'true');
    vi.stubEnv('RESEND_API_KEY', 're_test-only-key');
    vi.stubEnv('EMAIL_FROM', 'Example Team <sender@example.com>');
    vi.stubEnv('RESEND_TIMEOUT_MS', '1000');
    vi.stubEnv('AUTH_EMAIL_VERIFICATION_KEY', 'a'.repeat(64));
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('maps Resend configuration and a separate auth verification key', async () => {
    const { envConfig } = await import('../../../src/config/env.config.js');
    expect(envConfig.email).toMatchObject({
      enabled: true,
      apiKey: 're_test-only-key',
      timeoutMs: 1000,
    });
    expect(envConfig.auth.emailVerificationKey).toHaveLength(64);
  });

  it('ignores Resend credentials while disabled', async () => {
    vi.stubEnv('EMAIL_ENABLED', 'false');
    vi.stubEnv('RESEND_API_KEY', 'invalid-private-setting');
    const { envConfig } = await import('../../../src/config/env.config.js');
    expect(envConfig.email).toMatchObject({
      enabled: false,
      apiKey: '',
    });
  });

  it.each([
    ['EMAIL_ENABLED', 'yes'],
    ['RESEND_API_KEY', ''],
    ['RESEND_API_KEY', ' private-key '],
    ['RESEND_API_KEY', 'private-key\r\nunsafe'],
    ['RESEND_API_KEY', 'k'.repeat(513)],
    ['EMAIL_FROM', 'not-an-email'],
    ['EMAIL_FROM', 'sender@example.com\r\nBcc: another@example.com'],
    ['RESEND_TIMEOUT_MS', '0'],
    ['RESEND_TIMEOUT_MS', '120001'],
    ['AUTH_EMAIL_VERIFICATION_KEY', 'invalid-private-key'],
  ])('rejects invalid %s without echoing its value', async (key, value) => {
    vi.stubEnv(key, value);
    const result = import('../../../src/config/env.config.js');
    await expect(result).rejects.toThrow();
    if (value.length > 6) await expect(result).rejects.not.toThrow(value);
  });
});
