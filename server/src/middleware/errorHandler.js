import { HttpError } from '../utils/httpError.js';

const UNIQUE_MESSAGES = {
  restaurants_email_key: 'Email already registered',
  restaurants_slug_key: 'That restaurant link is already taken',
  dining_tables_restaurant_name_key: 'A table with that name already exists',
};

export function notFound(req, res) {
  res.status(404).json({ error: 'Not found' });
}

// eslint-disable-next-line no-unused-vars
export function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err);

  if (err instanceof HttpError) {
    const body = { error: err.message };
    if (err.code) body.code = err.code;
    if (err.fields) body.fields = err.fields;
    return res.status(err.status).json(body);
  }

  // PostgreSQL errors
  switch (err?.code) {
    case '23P01': // exclusion_violation: reservations_no_double_booking, the race-condition backstop
      return res.status(409).json({ error: 'This table is already booked for that time' });
    case '23505': // unique_violation
      return res
        .status(409)
        .json({ error: UNIQUE_MESSAGES[err.constraint] || 'That record already exists' });
    case '23514': // check_violation
    case '23503': // foreign_key_violation
    case '22001': // string_data_right_truncation (VARCHAR too long)
    case '22P02': // invalid_text_representation
    case '22007': // invalid_datetime_format
    case '22008': // datetime_field_overflow
    case '22003': // numeric_value_out_of_range
      return res.status(400).json({ error: 'Invalid input' });
    default:
      break;
  }

  // Malformed JSON body or oversized payload from express.json()
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }
  if (Number.isInteger(err?.status) && err.status >= 400 && err.status < 500) {
    return res.status(err.status).json({ error: err.expose ? err.message : 'Bad request' });
  }

  console.error(err);
  return res.status(500).json({ error: 'Something went wrong' });
}

export default errorHandler;
