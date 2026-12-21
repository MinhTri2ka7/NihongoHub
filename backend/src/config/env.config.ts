import { config } from 'dotenv';
import { isEmail } from 'class-validator';

config({ path: ['.env.local', '.env'], quiet: true });

function readOAuthConfig() {
  const issuer = process.env.OAUTH_ISSUER?.trim() ?? '';
  const clientId = process.env.OAUTH_CLIENT_ID?.trim() ?? '';
  const resource = process.env.OAUTH_RESOURCE?.trim() ?? '';
  const consentUrl = process.env.OAUTH_CONSENT_URL?.trim() ?? '';
  const signingPrivateKey = (
    process.env.OAUTH_SIGNING_PRIVATE_KEY ?? ''
  ).replace(/\\n/g, '\n');
  const keyId = process.env.OAUTH_KEY_ID?.trim() || 'v1';
  const mcpClientId = process.env.OAUTH_MCP_CLIENT_ID?.trim() ?? '';
  const mcpClientSecret = process.env.OAUTH_MCP_CLIENT_SECRET ?? '';
  if (
    (mcpClientId || mcpClientSecret) &&
    (!/^[A-Za-z0-9_-]{1,100}$/.test(mcpClientId) ||
      !/^[A-Za-z0-9_-]{32,128}$/.test(mcpClientSecret))
  )
    throw new Error('OAuth MCP client credentials are invalid');
  const redirectUris = (process.env.OAUTH_REDIRECT_URIS ?? '')
    .split(',')
    .map((uri) => uri.trim())
    .filter(Boolean);
  if (
    !issuer &&
    !clientId &&
    !resource &&
    !redirectUris.length &&
    !signingPrivateKey &&
    !mcpClientId &&
    !consentUrl
  )
    return {
      issuer,
      clientId,
      resource,
      redirectUris,
      signingPrivateKey,
      keyId,
      mcpClientId,
      mcpClientSecret,
      consentUrl,
    };
  if (
    !issuer ||
    !resource ||
    !signingPrivateKey ||
    !/^[A-Za-z0-9_-]{1,32}$/.test(keyId) ||
    !/^[A-Za-z0-9_-]{1,100}$/.test(clientId) ||
    !redirectUris.length
  )
    throw new Error(
      'OAuth issuer, resource, client ID and redirect URIs are required together',
    );
  const validUrl = (value: string, isIssuer: boolean) => {
    try {
      const url = new URL(value);
      const loopback = ['127.0.0.1', '[::1]'].includes(url.hostname);
      return (
        !url.username &&
        !url.password &&
        !url.hash &&
        (!isIssuer || !url.search) &&
        (url.protocol === 'https:' || (url.protocol === 'http:' && loopback))
      );
    } catch {
      return false;
    }
  };
  if (
    !validUrl(issuer, true) ||
    !validUrl(resource, true) ||
    redirectUris.some((uri) => !validUrl(uri, false))
  )
    throw new Error('OAuth URLs must use HTTPS or HTTP loopback');
  if (consentUrl) {
    if (!/^\/(?:[A-Za-z0-9_~.-]+\/?)*$/.test(new URL(issuer).pathname))
      throw new Error('OAuth issuer path is invalid for metadata discovery');
    try {
      const url = new URL(consentUrl);
      if (
        url.username ||
        url.password ||
        url.search ||
        url.hash ||
        !(
          url.protocol === 'https:' ||
          (url.protocol === 'http:' &&
            ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))
        )
      )
        throw new Error();
    } catch {
      throw new Error(
        'OAuth consent URL must use HTTPS or HTTP loopback without query or fragment',
      );
    }
  }
  return {
    issuer: issuer.replace(/\/$/, ''),
    clientId,
    resource,
    redirectUris,
    signingPrivateKey,
    keyId,
    mcpClientId,
    mcpClientSecret,
    consentUrl,
  };
}

