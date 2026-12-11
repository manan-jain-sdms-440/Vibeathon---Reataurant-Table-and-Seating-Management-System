import { Router } from 'express';
import { pool } from '../db/pool.js';
import { requireAuth } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import { HttpError } from '../utils/httpError.js';
import * as schemas from '../validation/schemas.js';

const router = Router();
router.use(requireAuth);

const TABLE_COLUMNS = 'id, name, seats, area, is_active';

router.get('/', async (req, res) => {
  const { rows } = await pool.query(
    `SELECT ${TABLE_COLUMNS} FROM dining_tables WHERE restaurant_id = $1 ORDER BY name`,
    [req.restaurantId],
  );
  res.json(rows);
});

router.post('/', validate(schemas.createTable), async (req, res) => {
  const { name, seats, area } = req.valid;
  const { rows } = await pool.query(
    `INSERT INTO dining_tables (restaurant_id, name, seats, area)
     VALUES ($1, $2, $3, $4)
     RETURNING ${TABLE_COLUMNS}`,
    [req.restaurantId, name, seats, area],
  );
  res.status(201).json(rows[0]);
});

router.patch('/:id', validate(schemas.idParam, 'params'), validate(schemas.updateTable), async (req, res) => {
  const { id, ...changes } = req.valid;
  const sets = [];
  const values = [];
  for (const column of ['name', 'seats', 'area', 'is_active']) {
    if (changes[column] === undefined) continue;
    values.push(changes[column]);
    sets.push(`${column} = $${values.length}`);
  }

  let rows;
  if (sets.length === 0) {
    ({ rows } = await pool.query(
      `SELECT ${TABLE_COLUMNS} FROM dining_tables WHERE id = $1 AND restaurant_id = $2`,
      [id, req.restaurantId],
    ));
  } else {
    values.push(id, req.restaurantId);
    ({ rows } = await pool.query(
      `UPDATE dining_tables SET ${sets.join(', ')}
        WHERE id = $${values.length - 1} AND restaurant_id = $${values.length}
        RETURNING ${TABLE_COLUMNS}`,
      values,
    ));
  }
  if (!rows[0]) throw new HttpError(404, 'Table not found');
  res.json(rows[0]);
});

router.delete('/:id', validate(schemas.idParam, 'params'), async (req, res) => {
  const { rowCount } = await pool.query('DELETE FROM dining_tables WHERE id = $1 AND restaurant_id = $2', [
    req.valid.id,
    req.restaurantId,
  ]);
  if (!rowCount) throw new HttpError(404, 'Table not found');
  res.status(204).end();
});

export default router;
