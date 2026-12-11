// Demo data: 3 restaurants x 8 tables, ~15 reservations each for today and tomorrow (server local time).
import bcrypt from 'bcryptjs';

export const DEMO_PASSWORD = 'Password@123';

const RESTAURANTS = [
  { name: 'The Spice Route', slug: 'the-spice-route', email: 'spice@demo.test', phone: '+91 98200 11111', address: '12 MG Road, Pune' },
  { name: 'Olive & Thyme', slug: 'olive-and-thyme', email: 'olive@demo.test', phone: '+91 98200 22222', address: '45 Linking Road, Mumbai' },
  { name: 'Harbor Grill', slug: 'harbor-grill', email: 'harbor@demo.test', phone: '+91 98200 33333', address: '7 Marine Drive, Kochi' },
];

const TABLES = [
  { name: 'T1', seats: 2, area: 'Window' },
  { name: 'T2', seats: 2, area: 'Window' },
  { name: 'T3', seats: 4, area: 'Indoor' },
  { name: 'T4', seats: 4, area: 'Indoor' },
  { name: 'T5', seats: 4, area: 'Outdoor' },
  { name: 'T6', seats: 6, area: 'Indoor' },
  { name: 'T7', seats: 6, area: 'Outdoor' },
  { name: 'T8', seats: 8, area: 'Indoor' },
];

// 90-minute slots; 12:00/13:30 and 19:00/20:30 are back-to-back, so one table can take several.
const SLOTS = [[12, 0], [13, 30], [19, 0], [20, 30]];
const DURATION_MIN = 90;

// [dayOffset, tableIndex, slotIndex]: no (day, table, slot) repeats, so nothing overlaps.
const PLAN = [
  [0, 0, 0], [0, 2, 0], [0, 5, 1], [0, 1, 1], [0, 3, 2], [0, 7, 2], [0, 4, 3], [0, 2, 3],
  [1, 0, 0], [1, 3, 1], [1, 4, 0], [1, 5, 2], [1, 6, 2], [1, 1, 3], [1, 7, 3],
];

const GUESTS = [
  'Aarav Sharma', 'Priya Nair', 'Rohan Mehta', 'Ananya Iyer', 'Vikram Rao', 'Sneha Kulkarni',
  'Kabir Singh', 'Meera Pillai', 'Arjun Desai', 'Isha Patel', 'Dev Malhotra', 'Kavya Reddy',
  'Nikhil Joshi', 'Tara Fernandes', 'Siddharth Bose', 'Zoya Khan', 'Aditya Menon', 'Riya Kapoor',
];

const addMinutes = (date, minutes) => new Date(date.getTime() + minutes * 60_000);

function localDate(dayOffset, hours, minutes) {
  const now = new Date();
  return new Date(now.getFullYear(), now.getMonth(), now.getDate() + dayOffset, hours, minutes, 0, 0);
}

function buildReservations(restaurantIndex, tables, now) {
  const rotate = restaurantIndex * 3; // vary which tables are busy per restaurant
  const items = PLAN.map(([day, tableIdx, slotIdx], i) => {
    const table = tables[(tableIdx + rotate) % tables.length];
    const [h, m] = SLOTS[slotIdx];
    const startsAt = localDate(day, h, m);
    return { table, startsAt, endsAt: addMinutes(startsAt, DURATION_MIN), i };
  });

  // A walk-in sitting right now (if we are inside opening hours), on a table free at that time.
  const nowSlot = new Date(now);
  nowSlot.setMinutes(now.getMinutes() < 30 ? 0 : 30, 0, 0);
  const nowEnd = addMinutes(nowSlot, DURATION_MIN);
  if (nowSlot >= localDate(0, 11, 0) && nowEnd <= localDate(0, 23, 0)) {
    const free = tables.find(
      (t) => !items.some((it) => it.table.id === t.id && it.startsAt < nowEnd && nowSlot < it.endsAt),
    );
    if (free) items.push({ table: free, startsAt: nowSlot, endsAt: nowEnd, i: items.length, walkIn: true });
  }

  let pastCount = 0;
  let futureCount = 0;
  return items.map((it) => {
    const guest = GUESTS[(it.i + restaurantIndex * 5) % GUESTS.length];
    const partySize = Math.max(1, it.table.seats - (it.i % 2)); // always <= seats
    let status;
    let source;
    if (it.endsAt <= now) {
      // earlier today: completed, with one no-show
      status = pastCount === 1 ? 'no_show' : 'completed';
      source = ['walk_in', 'phone', 'online'][pastCount % 3];
      pastCount += 1;
    } else if (it.startsAt <= now) {
      status = 'seated';
      source = it.walkIn ? 'walk_in' : 'phone';
    } else {
      // upcoming: booked, with a couple of cancellations
      status = futureCount === 2 || futureCount === 7 ? 'cancelled' : 'booked';
      source = ['phone', 'online', 'online', 'phone'][futureCount % 4];
      futureCount += 1;
    }
    return {
      tableId: it.table.id,
      guestName: guest,
      guestPhone: `+91 9${String(810000000 + restaurantIndex * 1000 + it.i * 37).padStart(9, '0')}`,
      partySize,
      startsAt: it.startsAt,
      endsAt: it.endsAt,
      status,
      source,
    };
  });
}

export async function seed(client) {
  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);
  const now = new Date();
  const summary = [];

  for (const [index, r] of RESTAURANTS.entries()) {
    const { rows: [restaurant] } = await client.query(
      `INSERT INTO restaurants (name, slug, email, password_hash, phone, address)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id`,
      [r.name, r.slug, r.email, passwordHash, r.phone, r.address],
    );

    const tables = [];
    for (const t of TABLES) {
      const { rows } = await client.query(
        `INSERT INTO dining_tables (restaurant_id, name, seats, area)
         VALUES ($1, $2, $3, $4)
         RETURNING id, name, seats`,
        [restaurant.id, t.name, t.seats, t.area],
      );
      tables.push(rows[0]);
    }

    const reservations = buildReservations(index, tables, now);
    for (const res of reservations) {
      await client.query(
        `INSERT INTO reservations
           (restaurant_id, table_id, guest_name, guest_phone, party_size, starts_at, ends_at, status, source)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
        [restaurant.id, res.tableId, res.guestName, res.guestPhone, res.partySize, res.startsAt, res.endsAt, res.status, res.source],
      );
    }

    summary.push({ ...r, tables: tables.length, reservations: reservations.length });
  }

  for (const s of summary) {
    console.log(`  ${s.name.padEnd(16)} /book/${s.slug.padEnd(16)} ${s.tables} tables, ${s.reservations} reservations`);
  }
  console.log('\n  Demo logins (password for all: Password@123):');
  for (const s of summary) console.log(`    ${s.email}`);
}