function readEmailConfig() {
  const flag = process.env.EMAIL_ENABLED ?? 'false';
  if (!['true', 'false'].includes(flag))
    throw new Error('EMAIL_ENABLED must be true or false');
  const enabled = flag === 'true';
  const settings = {
    enabled,
    apiKey: enabled ? (process.env.RESEND_API_KEY ?? '') : '',
    from: enabled ? (process.env.EMAIL_FROM ?? '') : '',
    timeoutMs: enabled ? Number(process.env.RESEND_TIMEOUT_MS ?? 15000) : 15000,
  };
  if (!enabled) return settings;
  const sender =
    settings.from.match(/^[^<>\r\n]{1,100}<([^<>\r\n]+)>$/)?.[1] ??
    settings.from;
  if (
    !settings.apiKey.trim() ||
    settings.apiKey !== settings.apiKey.trim() ||
    settings.apiKey.length > 512 ||
    /[\r\n]/.test(settings.apiKey) ||
    !isEmail(sender) ||
    /[\r\n]/.test(settings.from) ||
    !Number.isSafeInteger(settings.timeoutMs) ||
    settings.timeoutMs < 1 ||
    settings.timeoutMs > 120000
  )
    throw new Error('Email requires valid Resend settings and sender');
  return settings;
}

function readAuthConfig() {
  const key = process.env.AUTH_EMAIL_VERIFICATION_KEY ?? '';
  if (key && !/^[a-fA-F0-9]{64}$/.test(key)) {
    throw new Error('AUTH_EMAIL_VERIFICATION_KEY must be a 32-byte hex key');
  }
  if (key && key === process.env.JWT_SECRET) {
    throw new Error('Auth verification and JWT keys must be separate');
  }
  const keyId = process.env.AUTH_EMAIL_VERIFICATION_KEY_ID ?? 'v1';
  const ttl = process.env.AUTH_VERIFICATION_TOKEN_TTL_SECONDS ?? '300';
  const refreshIdle = process.env.AUTH_REFRESH_IDLE_TTL_SECONDS ?? '2592000';
  const refreshAbsolute =
    process.env.AUTH_REFRESH_ABSOLUTE_TTL_SECONDS ?? '7776000';
  const cookieSecureFlag =
    process.env.AUTH_REFRESH_COOKIE_SECURE ??
    (process.env.NODE_ENV === 'production' ? 'true' : 'false');
  const allowedOrigins = (
    process.env.AUTH_ALLOWED_ORIGINS ??
    'http://localhost:3001,http://localhost:5173'
  )
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);
  if (!/^[A-Za-z0-9_-]{1,32}$/.test(keyId)) {
    throw new Error('AUTH_EMAIL_VERIFICATION_KEY_ID must be a valid key ID');
  }
  if (!/^\d+$/.test(ttl) || Number(ttl) < 60 || Number(ttl) > 900) {
    throw new Error('AUTH_VERIFICATION_TOKEN_TTL_SECONDS must be 60 to 900');
  }
  if (
    !/^\d+$/.test(refreshIdle) ||
    Number(refreshIdle) < 60 ||
    Number(refreshIdle) > 7776000 ||
    !/^\d+$/.test(refreshAbsolute) ||
    Number(refreshAbsolute) < Number(refreshIdle) ||
    Number(refreshAbsolute) > 31536000
  )
    throw new Error('Auth refresh token TTL configuration is invalid');
  if (!['true', 'false'].includes(cookieSecureFlag))
    throw new Error('AUTH_REFRESH_COOKIE_SECURE must be true or false');
  for (const origin of allowedOrigins) {
    try {
      const parsed = new URL(origin);
      if (
        !['http:', 'https:'].includes(parsed.protocol) ||
        parsed.origin !== origin
      )
        throw new Error();
    } catch {
      throw new Error('AUTH_ALLOWED_ORIGINS must contain valid origins');
    }
  }
  return {
    emailVerificationKey: key,
    emailVerificationKeyId: keyId,
    verificationTokenTtlSeconds: Number(ttl),
    refreshIdleTtlSeconds: Number(refreshIdle),
    refreshAbsoluteTtlSeconds: Number(refreshAbsolute),
    refreshCookieSecure: cookieSecureFlag === 'true',
    allowedOrigins,
  };
}

