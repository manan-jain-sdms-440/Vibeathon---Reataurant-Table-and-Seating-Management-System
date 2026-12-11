// TableGuard API tests (node:test + supertest). Written from docs/API_CONTRACT.md.
import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import app from '../src/app.js';
import { pool } from '../src/db/pool.js';

const stamp = Date.now();
const A = {
  name: `Test Bistro ${stamp}`,
  email: `test-${stamp}@test.local`,
  password: 'secret123',
  phone: '555-0100',
  address: '1 Test Street',
};
const B = {
  name: `Test Diner ${stamp}`,
  email: `test-${stamp}-b@test.local`,
  password: 'secret456',
};

// Future local time: today + dayOffset at hh:mm, sent as ISO.
function at(dayOffset, hh, mm = 0) {
  const d = new Date();
  d.setDate(d.getDate() + dayOffset);
  d.setHours(hh, mm, 0, 0);
  return d.toISOString();
}
const DAY = 4; // tomorrow + 3 days
const RACE_DAY = 5;

const auth = (token) => ({ Authorization: `Bearer ${token}` });
const DAY_MS = 24 * 60 * 60 * 1000;

// sessionExpiresAt must be a valid date about 24h from now (±5 min).
function assertSession24h(body) {
  assert.ok(body.sessionExpiresAt, `sessionExpiresAt missing: ${JSON.stringify(Object.keys(body))}`);
  const ms = new Date(body.sessionExpiresAt).getTime();
  assert.ok(Number.isFinite(ms), `sessionExpiresAt not a date: ${body.sessionExpiresAt}`);
  assert.ok(Math.abs(ms - (Date.now() + DAY_MS)) < 5 * 60 * 1000, `sessionExpiresAt not ~24h ahead: ${body.sessionExpiresAt}`);
}

let regA; // register response for A
let tokenA; // access token
let refreshA; // refresh token
let tokenB;
let slugA;
const t = {}; // tables by name
const r = {}; // reservations by label

function booking(tableId, startH, startM, endH, endM, extra = {}) {
  return {
    tableId,
    guestName: 'Test Guest',
    guestPhone: '555-0199',
    partySize: 2,
    start: at(DAY, startH, startM),
    end: at(DAY, endH, endM),
    source: 'phone',
    ...extra,
  };
}

before(async () => {
  regA = await request(app).post('/api/auth/register').send(A);
  assert.equal(regA.status, 201, `register A failed: ${JSON.stringify(regA.body)}`);
  tokenA = regA.body.accessToken;
  refreshA = regA.body.refreshToken;
  slugA = regA.body.restaurant?.slug;

  const regB = await request(app).post('/api/auth/register').send(B);
  assert.equal(regB.status, 201, `register B failed: ${JSON.stringify(regB.body)}`);
  tokenB = regB.body.accessToken;
});

after(async () => {
  try {
    await pool.query("DELETE FROM restaurants WHERE email LIKE 'test-%@test.local'");
  } finally {
    await pool.end();
  }
});

