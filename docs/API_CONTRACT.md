# TableGuard: Shared Contract (backend, frontend and tester all follow this exactly)

## Ports and environment
- API: Express on http://localhost:8090. All routes are under `/api`. CORS allows http://localhost:3900.
- Web: Next.js on http://localhost:3900. `client/.env.local` sets `NEXT_PUBLIC_API_URL=http://localhost:8090`.
- Database: PostgreSQL `restaurant_reservations`. The connection settings come from the PG* variables in `server/.env`.

## Folder structure
```
server/
  database/migrations/*.sql        versioned SQL migrations (DONE by main; table names: restaurants, dining_tables, reservations, refresh_tokens)
  database/seeders/demo.seeder.js  `export async function seed(client)`: inserts the demo data (BACKEND)
  scripts/db-create.js             creates the DB if missing (DONE)
  scripts/migrate.js               applies pending migrations, `--fresh` drops and re-applies (DONE)
  scripts/seed.js                  runs every seeder in database/seeders in one transaction (BACKEND)
  src/index.js                     app.listen(PORT)
  src/app.js                       builds and `export default app` (no listen); used by the tests
  src/config/env.js                dotenv.config({ path: <abs server/.env>, quiet: true }); exports config
  src/db/pool.js                   `export const pool = new pg.Pool()` (reads the PG* env vars)
  src/middleware/auth.js           requireAuth: verifies the Bearer ACCESS token → req.restaurantId
  src/middleware/errorHandler.js   maps HttpError → status; pg 23P01 → 409; 23505 → 409; else 500
  src/utils/httpError.js, src/utils/slugify.js
  src/services/token.service.js    issueTokens(), rotateRefreshToken(), revokeRefreshToken()
  src/services/booking.service.js  getAvailability(), createReservation() (one transaction), findBestFreeTable()
  src/routes/auth.routes.js, tables.routes.js, reservations.routes.js, public.routes.js
  tests/api.test.js                TESTER owns this
client/
  app/layout.js                    AppRouterCacheProvider (@mui/material-nextjs/v16-appRouter) + ThemeRegistry
  app/home/page.js (landing + Sign in / Register tabs), app/page.js → redirects to /home
  app/dashboard/page.js, app/dashboard/tables/page.js, app/book/[slug]/page.js
  components/                      AppShell, NewBookingDialog, StatCards, FloorView, BookingsTable, etc.
  lib/api.js, lib/auth.js, lib/time.js
  theme/theme.js, theme/ThemeRegistry.js   ('use client')
  e2e/smoke.mjs                    TESTER owns this
```

## JSON shapes
- **restaurant:** `{ id, name, slug, email, phone, address, open_time: "11:00:00", close_time: "23:00:00" }`
- **table:** `{ id, name, seats, area, is_active }`. `area` is one of "Indoor", "Outdoor" or "Window".
- **reservation:** `{ id, table_id, table_name, guest_name, guest_phone, party_size, starts_at, ends_at, status, source }`
  - `starts_at` and `ends_at` are ISO strings.
  - `status`: booked, seated, completed, cancelled or no_show.
  - `source`: phone, walk_in or online.
- **Errors:** every error is `{ "error": "Human readable message" }`.
- **Auth (access + refresh tokens):**
  - **Access token:** a JWT signed with JWT_ACCESS_SECRET, payload `{ sub: restaurantId }`, valid for ACCESS_TOKEN_TTL (15m).
    - Send it as `Authorization: Bearer <accessToken>`.
    - A missing or invalid token returns 401 `{error:"Authentication required"}`.
    - An expired token returns 401 `{error:"Access token expired", code:"TOKEN_EXPIRED"}`.
  - **Refresh token:** an opaque random string (crypto.randomBytes(48).toString('hex')).
    - Only its SHA-256 hex hash is stored, in `refresh_tokens`, valid for SESSION_TTL_HOURS (24).
    - **The session lasts 24 hours from sign-in, as a fixed limit.** A rotated refresh token keeps the ORIGINAL expires_at, so refreshing never extends the session. After 24 hours the user must sign in again.
    - It is **rotated** on every refresh: the old one is revoked and a new pair is issued.
    - Revoked, expired or unknown tokens return 401.
- **Times:** the client always sends ISO timestamps (`new Date(localDate+localTime).toISOString()`).
  - A table is busy if one of its reservations has status booked or seated and overlaps `[start, end)`.
  - A booking that starts exactly when another ends is allowed.

