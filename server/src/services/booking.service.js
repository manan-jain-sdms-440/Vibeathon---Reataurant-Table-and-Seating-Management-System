import { pool } from '../db/pool.js';
import { HttpError } from '../utils/httpError.js';

export const ACTIVE_STATUSES = ['booked', 'seated'];
export const STATUSES = ['booked', 'seated', 'completed', 'cancelled', 'no_show'];
export const SOURCES = ['phone', 'walk_in', 'online'];

// Columns of the public reservation shape (r = reservations, t = dining_tables).
export const RESERVATION_COLUMNS = `
  r.id, r.table_id, t.name AS table_name, r.guest_name, r.guest_phone, r.party_size,
  r.starts_at, r.ends_at, r.status, r.source`;

/* ----------------------------- validation ----------------------------- */

export function parseTimestamp(value, field) {
  if (typeof value !== 'string' && !(value instanceof Date)) {
    throw new HttpError(400, `${field} must be a valid ISO timestamp`);
  }
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    throw new HttpError(400, `${field} must be a valid ISO timestamp`);
  }
  return date;
}

export function parseRange(start, end) {
  const s = parseTimestamp(start, 'start');
  const e = parseTimestamp(end, 'end');
  if (s >= e) throw new HttpError(400, 'End time must be after start time');
  return [s, e];
}

export function parsePartySize(value) {
  const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
  // No upper bound here: an oversized party is "tooSmall" everywhere / "no table free" (409).
  if (!Number.isInteger(n) || n < 1 || n > 10000) {
    throw new HttpError(400, 'Party size must be a whole number of at least 1');
  }
  return n;
}

export function parseId(value) {
  const n = typeof value === 'string' && /^\d+$/.test(value.trim()) ? Number(value) : value;
  return Number.isInteger(n) && n > 0 && n <= 2147483647 ? n : null;
}

/** HH:MM in the server's local time zone. */
export function formatLocalTime(date) {
  const d = new Date(date);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

const PAST_GRACE_MS = 5 * 60 * 1000;
const toMinutes = (time) => {
  const [h, m] = String(time).split(':').map(Number);
  return h * 60 + m;
};
const sameLocalDay = (a, b) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/**
 * New bookings (staff and public): inside opening hours on one local day, then not in the past.
 * Order per contract: hours first, then the past-time check.
 */
export function assertBookable({ open_time: openTime, close_time: closeTime }, start, end, now = new Date()) {
  const startMin = start.getHours() * 60 + start.getMinutes() + start.getSeconds() / 60;
  const endMin = end.getHours() * 60 + end.getMinutes() + end.getSeconds() / 60;
  if (!sameLocalDay(start, end) || startMin < toMinutes(openTime) || endMin > toMinutes(closeTime)) {
    const message = `Bookings must be between ${String(openTime).slice(0, 5)} and ${String(closeTime).slice(0, 5)}`;
    throw new HttpError(400, message, undefined, { start: message });
  }
  if (start.getTime() < now.getTime() - PAST_GRACE_MS) {
    const message = 'Booking time cannot be in the past';
    throw new HttpError(400, message, undefined, { start: message });
  }
}

/* ------------------------------- queries ------------------------------- */

/** First active reservation on the table that overlaps [start, end), or undefined. */
async function findConflict(db, tableId, start, end) {
  const { rows } = await db.query(
    `SELECT id, guest_name, starts_at, ends_at
       FROM reservations
      WHERE table_id = $1
        AND status IN ('booked','seated')
        AND tstzrange(starts_at, ends_at, '[)') && tstzrange($2::timestamptz, $3::timestamptz, '[)')
      ORDER BY starts_at
      LIMIT 1`,
    [tableId, start, end],
  );
  return rows[0];
}

/**
 * Every active table of the restaurant, ordered by seats then name, with
 * tooSmall / conflict / available / bestFit flags for the requested slot.
 */
export async function getAvailability({ restaurantId, start, end, partySize }) {
  const [s, e] = parseRange(start, end);
  const size = parsePartySize(partySize);

  const { rows } = await pool.query(
    `SELECT t.id, t.name, t.seats, t.area,
            c.guest_name AS c_guest_name, c.starts_at AS c_starts_at, c.ends_at AS c_ends_at
       FROM dining_tables t
       LEFT JOIN LATERAL (
         SELECT r.guest_name, r.starts_at, r.ends_at
           FROM reservations r
          WHERE r.table_id = t.id
            AND r.status IN ('booked','seated')
            AND tstzrange(r.starts_at, r.ends_at, '[)') && tstzrange($2::timestamptz, $3::timestamptz, '[)')
          ORDER BY r.starts_at
          LIMIT 1
       ) c ON true
      WHERE t.restaurant_id = $1 AND t.is_active
      ORDER BY t.seats, t.name`,
    [restaurantId, s, e],
  );

  let bestFitAssigned = false;
  return rows.map((row) => {
    const tooSmall = row.seats < size;
    const conflict = row.c_starts_at
      ? { guest_name: row.c_guest_name, starts_at: row.c_starts_at, ends_at: row.c_ends_at }
      : null;
    const available = !tooSmall && !conflict;
    // Rows are ordered by seats, so the first available table is the best fit.
    const bestFit = available && !bestFitAssigned;
    if (bestFit) bestFitAssigned = true;
    return { id: row.id, name: row.name, seats: row.seats, area: row.area, available, tooSmall, bestFit, conflict };
  });
}

async function insertReservation(db, { restaurantId, table, guestName, guestPhone, partySize, start, end, source }) {
  const { rows } = await db.query(
    `INSERT INTO reservations
       (restaurant_id, table_id, guest_name, guest_phone, party_size, starts_at, ends_at, status, source)
     VALUES ($1, $2, $3, $4, $5, $6, $7, 'booked', $8)
     RETURNING id, table_id, guest_name, guest_phone, party_size, starts_at, ends_at, status, source`,
    [restaurantId, table.id, guestName, guestPhone, partySize, start, end, source],
  );
  const r = rows[0];
  return {
    id: r.id,
    table_id: r.table_id,
    table_name: table.name,
    guest_name: r.guest_name,
    guest_phone: r.guest_phone,
    party_size: r.party_size,
    starts_at: r.starts_at,
    ends_at: r.ends_at,
    status: r.status,
    source: r.source,
  };
}

async function inTransaction(work) {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const result = await work(client);
    await client.query('COMMIT');
    return result;
  } catch (err) {
    await client.query('ROLLBACK').catch(() => {});
    throw err;
  } finally {
    client.release();
  }
}

