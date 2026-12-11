import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const here = path.dirname(fileURLToPath(import.meta.url));

// server/.env, resolved absolutely so it works from any cwd.
// Real environment variables win (override defaults to false), so `PORT=3901 node src/index.js` works.
dotenv.config({ path: path.resolve(here, '../../.env'), quiet: true });

const origins = (process.env.CLIENT_ORIGIN || 'http://localhost:3900')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

// jsonwebtoken treats a bare numeric string as milliseconds; treat it as seconds instead.
// ACCESS_TOKEN_TTL: "15m", "900", "900s", "2h", "1d" -> seconds (default 15 minutes).
const UNIT_SECONDS = { s: 1, m: 60, h: 3600, d: 86400 };
const ttlMatch = /^(\d+)\s*([smhd]?)$/i.exec((process.env.ACCESS_TOKEN_TTL || '15m').trim());
const accessTokenTtlSeconds = ttlMatch
  ? Number(ttlMatch[1]) * UNIT_SECONDS[(ttlMatch[2] || 's').toLowerCase()]
  : 15 * 60;

export const config = {
  port: Number(process.env.PORT) || 8090,
  clientOrigin: origins.length === 1 ? origins[0] : origins,
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || 'tableguard-dev-access-secret',
  accessTokenTtlSeconds,
  // A session is a fixed window from sign-in; refreshing never extends it.
  sessionTtlHours: Number(process.env.SESSION_TTL_HOURS) || 24,
};

export default config;
