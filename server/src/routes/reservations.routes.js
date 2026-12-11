import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { HttpError } from '../utils/httpError.js';
import * as schemas from '../validation/schemas.js';
import { RESERVATION_COLUMNS, createReservation, getAvailability } from '../services/booking.service.js';

// Mounted at /api. requireAuth is applied per route so it never catches other /api paths.
const router = Router();

router.get('/reservations', requireAuth, validate(schemas.listQuery, 'query'), async (req, res) => {
  const { from, to } = req.valid;
  const values = [req.restaurantId];
  const where = ['r.restaurant_id = $1'];
  if (from) {
    values.push(from);
    where.push(`r.ends_at > $${values.length}`);
  }
  if (to) {
    values.push(to);
    where.push(`r.starts_at < $${values.length}`);
  }

  const { rows } = await pool.query(
    `SELECT ${RESERVATION_COLUMNS}
       FROM reservations r
       JOIN dining_tables t ON t.id = r.table_id
      WHERE ${where.join(' AND ')}
      ORDER BY r.starts_at, t.name, r.id`,
    values,
  );
  res.json(rows);
});

router.get('/availability', requireAuth, validate(schemas.availabilityQuery, 'query'), async (req, res) => {
  const { start, end, partySize } = req.valid;
  res.json(await getAvailability({ restaurantId: req.restaurantId, start, end, partySize }));
});

router.post('/reservations', requireAuth, validate(schemas.createReservation), async (req, res) => {
  res.status(201).json(await createReservation(req.restaurantId, req.valid));
});

router.patch(
  '/reservations/:id/status',
  requireAuth,
  validate(schemas.idParam, 'params'),
  validate(schemas.updateStatus),
  async (req, res) => {
    const { id, status } = req.valid;
    // Re-activating (booked/seated) an overlapping reservation violates the EXCLUDE constraint -> 23P01 -> 409.
    const { rows } = await pool.query(
      `WITH r AS (
         UPDATE reservations SET status = $1
          WHERE id = $2 AND restaurant_id = $3
          RETURNING *
       )
       SELECT ${RESERVATION_COLUMNS}
         FROM r
         JOIN dining_tables t ON t.id = r.table_id`,
      [status, id, req.restaurantId],
    );
    if (!rows[0]) throw new HttpError(404, 'Reservation not found');
    res.json(rows[0]);
  },
);

export default router;