describe('a) auth', () => {
  it('register returns 201 with accessToken, refreshToken and restaurant', () => {
    assert.equal(regA.status, 201);
    assert.equal(typeof regA.body.accessToken, 'string');
    assert.ok(regA.body.accessToken.length > 10);
    assert.equal(typeof regA.body.refreshToken, 'string');
    assert.ok(regA.body.refreshToken.length > 10);
    assert.equal(regA.body.restaurant.email, A.email);
    assert.equal(regA.body.restaurant.name, A.name);
    assert.equal(typeof regA.body.restaurant.slug, 'string');
    assert.ok(!('password_hash' in regA.body.restaurant), 'password_hash must not leak');
  });

  it('register response has sessionExpiresAt ~24h ahead', () => {
    assertSession24h(regA.body);
  });

  it('duplicate email → 409', async () => {
    const res = await request(app).post('/api/auth/register').send(A);
    assert.equal(res.status, 409);
    assert.equal(typeof res.body.error, 'string');
  });

  it('missing fields → 400', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ email: `test-${stamp}-missing@test.local` });
    assert.equal(res.status, 400);
    assert.equal(typeof res.body.error, 'string');
  });

  it('password shorter than 6 chars → 400', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Short Pw', email: `test-${stamp}-short@test.local`, password: '123' });
    assert.equal(res.status, 400);
  });

  it('login with good credentials → 200 with accessToken and refreshToken', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: A.email, password: A.password });
    assert.equal(res.status, 200);
    assert.equal(typeof res.body.accessToken, 'string');
    assert.equal(typeof res.body.refreshToken, 'string');
    assert.equal(res.body.restaurant.email, A.email);
    assertSession24h(res.body);
  });

  it('login with bad password → 401 "Invalid email or password"', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: A.email, password: 'wrong-password' });
    assert.equal(res.status, 401);
    assert.equal(res.body.error, 'Invalid email or password');
  });

  it('GET /api/auth/me without token → 401', async () => {
    const res = await request(app).get('/api/auth/me');
    assert.equal(res.status, 401);
  });

  it('GET /api/auth/me with bad token → 401', async () => {
    const res = await request(app).get('/api/auth/me').set(auth('not-a-real-token'));
    assert.equal(res.status, 401);
  });

  it('GET /api/auth/me with token → 200 {restaurant}', async () => {
    const res = await request(app).get('/api/auth/me').set(auth(tokenA));
    assert.equal(res.status, 200);
    assert.equal(res.body.restaurant.email, A.email);
  });

  it('malformed Bearer token on /api/tables → 401', async () => {
    const res = await request(app).get('/api/tables').set('Authorization', 'Bearer abc.def.ghi');
    assert.equal(res.status, 401);
    assert.equal(typeof res.body.error, 'string');
  });
});

describe('a2) refresh tokens', () => {
  let oldRefresh;
  let newRefresh;

  it('refresh with a valid refreshToken → 200 with a new rotated pair; new access token works', async () => {
    // Use a fresh login session so the register tokens stay untouched.
    const login = await request(app).post('/api/auth/login').send({ email: A.email, password: A.password });
    assert.equal(login.status, 200);
    oldRefresh = login.body.refreshToken;
    const loginExpiry = new Date(login.body.sessionExpiresAt).getTime();
    await new Promise((resolve) => setTimeout(resolve, 1500)); // so an extended session would differ

    const res = await request(app).post('/api/auth/refresh').send({ refreshToken: oldRefresh });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(typeof res.body.accessToken, 'string');
    assert.equal(typeof res.body.refreshToken, 'string');
    assert.notEqual(res.body.refreshToken, oldRefresh, 'refresh token must rotate');
    newRefresh = res.body.refreshToken;
    assertSession24h(res.body);
    const refreshExpiry = new Date(res.body.sessionExpiresAt).getTime();
    assert.ok(
      Math.abs(refreshExpiry - loginExpiry) < 1000,
      `sessionExpiresAt changed on refresh: login ${login.body.sessionExpiresAt} vs refresh ${res.body.sessionExpiresAt}`,
    );

    const me = await request(app).get('/api/auth/me').set(auth(res.body.accessToken));
    assert.equal(me.status, 200);
    assert.equal(me.body.restaurant.email, A.email);
  });

  it('re-using the OLD refresh token → 401 (rotation)', async () => {
    const res = await request(app).post('/api/auth/refresh').send({ refreshToken: oldRefresh });
    assert.equal(res.status, 401, JSON.stringify(res.body));
    assert.equal(typeof res.body.error, 'string');
  });

  it('garbage (well-formed but unknown) refresh token → 401', async () => {
    const res = await request(app).post('/api/auth/refresh').send({ refreshToken: 'ab'.repeat(48) });
    assert.equal(res.status, 401);
  });

  it('missing refresh token → 400', async () => {
    const res = await request(app).post('/api/auth/refresh').send({});
    assert.equal(res.status, 400);
  });

  it('logout {refreshToken} → 204, then refresh with it → 401', async () => {
    const out = await request(app).post('/api/auth/logout').send({ refreshToken: newRefresh });
    assert.equal(out.status, 204);
    const res = await request(app).post('/api/auth/refresh').send({ refreshToken: newRefresh });
    assert.equal(res.status, 401);
  });

  it('logout with an already-invalid token → 204; missing token → 400', async () => {
    const again = await request(app).post('/api/auth/logout').send({ refreshToken: newRefresh });
    assert.equal(again.status, 204);
    const missing = await request(app).post('/api/auth/logout').send({});
    assert.equal(missing.status, 400);
  });

  it('the original register refresh token still works (other sessions unaffected)', async () => {
    const res = await request(app).post('/api/auth/refresh').send({ refreshToken: refreshA });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    tokenA = res.body.accessToken;
  });
});

