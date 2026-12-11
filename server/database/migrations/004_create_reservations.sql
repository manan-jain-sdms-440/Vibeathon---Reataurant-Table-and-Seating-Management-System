-- 004: reservations + THE double-booking guarantee
CREATE TABLE reservations (
  id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  restaurant_id INTEGER            NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  table_id      INTEGER            NOT NULL,
  guest_name    VARCHAR(120)       NOT NULL CHECK (btrim(guest_name) <> ''),
  guest_phone   VARCHAR(30),
  party_size    SMALLINT           NOT NULL CHECK (party_size BETWEEN 1 AND 50),
  starts_at     TIMESTAMPTZ        NOT NULL,
  ends_at       TIMESTAMPTZ        NOT NULL,
  status        reservation_status NOT NULL DEFAULT 'booked',
  source        reservation_source NOT NULL DEFAULT 'phone',
  created_at    TIMESTAMPTZ        NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ        NOT NULL DEFAULT now(),

  -- a reservation's table must belong to the same restaurant (no cross-tenant bookings)
  CONSTRAINT reservations_table_fk FOREIGN KEY (table_id, restaurant_id)
    REFERENCES dining_tables (id, restaurant_id) ON DELETE CASCADE,
  CONSTRAINT reservations_time_valid   CHECK (ends_at > starts_at),
  CONSTRAINT reservations_max_duration CHECK (ends_at - starts_at <= INTERVAL '12 hours'),

  -- THE GUARANTEE: one table can never hold two ACTIVE bookings whose [start, end) ranges overlap.
  -- Enforced by PostgreSQL itself, so even simultaneous requests cannot double-book (error 23P01).
  CONSTRAINT reservations_no_double_booking EXCLUDE USING gist (
    table_id WITH =,
    tstzrange(starts_at, ends_at, '[)') WITH &&
  ) WHERE (status IN ('booked', 'seated'))
);

-- day view / dashboard: WHERE restaurant_id = $1 AND starts_at >= $2 AND starts_at < $3
CREATE INDEX reservations_restaurant_starts_idx ON reservations (restaurant_id, starts_at);
-- per-table lookups incl. inactive rows + fast cascade from dining_tables
CREATE INDEX reservations_table_starts_idx      ON reservations (table_id, starts_at);

CREATE TRIGGER reservations_set_updated_at
  BEFORE UPDATE ON reservations FOR EACH ROW EXECUTE FUNCTION set_updated_at();
