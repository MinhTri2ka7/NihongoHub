import { randomUUID } from 'node:crypto';
import { baseUrl, getAccessToken } from './http-auth.mjs';

const concurrency = Number(process.env.RACE_CONCURRENCY ?? 20);
if (
  !Number.isSafeInteger(concurrency) ||
  concurrency < 2 ||
  concurrency > 200
) {
  throw new Error('RACE_CONCURRENCY must be from 2 to 200.');
}
const token = await getAccessToken();
const body = {
  clientSessionId: randomUUID(),
  activityType: 'custom_quiz',
  durationSeconds: 60,
  answeredCount: 5,
  correctCount: 4,
};
const responses = await Promise.all(
  Array.from({ length: concurrency }, async () => {
    try {
      const response = await fetch(`${baseUrl}/progress/sessions`, {
        method: 'POST',
        headers: {
          authorization: `Bearer ${token}`,
          'content-type': 'application/json',
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(15000),
      });
      const result = response.ok ? await response.json() : undefined;
      return { status: response.status, recorded: result?.recorded };
    } catch {
      return { status: 'NETWORK_ERROR' };
    }
  }),
);
const recordedCount = responses.filter((item) => item.recorded === true).length;
const expected =
  responses.every((item) => item.status === 200) && recordedCount === 1;
console.log(
  JSON.stringify({
    endpoint: 'POST /progress/sessions',
    concurrency,
    statusDistribution: Object.fromEntries(
      [...new Set(responses.map((item) => item.status))].map((status) => [
        status,
        responses.filter((item) => item.status === status).length,
      ]),
    ),
    recordedCount,
    idempotentRacePassed: expected,
  }),
);
if (!expected) process.exitCode = 1;