describe('b) tables', () => {
  it('create T1 (2 seats) and T2 (4 seats) → 201', async () => {
    const r1 = await request(app)
      .post('/api/tables')
      .set(auth(tokenA))
      .send({ name: 'T1', seats: 2, area: 'Window' });
    assert.equal(r1.status, 201, JSON.stringify(r1.body));
    assert.equal(r1.body.name, 'T1');
    assert.equal(r1.body.seats, 2);
    assert.equal(r1.body.area, 'Window');
    assert.equal(r1.body.is_active, true);
    t.T1 = r1.body;

    const r2 = await request(app)
      .post('/api/tables')
      .set(auth(tokenA))
      .send({ name: 'T2', seats: 4 });
    assert.equal(r2.status, 201, JSON.stringify(r2.body));
    assert.equal(r2.body.seats, 4);
    t.T2 = r2.body;
  });

  it('duplicate table name → 409', async () => {
    const res = await request(app)
      .post('/api/tables')
      .set(auth(tokenA))
      .send({ name: 'T1', seats: 6 });
    assert.equal(res.status, 409);
    assert.equal(typeof res.body.error, 'string');
  });

  it('GET /api/tables without token → 401', async () => {
    const res = await request(app).get('/api/tables');
    assert.equal(res.status, 401);
  });

  it('list tables ordered by name', async () => {
    const res = await request(app).get('/api/tables').set(auth(tokenA));
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.map((x) => x.name), ['T1', 'T2']);
  });

  it('PATCH is_active toggles', async () => {
    const off = await request(app)
      .patch(`/api/tables/${t.T1.id}`)
      .set(auth(tokenA))
      .send({ is_active: false });
    assert.equal(off.status, 200, JSON.stringify(off.body));
    assert.equal(off.body.is_active, false);

    const on = await request(app)
      .patch(`/api/tables/${t.T1.id}`)
      .set(auth(tokenA))
      .send({ is_active: true });
    assert.equal(on.status, 200);
    assert.equal(on.body.is_active, true);
  });

  it("restaurant B cannot see, PATCH or DELETE A's table → 404", async () => {
    const list = await request(app).get('/api/tables').set(auth(tokenB));
    assert.equal(list.status, 200);
    assert.deepEqual(list.body, []);

    const patch = await request(app)
      .patch(`/api/tables/${t.T1.id}`)
      .set(auth(tokenB))
      .send({ seats: 10 });
    assert.equal(patch.status, 404);

    const del = await request(app).delete(`/api/tables/${t.T1.id}`).set(auth(tokenB));
    assert.equal(del.status, 404);

    // A's table is untouched
    const mine = await request(app).get('/api/tables').set(auth(tokenA));
    const t1 = mine.body.find((x) => x.id === t.T1.id);
    assert.equal(t1.seats, 2);
  });
});

