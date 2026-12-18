import { configDefaults, defineConfig } from 'vitest/config';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

export default defineConfig({
  envDir: false,
  resolve: { tsconfigPaths: true },
  test: {
    globals: true,
    setupFiles: ['./test/setup.ts'],
    root: './',
    include: ['**/*.spec.ts'],
    exclude: [
      ...configDefaults.exclude,
      '**/.stryker-tmp/**',
      'tmp/**',
      'reports/**',
    ],
    coverage: {
      provider: 'v8',
      include: ['src/**/*.ts'],
      exclude: ['**/*.spec.ts', '**/*.d.ts'],
      reportsDirectory: join(
        process.env.RUNNER_TEMP ?? tmpdir(),
        'nihongo-coverage',
      ),
      reporter:
        process.env.GITHUB_ACTIONS === 'true'
          ? ['text', 'json-summary']
          : ['text'],
      reportOnFailure: true,
    },
  },
});
