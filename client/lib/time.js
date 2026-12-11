const pad = (n) => String(n).padStart(2, '0');

/** Local date string YYYY-MM-DD (no UTC shift). */
export function localDateStr(d = new Date()) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** ISO timestamp from a local date (YYYY-MM-DD) and a local time (HH:MM). */
export function toISO(date, time) {
  return new Date(`${date}T${time}`).toISOString();
}

/** ISO timestamp `minutes` after an ISO timestamp. */
export function addMinutesISO(iso, minutes) {
  return new Date(new Date(iso).getTime() + minutes * 60000).toISOString();
}

/** HH:MM in local time for an ISO string or Date. */
export function fmtTime(value) {
  const d = value instanceof Date ? value : new Date(value);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** "19:00–20:30" */
export function fmtRange(startIso, endIso) {
  return `${fmtTime(startIso)}–${fmtTime(endIso)}`;
}

function toMinutes(hms) {
  const [h, m] = String(hms || '0:0').split(':').map(Number);
  return h * 60 + (m || 0);
}

/**
 * 30-minute slots from open_time ("11:00:00") up to close_time ("23:00:00")
 * minus the booking duration. Returns ["11:00", "11:30", ...].
 */
export function timeSlots(openTime = '11:00:00', closeTime = '23:00:00', durationMin = 0, stepMin = 30) {
  const start = toMinutes(openTime);
  let end = toMinutes(closeTime);
  if (end <= start) end += 24 * 60;
  const last = end - durationMin;
  const slots = [];
  for (let t = start; t <= last; t += stepMin) {
    const mins = t % (24 * 60);
    slots.push(`${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`);
  }
  return slots;
}

/** First slot that is still ahead of now (for today), else the first slot. */
export function nextSlot(slots, date) {
  if (!slots.length) return '';
  if (date === localDateStr()) {
    const now = new Date();
    const nowMin = now.getHours() * 60 + now.getMinutes();
    const found = slots.find((s) => toMinutes(s) >= nowMin);
    if (found) return found;
  }
  return slots[0];
}

/** Shift a YYYY-MM-DD string by n days, in local time. */
export function addDays(date, n) {
  const [y, m, d] = date.split('-').map(Number);
  return localDateStr(new Date(y, m - 1, d + n));
}

/** Start and end of a local day as ISO strings. */
export function dayRangeISO(date) {
  return { from: toISO(date, '00:00'), to: toISO(addDays(date, 1), '00:00') };
}

/** "Friday, 11 December 2026" */
export function fmtLongDate(date) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

function fromDateStr(date) {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
}

/** "Fri, 11 Dec" */
export function fmtShortDate(date) {
  const dt = fromDateStr(date);
  const weekday = dt.toLocaleDateString('en-GB', { weekday: 'short' });
  const month = dt.toLocaleDateString('en-GB', { month: 'short' });
  return `${weekday}, ${dt.getDate()} ${month}`;
}

/** "Session ends at 17:00" (today), "Session ends Sat 17:00" (this week), else "Session ends 18 Dec 17:00". */
export function fmtSessionEnd(iso, now = new Date()) {
  const d = new Date(iso);
  const time = fmtTime(d);
  const dayMs = 86400000;
  const days = Math.round(
    (new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / dayMs
  );
  if (days === 0) return `Session ends at ${time}`;
  if (days > 0 && days < 7) return `Session ends ${d.toLocaleDateString('en-GB', { weekday: 'short' })} ${time}`;
  return `Session ends ${d.getDate()} ${d.toLocaleDateString('en-GB', { month: 'short' })} ${time}`;
}
