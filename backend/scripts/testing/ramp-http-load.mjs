import { randomUUID } from 'node:crypto';
import {
  baseUrl,
  getAccessToken,
  verifyTestDatabaseTarget,
} from './http-auth.mjs';

const path = process.env.LOAD_PATH;
if (!path?.startsWith('/') || path.startsWith('//')) {
  throw new Error(
    'Set LOAD_PATH to one local API path beginning with /; absolute URLs are rejected.',
  );
}
const method = (process.env.LOAD_METHOD ?? 'GET').toUpperCase();
if (!['GET', 'POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
  throw new Error('Unsupported HTTP method.');
}
const totalPerLevel = Number(process.env.REQUESTS_PER_LEVEL ?? 200);
if (
  !Number.isSafeInteger(totalPerLevel) ||
  totalPerLevel < 1 ||
  totalPerLevel > 2000
) {
  throw new Error('REQUESTS_PER_LEVEL must be an integer from 1 to 2000.');
}

const levels = [1, 5, 10, 20, 50, 100, 150, 200];
const databaseName = await verifyTestDatabaseTarget();
const token =
  path.startsWith('/health/') || path === '/health' || path === '/'
    ? undefined
    : await getAccessToken();
const latencies = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const percentile = (fraction) =>
    sorted[Math.max(0, Math.ceil(sorted.length * fraction) - 1)] ?? 0;
  return {
    averageMs:
      values.reduce((sum, value) => sum + value, 0) /
      Math.max(1, values.length),
    p50Ms: percentile(0.5),
    p95Ms: percentile(0.95),
    p99Ms: percentile(0.99),
    maxMs: sorted.at(-1) ?? 0,
  };
};

for (const concurrency of levels) {
  const statuses = new Map();
  const durations = [];
  let next = 0;
  const started = performance.now();
  const worker = async () => {
    while (true) {
      const index = next++;
      if (index >= totalPerLevel) return;
      let requestPath = path;
      let body;
      if (method !== 'GET' && path === '/progress/sessions') {
        body = {
          clientSessionId: randomUUID(),
          activityType: 'custom_quiz',
          durationSeconds: 60,
          answeredCount: 5,
          correctCount: 4,
        };
      } else if (method !== 'GET' && process.env.LOAD_BODY_JSON) {
        body = JSON.parse(process.env.LOAD_BODY_JSON);
      }
      const headers = {};
      if (token) headers.authorization = `Bearer ${token}`;
      if (body) headers['content-type'] = 'application/json';
      const requestStarted = performance.now();
      try {
        const response = await fetch(`${baseUrl}${requestPath}`, {
          method,
          headers,
          ...(body ? { body: JSON.stringify(body) } : {}),
          signal: AbortSignal.timeout(15000),
        });
        durations.push(performance.now() - requestStarted);
        statuses.set(response.status, (statuses.get(response.status) ?? 0) + 1);
        await response.arrayBuffer();
      } catch {
        durations.push(performance.now() - requestStarted);
        statuses.set('NETWORK_ERROR', (statuses.get('NETWORK_ERROR') ?? 0) + 1);
      }
    }
  };
  await Promise.all(
    Array.from({ length: Math.min(concurrency, totalPerLevel) }, worker),
  );
  const elapsedSeconds = (performance.now() - started) / 1000;
  const errors = [...statuses.entries()]
    .filter(
      ([status]) => typeof status !== 'number' || status < 200 || status >= 300,
    )
    .reduce((sum, [, count]) => sum + count, 0);
  const result = {
    path,
    database: databaseName,
    method,
    concurrency,
    requests: totalPerLevel,
    statusDistribution: Object.fromEntries(statuses),
    errorRate: errors / totalPerLevel,
    rps: totalPerLevel / elapsedSeconds,
    elapsedSeconds,
    ...latencies(durations),
  };
  console.log(JSON.stringify(result));
  if (result.errorRate > 0.01 || result.p95Ms > 1000) {
    console.log(
      JSON.stringify({
        stopped: true,
        reason: 'error rate exceeded 1% or P95 exceeded 1000 ms',
      }),
    );
    break;
  }
}
