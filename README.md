# TableGuard: Restaurant Reservations & Seating Without Double Booking

**Vibeathon topic:** design a solution to improve restaurant table reservations and seating management.

## Judging criteria map
| Criterion | Where to look |
|---|---|
| 1. Problem understanding | [docs/PROBLEM_AND_SOLUTION.md](docs/PROBLEM_AND_SOLUTION.md): stakeholders, root causes, measurable goals, scope |
| 2. Thinking and approach | [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md): the three-layer guarantee, architecture and sequence diagrams, ER model, auth, validation, trade-offs |
| 3. Use of AI tools | [docs/AI_WORKFLOW.md](docs/AI_WORKFLOW.md): plan mode, Context7 doc checks, contract-first multi-agent build, an independent testing agent |
| 4. Working solution | `npm run dev` + [Test results](#test-results) + [Demo script](docs/DEMO_SCRIPT.md) |
| 5. Creativity and usability | [docs/UI_DESIGN.md](docs/UI_DESIGN.md): full-width split-screen dashboard and home page, restaurant-themed loader. Best-fit table suggestion, live floor view, one-click seat/complete, public guest booking page (`/book/<slug>`) with an auto-assigned table, inline validation |
| 6. Presentation | [docs/DEMO_SCRIPT.md](docs/DEMO_SCRIPT.md) (5-minute walkthrough) |

## The problem
Restaurants take bookings from several places at once: phone calls, walk-ins and online guests. Spreadsheets, paper books and simple apps let two people take the same table at the same time. The result is double-booked tables, angry guests and wasted covers.

## The solution
TableGuard is a reservation and seating dashboard. Each restaurant registers, logs in and manages its own tables. Its core promise:

> **A table can never hold two active bookings whose times overlap.** Not in the UI, not in the API, not even when two requests arrive at the same millisecond.

### Three layers of protection
| Layer | What it does |
|---|---|
| **1. Live availability (UI)** | The booking dialog shows every table as *Available*, *Booked by X 19:00–20:30*, or *Too small*. Only free tables that fit the party can be picked. The smallest one that fits is suggested as **Best fit**, so big tables aren't wasted. |
| **2. Transactional check (API)** | Booking runs inside a PostgreSQL transaction. It locks the table row (`SELECT … FOR UPDATE`) and checks for overlaps before inserting. A clash returns **HTTP 409** with a clear message. |
| **3. Database guarantee (PostgreSQL)** | `EXCLUDE USING gist (table_id WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&) WHERE (status IN ('booked','seated'))`. If two requests race, the database itself rejects the second (error `23P01` → 409). A booking that starts exactly when another ends is allowed. |

### Features
- **Restaurant accounts:** register and sign in with a short-lived **access token** (JWT, 15 min) and a **refresh token**, within a **fixed 24-hour session** from sign-in.
  - The refresh token is rotated on every use, and only its SHA-256 hash is stored.
  - Logout revokes it.
  - The web app refreshes expired access tokens silently.
  - Every restaurant sees only its own data.
- **Dashboard:** bookings, guests, seated now and free tables now. A floor view shows each table's live state. The bookings list has one-click Seat / Done / Cancel / No-show.
- **New booking:** pick a date, time, duration and party size, see live table availability, and confirm. Works for phone bookings and walk-ins.
- **Table management:** add tables, turn them on or off, and delete them.
- **Public guest booking page** at `/book/<restaurant-slug>`. Guests book online and the system auto-assigns the best-fit free table, with the same guarantee.

## Database design
| Table | Purpose | Key constraints and indexes |
|---|---|---|
| `restaurants` | A restaurant's login account | `citext` unique email, unique slug, `close_time > open_time` |
| `dining_tables` | The restaurant's physical tables | unique (restaurant, name), seats 1–50, `area` enum |
| `reservations` | Bookings | composite FK (table_id, restaurant_id) blocks cross-restaurant bookings; `ends_at > starts_at`; **EXCLUDE overlap constraint**; indexes on (restaurant_id, starts_at) and (table_id, starts_at) |
| `refresh_tokens` | Login sessions | unique SHA-256 hash, expiry, revocation |

Status and source use PostgreSQL enums. Every table has an `updated_at` trigger.

## Tech stack
- **Frontend:** Next.js 16 (App Router) + Material UI 9
- **Backend:** Node.js 20 + Express 5
- **Database:** PostgreSQL (uses the `btree_gist` extension for the exclusion constraint)
- **Tests:** Node test runner + supertest (API), and Playwright with installed Chrome (end-to-end)

## Project structure
```
Vibeathon/
├── package.json          # root scripts (npm run dev starts both apps)
├── docs/API_CONTRACT.md  # API + UI contract
├── server/               # Express API
│   ├── database/
│   │   ├── migrations/   # 001…005 versioned SQL (enums, tables, indexes, the no-double-booking constraint)
│   │   └── seeders/      # demo data
│   ├── scripts/          # db-create.js, migrate.js (tracks schema_migrations), seed.js
│   ├── src/
│   │   ├── config/       # env loading
│   │   ├── db/           # pg pool
│   │   ├── middleware/   # JWT auth, error handler
│   │   ├── routes/       # auth, tables, reservations, public
│   │   ├── services/     # booking logic (availability, transactional booking)
│   │   └── utils/
│   └── tests/            # API tests (incl. the 10-request race test)
└── client/               # Next.js + MUI web app
    ├── app/              # pages: /home (landing + Sign in / Register), /dashboard, /dashboard/tables, /book/[slug]; / redirects to /home
    ├── components/       # dashboard building blocks
    ├── lib/              # API client, auth, time helpers
    ├── theme/            # MUI theme
    └── e2e/              # browser smoke test
```

## Getting started
Prerequisites: Node 20+ and a running PostgreSQL server.

```bash
# 1. Install everything
npm run install:all

# 2. Configure the database connection
cp server/.env.example server/.env   # then set PGPASSWORD and JWT_ACCESS_SECRET
# client/.env.local holds NEXT_PUBLIC_API_URL=http://localhost:8090

# 3. Create the database "restaurant_reservations", run migrations and seed demo data
npm run setup

# 4. Start the API (:8090) and the web app (:3900) together
npm run dev
```
Then open http://localhost:3900. It redirects to `/home`, where you can sign in or register.

### Demo accounts (from the seeder)
| Restaurant | Email | Password | Guest booking page |
|---|---|---|---|
| The Spice Route | spice@demo.test | Password@123 | http://localhost:3900/book/the-spice-route |
| Olive & Thyme | olive@demo.test | Password@123 | http://localhost:3900/book/olive-and-thyme |
| Harbor Grill | harbor@demo.test | Password@123 | http://localhost:3900/book/harbor-grill |

## Scripts
| Command | What it does |
|---|---|
| `npm run dev` | Starts the Express API and the Next.js app together |
| `npm run setup` | Creates the DB if missing, runs pending migrations, seeds demo data |
| `npm run db:migrate` | Applies pending migrations (tracked in `schema_migrations`) |
| `npm run db:reset` | Drops and re-applies all migrations, then re-seeds |
| `npm run db:seed` | Re-seeds demo data (wipes existing data) |
| `npm test` | API test suite, including the race test: 10 parallel bookings for one table and slot, **exactly 1 succeeds** |
| `npm run test:e2e` | Browser smoke test (needs `npm run dev` running) |

## Try the double-booking protection
1. Sign in as `spice@demo.test` and click **New booking**. Pick a time, choose a table and confirm.
2. Click **New booking** again with the same time. That table now shows *Booked by …* and can't be picked.
3. Try it at the API level too. Posting the same table and time again returns **409: "Table T4 is already booked from 19:00 to 20:30"**.
4. Run `npm test` and watch the race test: 10 simultaneous requests, one booking.

## Test results
Last verified run, on the live servers after `npm run db:reset` and `npm run dev`:

| Suite | Command | Result |
|---|---|---|
| API (Node test runner + supertest) | `npm test` | **57 / 57 passed**, 0 failed |
| End-to-end (Playwright + installed Chrome) | `npm run test:e2e` | **6 / 6 steps passed** |

What the suites cover:
- **Sign-in and sessions:**
  - Auth: register, login, `/me`, bad or missing tokens.
  - **24-hour session:** `sessionExpiresAt` is about 24 hours ahead and is unchanged after a refresh.
  - Refresh-token **rotation**: a reused token gets 401. Logout revokes the token.
- **Tables:** creating, a duplicate name gets 409, and **restaurant isolation** (another restaurant's table gets 404).
- **Bookings:**
  - An overlap gets **409**, and a back-to-back booking is allowed.
  - A party bigger than the table gets 400.
  - Availability returns `bestFit` and `conflict`.
  - Cancelling frees the slot; re-activating into an overlap gets 409.
- **Public guest booking:** the table is auto-assigned, and when nothing is free the guest gets 409 "No table is free".
- **Validation:** every field rule returns 400 with a `fields` map.
- **Race:** 10 simultaneous requests for one table and slot give **exactly 1 × 201 and 9 × 409**, with one active row in the DB.
- **E2E:** `/` → `/home` → Register → add a table → book → **the same slot is disabled in the UI** → guest booking → the repeat guest booking is refused.
