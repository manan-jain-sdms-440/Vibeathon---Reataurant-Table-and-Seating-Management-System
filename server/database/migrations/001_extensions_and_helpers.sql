-- 001: extensions + shared helpers
CREATE EXTENSION IF NOT EXISTS btree_gist;  -- lets the EXCLUDE constraint mix "=" (int) with "&&" (range)
CREATE EXTENSION IF NOT EXISTS citext;      -- case-insensitive e-mail uniqueness

CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TYPE table_area         AS ENUM ('Indoor', 'Outdoor', 'Window');
CREATE TYPE reservation_status AS ENUM ('booked', 'seated', 'completed', 'cancelled', 'no_show');
CREATE TYPE reservation_source AS ENUM ('phone', 'walk_in', 'online');