## Endpoints
| Method | Path | Auth | Body / query | Success | Errors |
|---|---|---|---|---|---|
| POST | /api/auth/register | – | {name,email,password,phone?,address?} | 201 {accessToken, refreshToken, restaurant} | 400 missing fields or password < 6 chars; 409 email already registered |
| POST | /api/auth/login | – | {email,password} | 200 {accessToken, refreshToken, restaurant} | 401 "Invalid email or password" |
| POST | /api/auth/refresh | – | {refreshToken} | 200 {accessToken, refreshToken} (rotated) | 400 missing; 401 "Session expired, please sign in again" |
| POST | /api/auth/logout | – | {refreshToken} | 204 (revokes it; also 204 if already invalid) | 400 missing |
| GET | /api/auth/me | JWT | – | 200 {restaurant} | 401 |
| GET | /api/tables | JWT | – | 200 [table] ordered by name | 401 |
| POST | /api/tables | JWT | {name,seats,area?} | 201 table | 400; 409 duplicate name |
| PATCH | /api/tables/:id | JWT | {name?,seats?,area?,is_active?} | 200 table | 404 if not this restaurant's |
| DELETE | /api/tables/:id | JWT | – | 204 | 404 |
| GET | /api/reservations | JWT | ?from=ISO&to=ISO | 200 [reservation] ordered by starts_at | 400 |
| GET | /api/availability | JWT | ?start=ISO&end=ISO&partySize=N | 200 [{id,name,seats,area,available,tooSmall,bestFit,conflict}] | 400 |
| POST | /api/reservations | JWT | {tableId,guestName,guestPhone?,partySize,start,end,source?} | 201 reservation | 400 bad input, or party bigger than the table ("Table T4 seats only 4 guests"); 404 table; **409 "Table T4 is already booked from 19:00 to 20:30"** |
| PATCH | /api/reservations/:id/status | JWT | {status} | 200 reservation | 400; 404; 409 if re-activating overlaps |
| GET | /api/public/:slug | – | – | 200 {name,slug,address,phone,open_time,close_time} | 404 |
| POST | /api/public/:slug/reservations | – | {guestName,guestPhone?,partySize,start,end} | 201 {reservation, table_name} | 400; 404; **409 "No table is free for N guests at that time. Please try another time."** |

Availability fields:
- Only active tables are included, ordered by seats and then name.
- `tooSmall = seats < partySize`.
- `conflict` is `{guest_name, starts_at, ends_at}` for the first overlapping active reservation, or `null`.
- `available = !tooSmall && !conflict`.
- `bestFit` is true for exactly one table: the available table with the fewest seats.

The public booking auto-assigns the best-fit free table inside the same transaction, with `source='online'`.

## Seeded demo data
- Logins: `spice@demo.test`, `olive@demo.test`, `harbor@demo.test`. The password for all is `Password@123`.
- Slugs: `the-spice-route`, `olive-and-thyme`, `harbor-grill`.
- Each restaurant has 8 tables named T1–T8 with seats 2,2,4,4,4,6,6,8 and areas Window, Indoor or Outdoor.
- There are about 15 reservations per restaurant for today and tomorrow, at local times.

## Exact UI labels (the E2E test selects by these)
- **Routes:**
  - `/` redirects to `/home`.
  - `/login` and `/register` also redirect to `/home`; those pages no longer exist.
  - Unauthenticated dashboard access, a failed refresh, and logout all go to `/home`.
  - On `/home`, a signed-in user (tg_access present) is sent to `/dashboard`.
- **Home page /home:**
  - The landing content sits on the left: value proposition, the three-layer guarantee, features.
  - An auth Card sits on the right, with MUI Tabs labelled "Sign in" and "Register" (role=tab). "Sign in" is the default tab.
  - **Only the active tab's form is rendered.** The other is unmounted, so labels are never duplicated.
- **Sign in form:**
  - TextFields "Email" and "Password".
  - Button "Sign in".
  - Demo-account hint.
- **Register form:**
  - TextFields "Restaurant name", "Email", "Password", "Phone", "Address".
  - Button "Create account".
- Dashboard:
  - Button "New booking" opens a Dialog.
  - The Dialog has TextFields "Date" (type=date) and "Time" (a Select of HH:MM 30-minute slots inside opening hours), "Duration" (Select: 60/90/120 minutes) and "Party size" (type=number).
  - Each table is a card button whose accessible name begins with the table name, e.g. "T1".
  - Busy cards are disabled.
  - Guest fields are labelled "Guest name" and "Phone".
  - The submit button is "Confirm booking".
  - Errors show in an MUI `<Alert severity="error">`, which has role=alert.
- Tables page:
  - Button "Add table" opens a Dialog with fields "Table name", "Seats" and "Area".
  - The submit button is "Save table".
- Guest page /book/[slug]:
  - Fields "Date", "Time", "Party size", "Your name", "Phone".
  - Button "Book table".
  - Success text contains "Booking confirmed".
  - A 409 shows an Alert with the server message.
