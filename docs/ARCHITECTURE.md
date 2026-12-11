# 2. Thinking & Approach

## Key design decision: make double booking *impossible*, not just *unlikely*
Checking for overlap in the UI or the API alone is not enough. Two requests that arrive together can both pass a "check, then insert". So the guarantee is built in **three layers**, and the last one lives in the database:

| Layer | Where | Mechanism | Why it matters |
|---|---|---|---|
| 1. Prevent | UI | Live availability: each table is shown as *Available*, *Booked by X 19:00–20:30*, or *Too small*. Busy tables cannot be clicked. | Staff never even try to double-book |
| 2. Check | API | Transaction: `SELECT … FOR UPDATE` on the table row, then an overlap query, then `INSERT`. A clash returns **409** with a human message. | Gives clear, specific feedback |
| 3. Guarantee | PostgreSQL | `EXCLUDE USING gist (table_id WITH =, tstzrange(starts_at, ends_at, '[)') WITH &&) WHERE (status IN ('booked','seated'))` | Even simultaneous requests cannot both succeed. Error `23P01` is mapped to 409 |

Details:
- `[)` (start inclusive, end exclusive) lets a 19:00–20:30 booking sit right next to a 20:30–22:00 booking.
- The `WHERE` clause means cancelled, completed and no-show bookings **free the slot automatically**.
- Re-activating a cancelled booking is checked against the same constraint.

## System architecture
```mermaid
flowchart LR
  subgraph Browser
    S[Staff dashboard<br/>Next.js + MUI]:::fe
    G[Guest booking page<br/>/book/:slug]:::fe
  end
  subgraph API[Express 5 API :8090]
    V[validate middleware] --> R[routes]
    R --> A[auth: JWT access + refresh]
    R --> B[booking.service<br/>transaction + FOR UPDATE]
  end
  DB[(PostgreSQL<br/>restaurant_reservations<br/>EXCLUDE constraint)]
  S -- Bearer access token --> V
  G -- public, no login --> V
  B --> DB
  A --> DB
  classDef fe fill:#e0f2f1,stroke:#0f766e;
```

## Booking flow (staff)
```mermaid
sequenceDiagram
  participant U as Host
  participant UI as Dashboard
  participant API as Express
  participant DB as PostgreSQL
  U->>UI: date, time, duration, party size
  UI->>API: GET /api/availability
  API->>DB: overlap query per active table
  API-->>UI: tables: available / booked by X / too small + bestFit
  U->>UI: pick table, guest name, Confirm
  UI->>API: POST /api/reservations
  API->>DB: BEGIN; SELECT table FOR UPDATE; overlap check; INSERT; COMMIT
  alt overlap or race
    DB-->>API: conflict / 23P01
    API-->>UI: 409 "Table T4 is already booked from 19:00 to 20:30"
  else ok
    API-->>UI: 201 reservation
  end
```

The guest flow is the same, except the server **auto-assigns the best-fit free table** inside the transaction.

## Data model
```mermaid
erDiagram
  restaurants ||--o{ dining_tables : has
  restaurants ||--o{ reservations : owns
  dining_tables ||--o{ reservations : "booked for"
  restaurants ||--o{ refresh_tokens : sessions
  restaurants { int id PK; citext email UK; varchar slug UK; time open_time; time close_time }
  dining_tables { int id PK; int restaurant_id FK; varchar name; smallint seats; table_area area; bool is_active }
  reservations { int id PK; int restaurant_id FK; int table_id FK; smallint party_size; timestamptz starts_at; timestamptz ends_at; reservation_status status; reservation_source source }
  refresh_tokens { bigint id PK; int restaurant_id FK; char64 token_hash UK; timestamptz expires_at; timestamptz revoked_at }
```

Schema choices:
- **Composite FK** `(table_id, restaurant_id) → dining_tables(id, restaurant_id)`. A booking can never point at another restaurant's table.
- **Enums** (`table_area`, `reservation_status`, `reservation_source`) instead of free text. They are compact and reject invalid values at the database level.
- **CHECK constraints:**
  - `ends_at > starts_at`;
  - a booking lasts at most 12 hours;
  - seats and party size are 1–50;
  - `close_time > open_time`;
  - the slug format;
  - names are not blank.
- **`citext` email.** `Owner@X.com` and `owner@x.com` count as the same account.
- **Indexes for the real queries:**
  - `(restaurant_id, starts_at)` for the day view;
  - `(table_id, starts_at)` for per-table lookups and cascades;
  - the GiST index behind the EXCLUDE constraint serves the overlap checks.
- **`updated_at` triggers** and identity primary keys.
- **Versioned migrations** in `server/database/migrations`, recorded in `schema_migrations` so each one applies exactly once.

## Authentication
- **Access token:** a JWT that lasts 15 minutes, payload `{sub: restaurantId}`. It goes in the `Authorization: Bearer` header.
- **Refresh token:** a random 96-hex-character string. Only its **SHA-256 hash** is stored, so a database leak does not leak sessions.
- **Session length:** a **fixed 24 hours from sign-in**. A rotated refresh token keeps the original expiry, so refreshing never extends the session. Access tokens never outlive the session.
- **Rotation:** every refresh revokes the old token and issues a new pair. Reusing a token returns 401. Logout revokes it.
- **In the web app:** on a 401, `lib/api.js` makes one refresh call, shared by all requests waiting at that moment, then retries the request once. If that fails, it signs the user out.

## Validation
- Every field is validated on the **server**, by a zero-dependency validation module plus a `validate` middleware that runs before any database access.
- Validation errors return `400 {error, fields}`.
- The same rules are mirrored on the **client**, so each field shows its error inline.
- Business rules (opening hours, no past bookings, party size ≤ seats) live in the booking service.

## Trade-offs (deliberate, given 60 minutes)
| Choice | Why | Next step |
|---|---|---|
| Refresh token in localStorage, sent in the JSON body | Simple cross-port setup (3900 → 8090) | httpOnly SameSite cookie |
| Fixed-duration bookings chosen by staff (60/90/120 min) | Easy to understand | Duration rules per party size or time of day |
| One login per restaurant | Covers the problem statement | Staff accounts with roles |
| Times in the server's local timezone for the opening-hours rule | Single-venue demo | Store a timezone per restaurant |
