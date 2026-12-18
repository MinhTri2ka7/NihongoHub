import { config } from 'dotenv';
import pg from 'pg';

config({ path: ['.env.local', '.env'], quiet: true });

export const databaseNamePattern = /^nihongo_stress_test_\d{8}$/;

export async function connectTestDatabase() {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString)
    throw new Error('Set DATABASE_URL to the dedicated test database.');

  const url = new URL(connectionString);
  const databaseName = decodeURIComponent(url.pathname.slice(1));
  if (!databaseNamePattern.test(databaseName)) {
    throw new Error(
      'Refusing operation: database name is not a dedicated stress-test database.',
    );
  }

  const pool = new pg.Pool({
    connectionString,
    max: 2,
    connectionTimeoutMillis: 5000,
    idleTimeoutMillis: 1000,
  });
  try {
    const result = await pool.query(
      "select current_database() as database_name, shobj_description(oid, 'pg_database') as marker from pg_database where datname = current_database()",
    );
    const expectedMarker = `codex-test-environment:${databaseName.replaceAll('_', '-')}`;
    if (
      result.rows[0]?.database_name !== databaseName ||
      result.rows[0]?.marker !== expectedMarker
    ) {
      throw new Error(
        'Refusing operation: dedicated test database marker did not match.',
      );
    }
    return { pool, databaseName };
  } catch (error) {
    await pool.end();
    throw error;
  }
}

export function readRunId(args = process.argv.slice(2)) {
  const index = args.indexOf('--run');
  const runId = index >= 0 ? args[index + 1] : undefined;
  if (!runId || !/^\d{8}-[a-f0-9]{8}$/.test(runId)) {
    throw new Error('Provide --run <YYYYMMDD-8hex-run-id>.');
  }
  return runId;
}