function parseQueueUrls(value: string): Readonly<Record<string, string>> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch {
    throw new Error('SQS_QUEUE_URLS must be a JSON object of queue aliases');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('SQS_QUEUE_URLS must be a JSON object of queue aliases');
  }
  const entries = Object.entries(parsed);
  if (!entries.length) {
    throw new Error('SQS requires at least one queue alias');
  }
  const queueUrls: Record<string, string> = {};
  for (const [alias, queueUrl] of entries) {
    if (
      !/^[A-Za-z][A-Za-z0-9_-]{0,63}$/.test(alias) ||
      typeof queueUrl !== 'string'
    ) {
      throw new Error('SQS queue aliases and URLs must be valid');
    }
    try {
      const url = new URL(queueUrl);
      const name = url.pathname.split('/')[2] ?? '';
      if (
        url.protocol !== 'https:' ||
        url.username ||
        url.password ||
        url.search ||
        url.hash ||
        url.port ||
        queueUrl !== queueUrl.trim() ||
        !/^\/\d{12}\/[A-Za-z0-9_-]+$/.test(url.pathname) ||
        name.length > 80
      ) {
        throw new Error('Invalid queue URL');
      }
    } catch {
      throw new Error('SQS queue URLs must be valid HTTPS queue URLs');
    }
    queueUrls[alias] = queueUrl;
  }
  return Object.freeze(queueUrls);
}

function readLlmConfig() {
  const enabled = process.env.CLOUDFLARE_AI_ENABLED ?? 'false';
  const accountId = process.env.CLOUDFLARE_ACCOUNT_ID ?? '';
  const apiToken = process.env.CLOUDFLARE_AI_API_TOKEN ?? '';
  const model =
    process.env.CLOUDFLARE_AI_MODEL ??
    '@cf/deepseek-ai/deepseek-v4.1-flash-1214';
  const timeoutMs = Number(process.env.CLOUDFLARE_AI_TIMEOUT_MS ?? 60000);
  if (!['true', 'false'].includes(enabled)) {
    throw new Error('CLOUDFLARE_AI_ENABLED must be true or false');
  }
  if (
    enabled === 'true' &&
    (!/^[a-fA-F0-9]{32}$/.test(accountId) ||
      !apiToken ||
      apiToken !== apiToken.trim() ||
      /[\r\n]/.test(apiToken) ||
      !/^@cf\/[A-Za-z0-9_-]+\/[A-Za-z0-9][A-Za-z0-9._-]*$/.test(model) ||
      !Number.isSafeInteger(timeoutMs) ||
      timeoutMs < 1000 ||
      timeoutMs > 120000)
  ) {
    throw new Error(
      'Cloudflare AI requires a valid account, token, model and timeout',
    );
  }
  return { enabled: enabled === 'true', accountId, apiToken, model, timeoutMs };
}

const mcpEnabled = process.env.MCP_ENABLED ?? 'false';
if (!['true', 'false'].includes(mcpEnabled))
  throw new Error('MCP_ENABLED must be true or false');
const oauthConfig = readOAuthConfig();
if (
  mcpEnabled === 'true' &&
  (!oauthConfig.issuer || oauthConfig.resource !== `${oauthConfig.issuer}/mcp`)
)
  throw new Error(
    'MCP_ENABLED requires OAUTH_RESOURCE to equal OAUTH_ISSUER/mcp',
  );

