// Creates the database named in PGDATABASE if it does not exist yet.
// Connects to "template1" because this server has no "postgres" maintenance DB.
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import pg from 'pg';

dotenv.config({ path: fileURLToPath(new URL('../.env', import.meta.url)), quiet: true });

const dbName = process.env.PGDATABASE;
const admin = new pg.Client({ database: 'template1' });

await admin.connect();
const { rowCount } = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [dbName]);
if (rowCount === 0) {
  await admin.query(`CREATE DATABASE "${dbName.replace(/"/g, '""')}"`);
  console.log(`✔ Database "${dbName}" created`);
} else {
  console.log(`✔ Database "${dbName}" already exists`);
}
await admin.end();
