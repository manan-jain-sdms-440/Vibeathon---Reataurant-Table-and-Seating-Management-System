-- 003: dining_tables (physical tables of a restaurant)
CREATE TABLE dining_tables (
  id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  restaurant_id INTEGER     NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  name          VARCHAR(40) NOT NULL CHECK (btrim(name) <> ''),
  seats         SMALLINT    NOT NULL CHECK (seats BETWEEN 1 AND 50),
  area          table_area  NOT NULL DEFAULT 'Indoor',
  is_active     BOOLEAN     NOT NULL DEFAULT true,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT dining_tables_restaurant_name_key UNIQUE (restaurant_id, name),  -- also serves "tables of restaurant X"
  CONSTRAINT dining_tables_id_restaurant_key   UNIQUE (id, restaurant_id)     -- target of the composite FK below
);

CREATE TRIGGER dining_tables_set_updated_at
  BEFORE UPDATE ON dining_tables FOR EACH ROW EXECUTE FUNCTION set_updated_at();
