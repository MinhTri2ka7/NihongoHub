import { Client } from 'pg';
import { DeleteObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { envConfig } from '../src/config/env.config.ts';

const apply = process.argv.includes('--apply');
const settings = envConfig.r2;
const db = new Client({ connectionString: envConfig.database.url });
const storage = settings.enabled
  ? new S3Client({
      region: settings.region,
      endpoint: settings.endpoint,
      forcePathStyle: settings.forcePathStyle,
      credentials: settings.credentials,
    })
  : undefined;
try {
  await db.connect();
  if (apply && !storage) throw new Error('Storage disabled');
  await db.query('BEGIN');
  const { rows } =
    await db.query(`SELECT id, object_key, final_object_key, product_id, expires_at FROM market_image_uploads
    WHERE (product_id IS NULL AND expires_at < now() - interval '10 minutes')
       OR (status = 'READY' AND staging_cleaned_at IS NULL AND created_at < now() - interval '15 minutes')
    ORDER BY expires_at, id LIMIT 100 FOR UPDATE SKIP LOCKED`);
  const expired = rows.filter(
    (row) =>
      !row.product_id &&
      new Date(row.expires_at).getTime() < Date.now() - 600000,
  );
  if (apply && expired.length)
    await db.query(
      "UPDATE market_image_uploads SET status = 'EXPIRED' WHERE id = ANY($1::uuid[]) AND product_id IS NULL",
      [expired.map((row) => row.id)],
    );
  await db.query('COMMIT');
  if (apply)
    for (const row of rows) {
      const discard = expired.some((item) => item.id === row.id);
      for (const key of discard
        ? [row.object_key, row.final_object_key]
        : [row.object_key]) {
        if (
          !key.startsWith('market/uploads/') &&
          !key.startsWith('market/images/')
        )
          throw new Error('Unexpected prefix');
        await storage.send(
          new DeleteObjectCommand({ Bucket: settings.bucket, Key: key }),
          { abortSignal: AbortSignal.timeout(settings.timeoutMs) },
        );
      }
      if (discard)
        await db.query(
          "DELETE FROM market_image_uploads WHERE id = $1 AND product_id IS NULL AND status = 'EXPIRED'",
          [row.id],
        );
      else
        await db.query(
          'UPDATE market_image_uploads SET staging_cleaned_at = now() WHERE id = $1',
          [row.id],
        );
    }
  console.log(
    `${apply ? 'Cleaned' : 'Dry run:'} ${rows.length} image staging/expired upload record(s).`,
  );
} catch {
  await db.query('ROLLBACK').catch(() => {});
  console.error(
    'Image cleanup failed; no attached images are targeted. Retry after verifying infrastructure.',
  );
  process.exitCode = 1;
} finally {
  await db.end();
  storage?.destroy();
}