- localStorage keys: `tg_access`, `tg_refresh`, `tg_restaurant`.
- **Client token handling (lib/api.js):**
  - Every authenticated request sends the access token.
  - On a 401 from a non-auth endpoint, call POST /api/auth/refresh once. Concurrent 401s share one in-flight refresh promise.
  - On success, store the new pair and retry the original request once.
  - If the refresh fails, clear storage and redirect to /login.
  - Logout calls POST /api/auth/logout, then clears storage.

## Validation rules (enforced on the SERVER and mirrored on the CLIENT)
- Strings are trimmed before checks, and empty optional strings become null.
- **Server error format:** `400 { "error": "<first problem>", "fields": { "<fieldName>": "<message>" } }`, using the request's camelCase field names. Validation runs before any DB access.
- **Unknown fields** in request bodies are ignored.

| Field | Rule | Message example |
|---|---|---|
| name (restaurant) | required, 2–120 chars | "Restaurant name must be 2–120 characters" |
| email | required, max 254, matches `^[^\s@]+@[^\s@]+\.[^\s@]{2,}$`, stored lowercased | "Enter a valid email address" |
| password (register) | 8–72 chars, at least one letter and one number | "Password must be 8–72 characters with at least one letter and one number" |
| password (login) | required | "Password is required" |
| phone (restaurant, optional) / guestPhone | if present: `^\+?[0-9][0-9\s\-()]{6,19}$` | "Enter a valid phone number" |
| guestPhone (public booking) | **required** + the pattern above | "Phone is required" |
| address | optional, max 255 | |
| refreshToken | required, 96 hex chars | "Refresh token is required" / 401 if unknown |
| table name | required, 1–40 chars | "Table name must be 1–40 characters" |
| seats | integer 1–50 | "Seats must be a whole number from 1 to 50" |
| area | one of Indoor, Outdoor, Window | "Area must be Indoor, Outdoor or Window" |
| is_active | boolean | |
| guestName | required, 2–120 chars | "Guest name must be 2–120 characters" |
| partySize | integer 1–50 | "Party size must be a whole number from 1 to 50" |
| start / end | valid ISO date-times; end > start; duration 15 min–12 h | "End time must be after start time" |
| start (new booking) | not more than 5 minutes in the past | "Booking time cannot be in the past" |
| start / end vs hours | the booking must fall inside the restaurant's open_time–close_time, local server time, same day | "Bookings must be between 11:00 and 23:00" |
| tableId | positive integer | |
| source (staff) | phone or walk_in (online is only set by the public endpoint) | |
| status | booked, seated, completed, cancelled or no_show | |
| :id route params | positive integer, otherwise 400 "Invalid id" (never 500) | |
| from / to (list) | valid ISO, to > from, range ≤ 31 days | |
| availability query | start/end/partySize as above (the past-time rule does not apply) | |

The 400 checks run in this order: shape and format first, then hours, then the past-time check. Party size bigger than the table's seats stays a 400 in the service.

**Client:**
- Every form validates on submit and on blur, using the same rules.
- Each TextField shows `error` + `helperText`.
- Submit buttons are disabled while a request is in flight.
- Server `fields` errors are mapped onto the matching inputs; the server `error` is shown in an Alert.
- Required fields are marked with `required`.
- Number inputs set min and max.
- The date input has `min` set to today's date.

## Loader (LOADER agent owns client/components/loader/; FRONTEND agent integrates it)
`import RestaurantLoader from '@/components/loader/RestaurantLoader';`

| Prop | Values | Meaning |
|---|---|---|
| `variant` | `'page'` (default), `'section'`, `'inline'` | `page` = centred full-viewport overlay; `section` = block of about 160–220px inside a card or dialog; `inline` = 20–24px glyph for buttons and chips |
| `label` | string | Visible message (page/section) and aria-label, e.g. "Loading today's bookings…" |
| `restaurantName` | string (optional) | Personalises the page/section loader. If omitted, read from localStorage `tg_restaurant` (client only, guarded) |

- Accessibility: the root has `role="progressbar"` and `aria-label={label}`, plus `aria-busy="true"`. **Never role="status" or role="alert"**, because those roles are reserved for Snackbars and error Alerts in the E2E test.
- Restaurant-themed and unique, not a plain spinner. It respects `prefers-reduced-motion`.
- It uses theme colours and needs no new packages.
- **Where it is used:**
  - **page:**
    - the auth check on /home and /dashboard;
    - the first data load of the dashboard, the tables page and /book/[slug].
  - **section:**
    - the availability fetch in the New booking dialog;
    - a date change on the dashboard (bookings and floor area);
    - a table list refresh.
  - **inline:** inside every submit or action button while its request is in flight. The button is disabled and keeps its text, e.g. "Confirm booking", so E2E selectors still match.
