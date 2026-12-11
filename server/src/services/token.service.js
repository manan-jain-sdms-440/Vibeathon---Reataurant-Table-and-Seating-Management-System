import crypto from 'node:crypto';
import jwt from 'jsonwebtoken';
import { config } from '../config/env.js';
import { pool } from '../db/pool.js';
import { HttpError } from '../utils/httpError.js';

const SESSION_EXPIRED = 'Session expired, please sign in again';

const sha256 = (value) => crypto.createHash('sha256').update(value).digest('hex');

/** Access JWT valid for ACCESS_TOKEN_TTL, but never beyond the session's expiry. */
export function signAccessToken(restaurantId, sessionExpiresAt) {
  const nowSec = Math.floor(Date.now() / 1000);
  let exp = nowSec + config.accessTokenTtlSeconds;
  if (sessionExpiresAt) exp = Math.min(exp, Math.floor(new Date(sessionExpiresAt).getTime() / 1000));
  return jwt.sign({ sub: restaurantId, exp }, config.jwtAccessSecret, { algorithm: 'HS256' });
}

/** Returns the restaurant id; throws jsonwebtoken errors (TokenExpiredError, JsonWebTokenError, ...). */
export function verifyAccessToken(token) {
  const payload = jwt.verify(token, config.jwtAccessSecret, { algorithms: ['HS256'] });
  const restaurantId = Number(payload?.sub);
  if (!Number.isInteger(restaurantId) || restaurantId <= 0) {
    throw new jwt.JsonWebTokenError('invalid subject');
  }
  return restaurantId;
}

/**
 * Stores a new refresh token. `expiresAt` null = new session (now + SESSION_TTL_HOURS);
 * otherwise the given expiry is kept (rotation never extends a session).
 */
async function createRefreshToken(db, restaurantId, expiresAt = null) {
  const refreshToken = crypto.randomBytes(48).toString('hex');
  const { rows } = await db.query(
    `INSERT INTO refresh_tokens (restaurant_id, token_hash, expires_at)
     VALUES ($1, $2, COALESCE($3::timestamptz, now() + make_interval(hours => $4::int)))
     RETURNING expires_at`,
    [restaurantId, sha256(refreshToken), expiresAt, config.sessionTtlHours],
  );
  return { refreshToken, sessionExpiresAt: rows[0].expires_at };
}

/**
 * New access token + new stored refresh token.
 * Login/register: omit `sessionExpiresAt` to start a fresh session.
 */
export async function issueTokens(restaurantId, db = pool, sessionExpiresAt = null) {
  const created = await createRefreshToken(db, restaurantId, sessionExpiresAt);
  return {
    accessToken: signAccessToken(restaurantId, created.sessionExpiresAt),
    refreshToken: created.refreshToken,
    sessionExpiresAt: created.sessionExpiresAt.toISOString(),
  };
}

/**
 * Rotation: atomically revokes the presented token (only if it is still valid)
 * and issues a new pair. Unknown, expired or already-revoked tokens -> 401.
 */
export async function rotateRefreshToken(refreshToken) {
  if (typeof refreshToken !== 'string' || refreshToken === '') {
    throw new HttpError(400, 'refreshToken is required');
  }

  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const { rows } = await client.query(
      `UPDATE refresh_tokens
          SET revoked_at = now()
        WHERE token_hash = $1 AND revoked_at IS NULL AND expires_at > now()
        RETURNING restaurant_id, expires_at::text AS expires_at`,
      [sha256(refreshToken)],
    );
    if (!rows[0]) throw new HttpError(401, SESSION_EXPIRED);

    // The new token inherits the old expiry exactly (passed as text to keep microseconds), so a
    // session is fixed from sign-in and never extended by refreshing.
    const tokens = await issueTokens(rows[0].restaurant_id, client, rows[0].expires_at);
    await client.query('COMMIT');
    return tokens;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/** Revokes the token if it is still active. Silent if unknown or already revoked. */
export async function revokeRefreshToken(refreshToken) {
  if (typeof refreshToken !== 'string' || refreshToken === '') {
    throw new HttpError(400, 'refreshToken is required');
  }
  await pool.query(
    'UPDATE refresh_tokens SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL',
    [sha256(refreshToken)],
  );
}