/**
 * Staff booking of a specific table. One transaction: lock the table row,
 * check capacity and overlap, insert. The no_double_booking EXCLUDE constraint
 * is the final backstop (23P01 -> 409 in the error handler).
 */
export async function createReservation(restaurantId, valid) {
  // `valid` comes from the createReservation schema (validate middleware): shape/format already checked.
  const { tableId, guestName, guestPhone = null, partySize, start, end, source = 'phone' } = valid;

  const { rows: found } = await pool.query(
    'SELECT open_time, close_time FROM restaurants WHERE id = $1',
    [restaurantId],
  );
  if (!found[0]) throw new HttpError(401, 'Authentication required');
  assertBookable(found[0], start, end);

  return inTransaction(async (client) => {
    const { rows } = await client.query(
      `SELECT id, name, seats
         FROM dining_tables
        WHERE id = $1 AND restaurant_id = $2 AND is_active
        FOR UPDATE`,
      [tableId, restaurantId],
    );
    const table = rows[0];
    if (!table) throw new HttpError(404, 'Table not found');

    if (partySize > table.seats) {
      throw new HttpError(400, `Table ${table.name} seats only ${table.seats} guests`);
    }

    const conflict = await findConflict(client, table.id, start, end);
    if (conflict) {
      throw new HttpError(
        409,
        `Table ${table.name} is already booked from ${formatLocalTime(conflict.starts_at)} to ${formatLocalTime(conflict.ends_at)}`,
      );
    }

    return insertReservation(client, { restaurantId, table, guestName, guestPhone, partySize, start, end, source });
  });
}

/**
 * Locks the restaurant's active tables that can seat the party (ordered by
 * seats, then name) and returns the first one free for [start, end), or undefined.
 * Must run inside a transaction on `client`.
 */
export async function findBestFreeTable(client, restaurantId, partySize, start, end) {
  const { rows: candidates } = await client.query(
    `SELECT id, name, seats
       FROM dining_tables
      WHERE restaurant_id = $1 AND is_active AND seats >= $2
      ORDER BY seats, name
      FOR UPDATE`,
    [restaurantId, partySize],
  );
  for (const table of candidates) {
    // eslint-disable-next-line no-await-in-loop
    const conflict = await findConflict(client, table.id, start, end);
    if (!conflict) return table;
  }
  return undefined;
}

/** Guest self-booking: auto-assigns the best-fit free table, source 'online'. */
export async function createPublicReservation(slug, valid) {
  // `valid` comes from the publicReservation schema (validate middleware).
  const { guestName, guestPhone, partySize, start, end } = valid;

  const { rows } = await pool.query(
    'SELECT id, open_time, close_time FROM restaurants WHERE slug = $1',
    [slug],
  );
  const restaurant = rows[0];
  if (!restaurant) throw new HttpError(404, 'Restaurant not found');
  assertBookable(restaurant, start, end);

  const noTableMessage = `No table is free for ${partySize} guests at that time. Please try another time.`;
  try {
    return await inTransaction(async (client) => {
      const table = await findBestFreeTable(client, restaurant.id, partySize, start, end);
      if (!table) throw new HttpError(409, noTableMessage);
      return insertReservation(client, {
        restaurantId: restaurant.id,
        table,
        guestName,
        guestPhone,
        partySize,
        start,
        end,
        source: 'online',
      });
    });
  } catch (err) {
    // Race-condition backstop from the no_double_booking constraint.
    if (err?.code === '23P01') throw new HttpError(409, noTableMessage);
    throw err;
  }
}
