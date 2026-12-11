// Client-side mirror of the server's validation rules (docs/API_CONTRACT.md, "Validation rules").
import { localDateStr, toISO } from './time';

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PHONE_RE = /^\+?[0-9][0-9\s\-()]{6,19}$/;
export const AREAS = ['Indoor', 'Outdoor', 'Window'];

const t = (v) => (v == null ? '' : String(v).trim());
const between = (v, min, max) => t(v).length >= min && t(v).length <= max;
const intBetween = (v, min, max) => {
  const s = t(v);
  if (!/^-?\d+$/.test(s)) return false;
  const n = Number(s);
  return n >= min && n <= max;
};

export const rules = {
  restaurantName: (v) => (between(v, 2, 120) ? '' : 'Restaurant name must be 2–120 characters'),
  email: (v) => {
    const s = t(v);
    return s && s.length <= 254 && EMAIL_RE.test(s) ? '' : 'Enter a valid email address';
  },
  registerPassword: (v) => {
    const s = v == null ? '' : String(v);
    return s.length >= 8 && s.length <= 72 && /[A-Za-z]/.test(s) && /[0-9]/.test(s)
      ? ''
      : 'Password must be 8–72 characters with at least one letter and one number';
  },
  loginPassword: (v) => (v ? '' : 'Password is required'),
  phoneOptional: (v) => (!t(v) || PHONE_RE.test(t(v)) ? '' : 'Enter a valid phone number'),
  phoneRequired: (v) => (!t(v) ? 'Phone is required' : PHONE_RE.test(t(v)) ? '' : 'Enter a valid phone number'),
  address: (v) => (t(v).length <= 255 ? '' : 'Address must be at most 255 characters'),
  tableName: (v) => (between(v, 1, 40) ? '' : 'Table name must be 1–40 characters'),
  seats: (v) => (intBetween(v, 1, 50) ? '' : 'Seats must be a whole number from 1 to 50'),
  area: (v) => (AREAS.includes(v) ? '' : 'Area must be Indoor, Outdoor or Window'),
  guestName: (v) => (between(v, 2, 120) ? '' : 'Guest name must be 2–120 characters'),
  partySize: (v) => (intBetween(v, 1, 50) ? '' : 'Party size must be a whole number from 1 to 50'),
  date: (v) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t(v))) return 'Choose a date';
    return v < localDateStr() ? 'Booking time cannot be in the past' : '';
  },
  time: (v) => (/^\d{2}:\d{2}$/.test(t(v)) ? '' : 'Choose a time'),
};

/** "Booking time cannot be in the past" when date+time is more than 5 minutes ago. */
export function pastTimeError(date, time) {
  if (!date || !time) return '';
  const start = new Date(toISO(date, time)).getTime();
  return start < Date.now() - 5 * 60000 ? 'Booking time cannot be in the past' : '';
}

/** Runs { field: rule } over values; returns { field: message } for failures only. */
export function validateAll(values, schema) {
  const errors = {};
  for (const [field, rule] of Object.entries(schema)) {
    const msg = rule(values[field], values);
    if (msg) errors[field] = msg;
  }
  return errors;
}

/** Maps a server 400 `fields` object (camelCase API names) onto form keys. */
export function mapServerFields(fields, mapping = {}) {
  const out = {};
  if (!fields || typeof fields !== 'object') return out;
  for (const [k, msg] of Object.entries(fields)) out[mapping[k] || k] = msg;
  return out;
}
