import { tmpdir } from 'node:os';
import { join } from 'node:path';

const githubActions = process.env.GITHUB_ACTIONS === 'true';

export default {
  testRunner: 'vitest',
  plugins: ['@stryker-mutator/vitest-runner'],
  vitest: { configFile: 'vitest.config.ts', related: true },
  mutate: [
    'src/common/verifications/jwt-verify.service.ts',
    'src/common/middleware/request-logging.middleware.ts',
  ],
  ignorePatterns: [
    '**/.env',
    '**/.env.*',
    '/tmp/**',
    '/dist/**',
    '/coverage/**',
  ],
  concurrency: 2,
  timeoutMS: 10000,
  dryRunTimeoutMinutes: 5,
  tempDirName: join(tmpdir(), 'nihongo-stryker'),
  cleanTempDir: 'always',
  reporters: githubActions
    ? ['clear-text', 'progress', 'json']
    : ['clear-text', 'progress'],
  ...(githubActions
    ? {
        jsonReporter: {
          fileName: join(
            process.env.RUNNER_TEMP ?? tmpdir(),
            'nihongo-mutation.json',
          ),
        },
      }
    : {}),
  thresholds: { high: 80, low: 60, break: 0 },
};