describe('c) bookings and overlap', () => {
  it('book T2 19:00–20:30 → 201', async () => {
    const res = await request(app)
      .post('/api/reservations')
      .set(auth(tokenA))
      .send(booking(t.T2.id, 19, 0, 20, 30, { guestName: 'Early Guest' }));
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.table_id, t.T2.id);
    assert.equal(res.body.table_name, 'T2');
    assert.equal(res.body.status, 'booked');
    assert.equal(new Date(res.body.starts_at).toISOString(), at(DAY, 19, 0));
    assert.equal(new Date(res.body.ends_at).toISOString(), at(DAY, 20, 30));
    r.early = res.body;
  });

  it('overlapping 20:00–21:00 on T2 → 409 "already booked"', async () => {
    const res = await request(app)
      .post('/api/reservations')
      .set(auth(tokenA))
      .send(booking(t.T2.id, 20, 0, 21, 0));
    assert.equal(res.status, 409, JSON.stringify(res.body));
    assert.match(res.body.error, /already booked/);
  });

  it('back-to-back 20:30–22:00 on T2 → 201', async () => {
    const res = await request(app)
      .post('/api/reservations')
      .set(auth(tokenA))
      .send(booking(t.T2.id, 20, 30, 22, 0, { guestName: 'Late Guest' }));
    assert.equal(res.status, 201, JSON.stringify(res.body));
    r.late = res.body;
  });

  it('party of 6 on the 4-seat table → 400', async () => {
    const res = await request(app)
      .post('/api/reservations')
      .set(auth(tokenA))
      .send(booking(t.T2.id, 12, 0, 13, 0, { partySize: 6 }));
    assert.equal(res.status, 400, JSON.stringify(res.body));
    assert.equal(typeof res.body.error, 'string');
  });

  it('end before start → 400', async () => {
    const res = await request(app)
      .post('/api/reservations')
      .set(auth(tokenA))
      .send(booking(t.T2.id, 14, 0, 13, 0));
    assert.equal(res.status, 400);
  });

  it("B cannot book A's table → 404", async () => {
    const res = await request(app)
      .post('/api/reservations')
      .set(auth(tokenB))
      .send(booking(t.T1.id, 16, 0, 17, 0));
    assert.equal(res.status, 404);
  });

  it('GET /api/reservations lists the day ordered by starts_at', async () => {
    const res = await request(app)
      .get('/api/reservations')
      .query({ from: at(DAY, 0, 0), to: at(DAY, 23, 59) })
      .set(auth(tokenA));
    assert.equal(res.status, 200);
    const ids = res.body.map((x) => x.id);
    assert.ok(ids.includes(r.early.id));
    assert.ok(ids.includes(r.late.id));
    assert.ok(ids.indexOf(r.early.id) < ids.indexOf(r.late.id));
  });

  it('availability 19:30–21:00 for 2: T2 busy with conflict, T1 free and bestFit', async () => {
    const res = await request(app)
      .get('/api/availability')
      .query({ start: at(DAY, 19, 30), end: at(DAY, 21, 0), partySize: 2 })
      .set(auth(tokenA));
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const t1 = res.body.find((x) => x.name === 'T1');
    const t2 = res.body.find((x) => x.name === 'T2');
    assert.ok(t1 && t2, 'both tables present');
    assert.equal(t2.available, false);
    assert.ok(t2.conflict, 'T2 has a conflict');
    assert.equal(typeof t2.conflict.guest_name, 'string');
    assert.ok(t2.conflict.starts_at && t2.conflict.ends_at);
    assert.equal(t1.available, true);
    assert.equal(t1.tooSmall, false);
    assert.equal(t1.conflict, null);
    assert.equal(t1.bestFit, true);
    assert.equal(res.body.filter((x) => x.bestFit).length, 1);
  });
});

