import { Router } from 'express';
import { pool } from '../db/pool.js';
import { validate } from '../middleware/validate.js';
import { HttpError } from '../utils/httpError.js';
import * as schemas from '../validation/schemas.js';
import { createPublicReservation } from '../services/booking.service.js';

const router = Router();

router.get('/:slug', async (req, res) => {
  const { rows } = await pool.query(
    'SELECT name, slug, address, phone, open_time, close_time FROM restaurants WHERE slug = $1',
    [req.params.slug],
  );
  if (!rows[0]) throw new HttpError(404, 'Restaurant not found');
  res.json(rows[0]);
});

router.post('/:slug/reservations', validate(schemas.publicReservation), async (req, res) => {
  const reservation = await createPublicReservation(req.params.slug, req.valid);
  res.status(201).json({ reservation, table_name: reservation.table_name });
});

export default router;
