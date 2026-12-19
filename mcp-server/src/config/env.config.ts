import { z } from 'zod/v4';

export function readConfig(env: NodeJS.ProcessEnv = process.env) {
  return z.object({
    NIHONGO_API_URL: z.url().default('http://localhost:3000'),
    NIHONGO_ACCESS_TOKEN: z.string().optional(),
    NIHONGO_TIMEOUT_MS: z.coerce.number().int().min(1000).max(120000).default(15000),
  }).refine(({ NIHONGO_API_URL }) => {
    const url = new URL(NIHONGO_API_URL);
    return !url.username && !url.password && (url.protocol === 'https:' ||
      (url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)));
  }, 'NIHONGO_API_URL phải dùng HTTPS hoặc HTTP trên localhost.').parse(env);
}
