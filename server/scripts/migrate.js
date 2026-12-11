// Applies pending SQL migrations from database/migrations in filename order.
// Each migration runs in its own transaction and is recorded in schema_migrations.
//   node scripts/migrate.js          -> apply pending migrations
//   node scripts/migrate.js --fresh  -> drop everything in schema "public", then apply all
import { readdir, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });

const dir = fileURLToPath(new URL('../database/migrations/', import.meta.url));
const fresh = process.argv.includes('--fresh');
const client = new pg.Client();

await client.connect();
try {
  if (fresh) {
    await client.query('DROP SCHEMA public CASCADE; CREATE SCHEMA public;');
    console.log('✔ Dropped schema "public" (fresh)');
  }
  await client.query(`CREATE TABLE IF NOT EXISTS schema_migrations (
    name       VARCHAR(255) PRIMARY KEY,
    applied_at TIMESTAMPTZ NOT NULL DEFAULT now()
  )`);
  const { rows } = await client.query('SELECT name FROM schema_migrations');
  const applied = new Set(rows.map((r) => r.name));
  const files = (await readdir(dir)).filter((f) => f.endsWith('.sql')).sort();

  let count = 0;
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = await readFile(dir + file, 'utf8');
    await client.query('BEGIN');
    try {
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
      await client.query('COMMIT');
      console.log(`✔ Applied ${file}`);
      count++;
    } catch (err) {
      await client.query('ROLLBACK');
      console.error(`✖ Failed ${file}: ${err.message}`);
      process.exitCode = 1;
      break;
    }
  }
  if (!process.exitCode) console.log(count ? `✔ ${count} migration(s) applied` : '✔ Database is up to date');
} finally {
  await client.end();
}