export const envConfig = {
  oauth: oauthConfig,
  mcp: { enabled: mcpEnabled === 'true' },
  llm: readLlmConfig(),
  email: readEmailConfig(),
  auth: readAuthConfig(),
  nodeEnv: process.env.NODE_ENV ?? 'development',
  port: Number(process.env.PORT ?? 3000),
  requestLog: { directory: process.env.REQUEST_LOG_DIR ?? 'logs' },
  redis: {
    enabled: process.env.REDIS_ENABLED === 'true',
    host: process.env.REDIS_HOST ?? 'localhost',
    port: Number(process.env.REDIS_PORT ?? 6379),
    password: process.env.REDIS_PASSWORD ?? '',
  },
  database: {
    url: process.env.DATABASE_URL ?? '',
    poolMax: Number(process.env.DATABASE_POOL_MAX ?? 10),
    connectTimeoutMs: Number(process.env.DATABASE_CONNECT_TIMEOUT_MS ?? 5000),
    idleTimeoutMs: Number(process.env.DATABASE_IDLE_TIMEOUT_MS ?? 30000),
    queryTimeoutMs: Number(process.env.DATABASE_QUERY_TIMEOUT_MS ?? 10000),
  },
  jwt: {
    secret: process.env.JWT_SECRET ?? '',
    expiresInSeconds: Number(process.env.JWT_EXPIRES_IN_SECONDS ?? 900),
    issuer: process.env.JWT_ISSUER ?? 'nihongo-backend',
    audience: process.env.JWT_AUDIENCE ?? 'nihongo-client',
  },
  cloudwatch: {
    enabled: process.env.CLOUDWATCH_ENABLED === 'true',
    region: process.env.CLOUDWATCH_REGION ?? '',
    logGroup: process.env.CLOUDWATCH_LOG_GROUP ?? '',
    logStream: process.env.CLOUDWATCH_LOG_STREAM ?? '',
    credentials:
      process.env.AWS_ACCESS_KEY_ID && process.env.AWS_SECRET_ACCESS_KEY
        ? {
            accessKeyId: process.env.AWS_ACCESS_KEY_ID,
            secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
            ...(process.env.AWS_SESSION_TOKEN
              ? { sessionToken: process.env.AWS_SESSION_TOKEN }
              : {}),
          }
        : undefined,
  },
  r2: {
    enabled: process.env.R2_ENABLED === 'true',
    region: process.env.R2_REGION ?? 'auto',
    bucket: process.env.R2_BUCKET ?? '',
    endpoint: process.env.R2_ENDPOINT || undefined,
    forcePathStyle: process.env.R2_FORCE_PATH_STYLE === 'true',
    timeoutMs: Number(process.env.R2_TIMEOUT_MS ?? 5000),
    credentials:
      process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY
        ? {
            accessKeyId: process.env.R2_ACCESS_KEY_ID,
            secretAccessKey: process.env.R2_SECRET_ACCESS_KEY,
          }
        : undefined,
  },
  marketPayment: {
    bank: process.env.MARKET_PAYMENT_BANK ?? '',
    account: process.env.MARKET_PAYMENT_ACCOUNT ?? '',
    holder: process.env.MARKET_PAYMENT_HOLDER ?? '',
    store: process.env.MARKET_PAYMENT_STORE ?? 'NihongoHub',
  },
  sepay: {
    webhookSecret: process.env.SEPAY_WEBHOOK_SECRET ?? '',
  },
  queue: {
    enabled: process.env.SQS_ENABLED === 'true',
    region: process.env.SQS_REGION ?? process.env.AWS_REGION ?? '',
    timeoutMs: Number(process.env.SQS_TIMEOUT_MS ?? 5000),
    queueUrls:
      process.env.SQS_ENABLED === 'true'
        ? parseQueueUrls(process.env.SQS_QUEUE_URLS ?? '{}')
        : ({} as Readonly<Record<string, string>>),
  },
  swagger: {
    enabled:
      process.env.SWAGGER_ENABLED === undefined
        ? process.env.NODE_ENV !== 'production'
        : process.env.SWAGGER_ENABLED === 'true',
    path: process.env.SWAGGER_PATH ?? 'docs',
    title: process.env.SWAGGER_TITLE ?? 'Nihongo API',
    version: process.env.SWAGGER_VERSION ?? '1.0.0',
  },
  observe: {
    appKey: process.env.OBSERVE_APP_KEY ?? '',
    appSecret: process.env.OBSERVE_APP_SECRET ?? '',
  },
};
