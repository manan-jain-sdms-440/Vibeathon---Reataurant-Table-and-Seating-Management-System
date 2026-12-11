// One schema per endpoint: { fields: { name: rule }, check?: (values) => [[field, message], ...] }
import {
  boolean,
  email,
  integer,
  isoDateTime,
  ifPresent,
  oneOf,
  optional,
  phone,
  positiveId,
  string,
} from './validators.js';

const MIN = 60 * 1000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

const partySize = integer({ min: 1, max: 50, message: 'Party size must be a whole number from 1 to 50' });
const guestName = string({ min: 2, max: 120, message: 'Guest name must be 2–120 characters' });
const start = isoDateTime('Enter a valid start time');
const end = isoDateTime('Enter a valid end time');
const tableName = string({ min: 1, max: 40, message: 'Table name must be 1–40 characters' });
const seats = integer({ min: 1, max: 50, message: 'Seats must be a whole number from 1 to 50' });
const area = oneOf(['Indoor', 'Outdoor', 'Window'], 'Area must be Indoor, Outdoor or Window');
const refreshToken = string({ pattern: /^[0-9a-f]{96}$/i, message: 'Refresh token is required', trim: true });

/** end > start and 15 min <= duration <= 12 h. */
function timeRange({ start: s, end: e }) {
  if (!(s instanceof Date) || !(e instanceof Date)) return [];
  if (e <= s) return [['end', 'End time must be after start time']];
  const ms = e - s;
  if (ms < 15 * MIN || ms > 12 * HOUR) return [['end', 'Booking must last between 15 minutes and 12 hours']];
  return [];
}

export const register = {
  fields: {
    name: string({ min: 2, max: 120, message: 'Restaurant name must be 2–120 characters' }),
    email: email(),
    // Passwords are not trimmed (login compares them byte for byte).
    password: string({
      min: 8,
      max: 72,
      trim: false,
      pattern: /^(?=.*[A-Za-z])(?=.*\d)/s,
      message: 'Password must be 8–72 characters with at least one letter and one number',
    }),
    phone: optional(phone()),
    address: optional(string({ max: 255, message: 'Address must be at most 255 characters' })),
  },
};

export const login = {
  fields: {
    email: email(),
    password: string({ trim: false, message: 'Password is required' }),
  },
};

export const refresh = { fields: { refreshToken } };

export const createTable = {
  fields: {
    name: tableName,
    seats,
    area: (v) => (v === undefined || v === null || v === '' ? 'Indoor' : area(v)),
  },
};

export const updateTable = {
  fields: {
    name: ifPresent(tableName),
    seats: ifPresent(seats),
    area: ifPresent(area),
    is_active: ifPresent(boolean('is_active must be true or false')),
  },
};

export const createReservation = {
  fields: {
    tableId: positiveId('Choose a table'),
    guestName,
    guestPhone: optional(phone()),
    partySize,
    start,
    end,
    source: (v) =>
      v === undefined || v === null || v === '' ? 'phone' : oneOf(['phone', 'walk_in'], 'Source must be phone or walk_in')(v),
  },
  check: timeRange,
};

export const updateStatus = {
  fields: {
    status: oneOf(
      ['booked', 'seated', 'completed', 'cancelled', 'no_show'],
      'Status must be booked, seated, completed, cancelled or no_show',
    ),
  },
};

export const availabilityQuery = {
  fields: { start, end, partySize },
  check: timeRange,
};

export const listQuery = {
  fields: {
    from: optional(isoDateTime('Enter a valid "from" date-time')),
    to: optional(isoDateTime('Enter a valid "to" date-time')),
  },
  check: ({ from, to }) => {
    if (!(from instanceof Date) || !(to instanceof Date)) return [];
    if (to <= from) return [['to', '"to" must be after "from"']];
    if (to - from > 31 * DAY) return [['to', 'Date range cannot exceed 31 days']];
    return [];
  },
};

export const publicReservation = {
  fields: {
    guestName,
    guestPhone: phone('Enter a valid phone number', 'Phone is required'),
    partySize,
    start,
    end,
  },
  check: timeRange,
};

export const idParam = { fields: { id: positiveId('Invalid id') } };