describe('d) cancel and re-activate', () => {
  it('cancel the 19:00 booking → 200', async () => {
    const res = await request(app)
      .patch(`/api/reservations/${r.early.id}/status`)
      .set(auth(tokenA))
      .send({ status: 'cancelled' });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.status, 'cancelled');
  });

  it('now 19:00–20:00 on T2 → 201', async () => {
    const res = await request(app)
      .post('/api/reservations')
      .set(auth(tokenA))
      .send(booking(t.T2.id, 19, 0, 20, 0, { guestName: 'Replacement Guest' }));
    assert.equal(res.status, 201, JSON.stringify(res.body));
  });

  it('re-activating the cancelled booking (status booked) → 409', async () => {
    const res = await request(app)
      .patch(`/api/reservations/${r.early.id}/status`)
      .set(auth(tokenA))
      .send({ status: 'booked' });
    assert.equal(res.status, 409, JSON.stringify(res.body));
    assert.equal(typeof res.body.error, 'string');
  });

  it('invalid status → 400', async () => {
    const res = await request(app)
      .patch(`/api/reservations/${r.late.id}/status`)
      .set(auth(tokenA))
      .send({ status: 'bogus' });
    assert.equal(res.status, 400);
  });
});

describe('e) public booking', () => {
  it('GET /api/public/:slug → 200', async () => {
    const res = await request(app).get(`/api/public/${slugA}`);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.name, A.name);
    assert.equal(res.body.slug, slugA);
    assert.ok(!('password_hash' in res.body));
  });

  it('GET /api/public/unknown-slug → 404', async () => {
    const res = await request(app).get(`/api/public/no-such-restaurant-${stamp}`);
    assert.equal(res.status, 404);
  });

  it('public booking for 2 at a free time → 201 with table_name (best fit T1)', async () => {
    const res = await request(app)
      .post(`/api/public/${slugA}/reservations`)
      .send({
        guestName: 'Online Guest',
        guestPhone: '555-0123',
        partySize: 2,
        start: at(DAY, 13, 0),
        end: at(DAY, 14, 0),
      });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.table_name, 'T1');
    assert.ok(res.body.reservation, 'reservation present');
    assert.equal(res.body.reservation.source, 'online');
  });

  it('all fitting tables full → public booking 409 "No table is free"', async () => {
    for (const tbl of [t.T1, t.T2]) {
      const res = await request(app)
        .post('/api/reservations')
        .set(auth(tokenA))
        .send(booking(tbl.id, 15, 0, 16, 0, { guestName: `Filler ${tbl.name}` }));
      assert.equal(res.status, 201, JSON.stringify(res.body));
    }
    const res = await request(app)
      .post(`/api/public/${slugA}/reservations`)
      .send({
        guestName: 'Too Late',
        guestPhone: '555-0124',
        partySize: 2,
        start: at(DAY, 15, 0),
        end: at(DAY, 16, 0),
      });
    assert.equal(res.status, 409, JSON.stringify(res.body));
    assert.match(res.body.error, /No table is free/);
  });
});

