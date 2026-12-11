// Zero-dependency field validators. Each rule is (rawValue) => cleanedValue and throws FieldError(message).

export class FieldError extends Error {}

export const fail = (message) => {
  throw new FieldError(message);
};

export const isBlank = (v) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

/** Missing/blank -> null (contract: empty optional strings become null). */
export const optional = (rule) => (v) => (isBlank(v) ? null : rule(v));

/** For PATCH bodies: an absent key stays absent (undefined); anything sent is validated. */
export const ifPresent = (rule) => (v) => (v === undefined ? undefined : rule(v));

/** Trimmed string with length bounds and an optional pattern; `requiredMessage` used when blank. */
export function string({ min = 1, max = Infinity, pattern, message, requiredMessage = message, trim = true }) {
  return (v) => {
    if (isBlank(v)) fail(requiredMessage);
    if (typeof v !== 'string') fail(message);
    const s = trim ? v.trim() : v;
    if (s.length < min || s.length > max) fail(message);
    if (pattern && !pattern.test(s)) fail(message);
    return s;
  };
}

export const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
export const PHONE_RE = /^\+?[0-9][0-9\s\-()]{6,19}$/;
export const ISO_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,9})?)?(Z|[+-]\d{2}:?\d{2})?$/i;

export function email(message = 'Enter a valid email address') {
  const rule = string({ max: 254, pattern: EMAIL_RE, message });
  return (v) => rule(v).toLowerCase();
}

export function phone(message = 'Enter a valid phone number', requiredMessage = message) {
  return string({ max: 30, pattern: PHONE_RE, message, requiredMessage });
}

/** Integer (number or integer-looking string) within [min, max]. */
export function integer({ min, max, message }) {
  return (v) => {
    const n = typeof v === 'string' && /^\s*-?\d+\s*$/.test(v) ? Number(v) : v;
    if (!Number.isInteger(n) || n < min || n > max) fail(message);
    return n;
  };
}

export const positiveId = (message) => integer({ min: 1, max: 2147483647, message });

export function oneOf(values, message) {
  return (v) => {
    const s = typeof v === 'string' ? v.trim() : v;
    if (!values.includes(s)) fail(message);
    return s;
  };
}

export function boolean(message) {
  return (v) => {
    if (typeof v !== 'boolean') fail(message);
    return v;
  };
}

/** ISO 8601 date-time string -> Date. */
export function isoDateTime(message) {
  return (v) => {
    if (typeof v !== 'string' || !ISO_RE.test(v.trim())) fail(message);
    const d = new Date(v.trim());
    if (Number.isNaN(d.getTime())) fail(message);
    return d;
  };
}
