import '../config/env.js';
import pg from 'pg';

// No connection string: pg reads PGHOST, PGPORT, PGUSER, PGPASSWORD and PGDATABASE from the environment.
export const pool = new pg.Pool();

pool.on('error', (err) => {
  console.error('Unexpected PostgreSQL pool error:', err.message);
});

export default pool;
