import { connectTestDatabase } from './test-db.mjs';

const configuredBaseUrl = process.env.TEST_BASE_URL ?? 'http://localhost:3000';
const parsedBaseUrl = new URL(configuredBaseUrl);
if (
  parsedBaseUrl.protocol !== 'http:' ||
  !['localhost', '127.0.0.1', '[::1]', '::1'].includes(
    parsedBaseUrl.hostname,
  ) ||
  parsedBaseUrl.username ||
  parsedBaseUrl.password ||
  parsedBaseUrl.pathname !== '/' ||
  parsedBaseUrl.search ||
  parsedBaseUrl.hash
) {
  throw new Error(
    'Stress-test HTTP tools only allow a local, plain-HTTP API URL.',
  );
}
export const baseUrl = configuredBaseUrl.replace(/\/$/, '');

export async function verifyTestDatabaseTarget() {
  const { pool, databaseName } = await connectTestDatabase();
  await pool.end();
  return databaseName;
}

export async function getAccessToken() {
  await verifyTestDatabaseTarget();
  if (process.env.TEST_ACCESS_TOKEN) return process.env.TEST_ACCESS_TOKEN;
  const email = process.env.TEST_LOGIN_EMAIL;
  const password = process.env.TEST_LOGIN_PASSWORD;
  if (!email || !password) {
    throw new Error(
      'Set TEST_LOGIN_EMAIL and TEST_LOGIN_PASSWORD, or TEST_ACCESS_TOKEN.',
    );
  }
  const response = await fetch(`${baseUrl}/auth/login`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ email, password }),
    signal: AbortSignal.timeout(15000),
  });
  if (!response.ok)
    throw new Error(`Test login failed with HTTP ${response.status}.`);
  const body = await response.json();
  if (typeof body.accessToken !== 'string')
    throw new Error('Login response lacked an access token.');
  return body.accessToken;
}
