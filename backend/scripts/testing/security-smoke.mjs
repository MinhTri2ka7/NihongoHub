import { baseUrl, verifyTestDatabaseTarget } from './http-auth.mjs';

const email = process.env.TEST_LOGIN_EMAIL;
const password = process.env.TEST_LOGIN_PASSWORD;
if (!email || !password)
  throw new Error('Set test-only TEST_LOGIN_EMAIL and TEST_LOGIN_PASSWORD.');
const invalidToken = 'invalid.invalid.invalid';
const allowedOrigin =
  process.env.TEST_ALLOWED_ORIGIN ?? 'http://localhost:3001';
const checks = [];
const databaseName = await verifyTestDatabaseTarget();

async function request(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    signal: AbortSignal.timeout(15000),
  });
  const text = await response.text();
  let body;
  try {
    body = text ? JSON.parse(text) : undefined;
  } catch {
    body = undefined;
  }
  return { response, body };
}

async function expect(label, expected, path, options = {}) {
  const { response } = await request(path, options);
  const passed = response.status === expected;
  checks.push({ label, expected, actual: response.status, passed });
}

const protectedRoutes = [
  ['GET', '/users/me'],
  ['POST', '/vocabulary/quizzes'],
  ['GET', '/vocabulary/quizzes'],
  ['GET', '/vocabulary/topics'],
  ['POST', '/vocabulary/topics/stress-test/enrollment'],
  ['GET', '/quizzes'],
  ['GET', '/quizzes/00000000-0000-4000-8000-000000000000/questions'],
  ['GET', '/grammar/topics'],
  ['GET', '/grammar/topics/stress-test'],
  ['GET', '/progress/overview'],
  ['POST', '/progress/sessions'],
];
for (const [method, path] of protectedRoutes) {
  await expect(`missing JWT ${method} ${path}`, 401, path, { method });
  await expect(`invalid JWT ${method} ${path}`, 401, path, {
    method,
    headers: { authorization: `Bearer ${invalidToken}` },
  });
}

const badPassword = await request('/auth/login', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email, password: `${password}-wrong` }),
});
const unknownUser = await request('/auth/login', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email: 'not-registered@example.invalid', password }),
});
checks.push({
  label: 'login failures use same status and public message',
  expected: 401,
  actual: badPassword.response.status,
  passed:
    badPassword.response.status === 401 &&
    unknownUser.response.status === 401 &&
    badPassword.body?.message === unknownUser.body?.message,
});

await expect('refresh ignores token in request body', 401, '/auth/refresh', {
  method: 'POST',
  headers: { origin: allowedOrigin, 'content-type': 'application/json' },
  body: JSON.stringify({ refreshToken: 'A'.repeat(64) }),
});
await expect('refresh rejects unapproved Origin', 403, '/auth/refresh', {
  method: 'POST',
  headers: { origin: 'https://untrusted.example' },
});
await expect('logout without cookie is idempotent', 204, '/auth/logout', {
  method: 'POST',
  headers: { origin: allowedOrigin },
});

const login = await request('/auth/login', {
  method: 'POST',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ email, password }),
});
if (login.response.ok && typeof login.body?.accessToken === 'string') {
  const invalidProgress = await request('/progress/sessions', {
    method: 'POST',
    headers: {
      authorization: `Bearer ${login.body.accessToken}`,
      'content-type': 'application/json',
    },
    body: JSON.stringify({
      clientSessionId: 'not-a-uuid',
      activityType: 'custom_quiz',
      durationSeconds: -1,
      answeredCount: 2,
      correctCount: 3,
    }),
  });
  checks.push({
    label: 'progress rejects invalid DTO bounds and UUID',
    expected: 400,
    actual: invalidProgress.response.status,
    passed: invalidProgress.response.status === 400,
  });
} else {
  checks.push({
    label: 'valid test login for DTO security probe',
    passed: false,
    actual: login.response.status,
  });
}

const failed = checks.filter((item) => !item.passed);
console.log(
  JSON.stringify({
    suite: 'authorization and auth boundary smoke',
    database: databaseName,
    checks: checks.length,
    passed: checks.length - failed.length,
    failed,
  }),
);
if (failed.length) process.exitCode = 1;
