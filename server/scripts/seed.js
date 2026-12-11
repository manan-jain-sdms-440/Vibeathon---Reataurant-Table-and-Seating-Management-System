// Wipes all data and runs every seeder in database/seeders (filename order) in ONE transaction.
import { readdir } from 'node:fs/promises';
import { fileURLToPath, pathToFileURL } from 'node:url';
import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });

const dir = fileURLToPath(new URL('../database/seeders/', import.meta.url));
const files = (await readdir(dir)).filter((f) => /\.(m?js)$/.test(f)).sort();

const client = new pg.Client();
await client.connect();
try {
  await client.query('BEGIN');
  await client.query('TRUNCATE restaurants RESTART IDENTITY CASCADE');
  for (const file of files) {
    const mod = await import(pathToFileURL(dir + file).href);
    if (typeof mod.seed !== 'function') throw new Error(`${file} does not export seed(client)`);
    console.log(`✔ Running ${file}`);
    await mod.seed(client);
  }
  await client.query('COMMIT');
  console.log(`\n✔ Seeded ${files.length} seeder(s)`);
} catch (err) {
  await client.query('ROLLBACK').catch(() => {});
  console.error(`✖ Seeding failed: ${err.message}`);
  process.exitCode = 1;
} finally {
  await client.end();
}