describe('validation (400 with fields)', () => {
  // Asserts a 400 whose `fields` object contains one of the given keys.
  function expectFields(res, ...keys) {
    assert.equal(res.status, 400, `expected 400, got ${res.status}: ${JSON.stringify(res.body)}`);
    assert.equal(typeof res.body.error, 'string');
    assert.ok(res.body.fields && typeof res.body.fields === 'object', `no fields: ${JSON.stringify(res.body)}`);
    assert.ok(
      keys.some((k) => k in res.body.fields),
      `fields should contain ${keys.join(' or ')}: ${JSON.stringify(res.body.fields)}`,
    );
  }
  const reg = (extra) => ({
    name: 'Valid Name',
    email: `test-${stamp}-v${Math.random().toString(36).slice(2, 8)}@test.local`,
    password: 'abcd1234',
    ...extra,
  });

  it('register: bad email → fields.email', async () => {
    expectFields(await request(app).post('/api/auth/register').send(reg({ email: 'not-an-email' })), 'email');
  });
  it('register: short password → fields.password', async () => {
    expectFields(await request(app).post('/api/auth/register').send(reg({ password: 'ab1' })), 'password');
  });
  it('register: password without a number → fields.password', async () => {
    expectFields(await request(app).post('/api/auth/register').send(reg({ password: 'abcdefghij' })), 'password');
  });
  it('register: 1-char name → fields.name', async () => {
    expectFields(await request(app).post('/api/auth/register').send(reg({ name: 'A' })), 'name');
  });

  const newTable = (body) => request(app).post('/api/tables').set(auth(tokenA)).send(body);
  it('tables: seats 0 → fields.seats', async () => {
    expectFields(await newTable({ name: 'V1', seats: 0 }), 'seats');
  });
  it('tables: seats 51 → fields.seats', async () => {
    expectFields(await newTable({ name: 'V2', seats: 51 }), 'seats');
  });
  it('tables: seats 2.5 → fields.seats', async () => {
    expectFields(await newTable({ name: 'V3', seats: 2.5 }), 'seats');
  });
  it('tables: area "Patio" → fields.area', async () => {
    expectFields(await newTable({ name: 'V4', seats: 4, area: 'Patio' }), 'area');
  });
  it('tables: empty name → fields.name', async () => {
    expectFields(await newTable({ name: '', seats: 4 }), 'name');
  });
  it('PATCH /api/tables/abc → 400 "Invalid id"', async () => {
    const res = await request(app).patch('/api/tables/abc').set(auth(tokenA)).send({ seats: 4 });
    assert.equal(res.status, 400, JSON.stringify(res.body));
    assert.match(res.body.error, /Invalid id/);
  });

  const book = (body) => request(app).post('/api/reservations').set(auth(tokenA)).send(body);
  it('bookings: guestName "" → fields.guestName', async () => {
    expectFields(await book(booking(t.T2.id, 11, 0, 12, 0, { guestName: '' })), 'guestName');
  });
  it('bookings: partySize 0 → fields.partySize', async () => {
    expectFields(await book(booking(t.T2.id, 11, 0, 12, 0, { partySize: 0 })), 'partySize');
  });
  it('bookings: end before start → fields.end/start', async () => {
    expectFields(await book(booking(t.T2.id, 14, 0, 13, 0)), 'end', 'start');
  });
  it('bookings: in the past → fields.start', async () => {
    expectFields(await book({ ...booking(t.T2.id, 12, 0, 13, 0), start: at(-1, 12, 0), end: at(-1, 13, 0) }), 'start', 'end');
  });
  it('bookings: outside opening hours (08:00–09:00) → fields.start/end', async () => {
    expectFields(await book(booking(t.T2.id, 8, 0, 9, 0)), 'start', 'end');
  });

  it('public booking without guestPhone → fields.guestPhone', async () => {
    const res = await request(app)
      .post(`/api/public/${slugA}/reservations`)
      .send({ guestName: 'No Phone', partySize: 2, start: at(DAY, 11, 0), end: at(DAY, 12, 0) });
    expectFields(res, 'guestPhone');
  });
});

describe('f) RACE: 10 parallel bookings for the same table and slot', () => {
  it('exactly one 201 and nine 409', async () => {
    const created = await request(app)
      .post('/api/tables')
      .set(auth(tokenA))
      .send({ name: 'RACE', seats: 4 });
    assert.equal(created.status, 201, JSON.stringify(created.body));
    const tableId = created.body.id;

    const body = {
      tableId,
      guestName: 'Racer',
      partySize: 2,
      start: at(RACE_DAY, 18, 0),
      end: at(RACE_DAY, 19, 30),
    };
    const results = await Promise.all(
      Array.from({ length: 10 }, (_, i) =>
        request(app)
          .post('/api/reservations')
          .set(auth(tokenA))
          .send({ ...body, guestName: `Racer ${i}` }),
      ),
    );
    const statuses = results.map((x) => x.status);
    const ok = statuses.filter((s) => s === 201).length;
    const conflict = statuses.filter((s) => s === 409).length;
    assert.equal(ok, 1, `statuses: ${statuses.join(',')}`);
    assert.equal(conflict, 9, `statuses: ${statuses.join(',')}`);

    const { rows } = await pool.query(
      "SELECT count(*)::int AS n FROM reservations WHERE table_id = $1 AND status IN ('booked','seated')",
      [tableId],
    );
    assert.equal(rows[0].n, 1);
  });
});
