import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { pool } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { issueTokens, revokeRefreshToken, rotateRefreshToken } from '../services/token.service.js';
import { HttpError } from '../utils/httpError.js';
import { slugify } from '../utils/slugify.js';
import * as schemas from '../validation/schemas.js';

const router = Router();

const RESTAURANT_COLUMNS = 'id, name, slug, email, phone, address, open_time, close_time';

async function uniqueSlug(name) {
  const base = slugify(name);
  const { rows } = await pool.query(
    "SELECT slug FROM restaurants WHERE slug = $1 OR slug LIKE $1 || '-%'",
    [base],
  );
  const taken = new Set(rows.map((r) => r.slug));
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n += 1;
  return `${base}-${n}`;
}

router.post('/register', validate(schemas.register), async (req, res) => {
  const { name, email, password, phone, address } = req.valid;

  const existing = await pool.query('SELECT 1 FROM restaurants WHERE email = $1', [email]);
  if (existing.rowCount) throw new HttpError(409, 'Email already registered');

  const passwordHash = await bcrypt.hash(password, 10);

  // Retry if a concurrent registration grabbed the same slug.
  for (let attempt = 0; ; attempt += 1) {
    const slug = await uniqueSlug(name);
    try {
      const { rows } = await pool.query(
        `INSERT INTO restaurants (name, slug, email, password_hash, phone, address)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING ${RESTAURANT_COLUMNS}`,
        [name, slug, email, passwordHash, phone, address],
      );
      const restaurant = rows[0];
      const tokens = await issueTokens(restaurant.id);
      return res.status(201).json({ ...tokens, restaurant });
    } catch (err) {
      if (err?.code === '23505' && err.constraint === 'restaurants_slug_key' && attempt < 5) continue;
      throw err;
    }
  }
});

router.post('/login', validate(schemas.login), async (req, res) => {
  const { email, password } = req.valid;
  const { rows } = await pool.query(
    `SELECT ${RESTAURANT_COLUMNS}, password_hash FROM restaurants WHERE email = $1`,
    [email],
  );
  const row = rows[0];
  if (!row || !(await bcrypt.compare(password, row.password_hash))) {
    throw new HttpError(401, 'Invalid email or password');
  }

  const { password_hash: _omit, ...restaurant } = row;
  const tokens = await issueTokens(restaurant.id);
  res.json({ ...tokens, restaurant });
});

router.post('/refresh', validate(schemas.refresh), async (req, res) => {
  res.json(await rotateRefreshToken(req.valid.refreshToken));
});

router.post('/logout', validate(schemas.refresh), async (req, res) => {
  await revokeRefreshToken(req.valid.refreshToken);
  res.status(204).end();
});

router.get('/me', requireAuth, async (req, res) => {
  const { rows } = await pool.query(`SELECT ${RESTAURANT_COLUMNS} FROM restaurants WHERE id = $1`, [
    req.restaurantId,
  ]);
  if (!rows[0]) throw new HttpError(401, 'Authentication required');
  res.json({ restaurant: rows[0] });
});

export default router;
