# 6. Presentation: 5-Minute Demo Script

**Before the demo:**
- Run `npm run db:reset` for fresh seed data.
- Run `npm run dev`.
- Open http://localhost:3900 (it redirects to /home) in one tab and http://localhost:3900/book/the-spice-route in a second tab.

## 0:00–0:45 · The problem
- Restaurants take bookings from phone calls, walk-ins and the web **at the same time**.
- Paper books and simple apps "check, then save", so two people can promise the same table for 19:00. The result is a double-booked table, an angry guest, and lost revenue.
- **Our goal:** make double booking *impossible*, and make seating fast for the host.

## 0:45–1:30 · The approach (show docs/ARCHITECTURE.md, the three-layer table)
1. **UI:** live availability. A busy table can't be clicked.
2. **API:** a transaction with a row lock, returning a clear 409 message.
3. **Database:** a PostgreSQL `EXCLUDE` constraint on table + time range. Even two requests in the same millisecond can't both win.

## 1:30–3:30 · Live demo
1. Open http://localhost:3900, which redirects to `/home`. The landing page and the Sign in / Register card are on one screen. **Sign in** as `spice@demo.test` / `Password@123`; the demo hint is under the form.
2. **Dashboard:** stat cards (bookings, guests, seated now, free tables), the floor view, and today's bookings. Click **Seat** on a booking, and the floor view updates.
3. **New booking:**
   - Pick tomorrow at 19:00, party of 2. The tables appear as *Available*, *Booked by X*, or *Too small*, and the smallest table that fits is pre-selected as **Best fit**.
   - Enter the guest name and **Confirm booking**.
4. **Try to double-book:** open **New booking** again with the same time. That table is now disabled: "Booked by …".
5. **Guest channel:** in the second tab, book the same date and time as a guest. The system **auto-assigns another free table**, and the booking appears on the dashboard as *online*.
6. **Validation:** submit an empty form or a past time. Each field shows its own error; the server enforces the same rules.
7. **Sessions:** a fixed 24-hour session; the end time is shown in the top bar. The 15-minute access token is renewed silently with a rotating refresh token.

## 3:30–4:15 · Proof that it works
- Run `npm test`. The full API suite passes, including the **race test**: 10 simultaneous requests for one table and slot give **exactly 1 booking and 9 × 409**.
- Run `npm run test:e2e`. A real Chrome browser registers, adds a table, books, is blocked from double-booking, and books as a guest.

## 4:15–5:00 · How AI was used (docs/AI_WORKFLOW.md)
- Claude Code planned against the real environment and checked library docs with Context7.
- It wrote a shared contract, then ran **three agents in parallel**: backend, frontend and an independent tester.
- Mid-build requirement changes (refresh tokens, migrations, ports, validation) went into the contract and out to every agent.
- The tester writes tests from the contract and never edits app code.
- **Close:** "Double booking isn't reduced, it's impossible: the database itself guarantees it."
