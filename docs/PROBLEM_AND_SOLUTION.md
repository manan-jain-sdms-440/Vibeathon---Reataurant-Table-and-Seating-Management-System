# 1. Problem Understanding

## The topic
> Design a solution to improve restaurant table reservations and seating management.

## Who is affected
| Stakeholder | What they need |
|---|---|
| **Restaurant host / front desk** | To take a booking in seconds, see at a glance which tables are free, and never promise a table twice |
| **Restaurant owner / manager** | Full tables (no wasted covers), fewer angry guests, one place to manage tables and bookings |
| **Guest** | To book a table online without phoning, and get a confirmed table, not a "we'll call you back" |

## Root causes of today's pain
1. **Several booking channels at once.**
   - Phone, walk-ins and online requests all compete for the same tables.
   - With a paper book or a shared spreadsheet, two staff members can give away the same table at the same time.
2. **Time overlap is hard for humans.**
   - A 19:00 booking blocks a table until about 20:30.
   - Staff must mentally check every booking on that table for overlap, and mistakes cause **double booking**.
3. **Race conditions in software.**
   - Even simple apps "check, then insert".
   - Two requests that check at the same moment both see "free" and both insert.
   - Most systems are only safe at the UI level.
4. **Poor seat utilisation.**
   - Seating a couple at an 8-seat table wastes capacity during peak hours.
5. **No live picture of the floor.**
   - Hosts can't see what is seated now, what's next, and what's free.

## Goals (what "solved" means)
| # | Goal | How it is measured |
|---|---|---|
| G1 | **Zero double bookings**: one table can never hold two active bookings that overlap | Enforced by a PostgreSQL constraint; a race test sends 10 simultaneous requests and exactly 1 succeeds |
| G2 | Fast booking for staff | New booking = pick time + party size → system shows free tables and suggests the best fit → confirm |
| G3 | Better seat utilisation | "Best fit" = the smallest free table that fits the party |
| G4 | Live floor overview | Dashboard: bookings, guests, seated now, free tables now, plus a per-table state |
| G5 | Self-service for guests | Public booking link per restaurant with automatic table assignment, under the same guarantee |
| G6 | Each restaurant's data is isolated | Each restaurant registers and logs in, and sees only its own tables and bookings |

## Scope
**In scope:**
- Restaurant registration and login (access and refresh tokens).
- Table management.
- Staff bookings (phone and walk-in).
- Public guest bookings.
- The seating lifecycle: booked → seated → completed, or cancelled / no-show.
- Opening-hours rules.
- Full input validation.
- Demo seed data.

**Out of scope for this 60-minute build (possible next steps):**
- SMS/email confirmations.
- Deposits and payments.
- Combining tables for large parties.
- A waitlist.
- Multiple staff users per restaurant with roles.
- Analytics on no-show rates.
