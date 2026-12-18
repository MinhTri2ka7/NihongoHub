import { Client } from 'pg';
import { envConfig } from '../src/config/env.config.ts';

const [email, role, mode] = process.argv.slice(2);
if (
  !email ||
  !['user', 'admin'].includes(role) ||
  !['--apply', undefined].includes(mode)
) {
  console.error(
    'Usage: node scripts/set-user-role.mjs <email> <user|admin> [--apply]',
  );
  process.exit(1);
}
const client = new Client({ connectionString: envConfig.database.url });
try {
  await client.connect();
  if (mode !== '--apply') {
    const result = await client.query(
      'SELECT id FROM users WHERE lower(email) = lower($1)',
      [email],
    );
    console.log(
      `Dry run: ${result.rowCount} account(s) would receive role ${role}. Add --apply to write.`,
    );
  } else {
    const result = await client.query(
      'UPDATE users SET role = $1, updated_at = now() WHERE lower(email) = lower($2) RETURNING id',
      [role, email],
    );
    if (result.rowCount !== 1) throw new Error('Account not found');
    console.log(
      'Role updated. Sign in again to obtain a JWT with the new role. Existing JWTs remain valid until expiry.',
    );
  }
} catch {
  console.error(
    'Role update failed. Verify the account, connection and applied migrations.',
  );
  process.exitCode = 1;
} finally {
  await client.end();
}
