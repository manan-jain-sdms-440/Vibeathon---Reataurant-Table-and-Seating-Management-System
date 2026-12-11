-- 002: restaurants (tenant / login account)
CREATE TABLE restaurants (
  id            INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  name          VARCHAR(120) NOT NULL CHECK (btrim(name) <> ''),
  slug          VARCHAR(140) NOT NULL CHECK (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
  email         CITEXT       NOT NULL,
  password_hash TEXT         NOT NULL,
  phone         VARCHAR(30),
  address       VARCHAR(255),
  open_time     TIME         NOT NULL DEFAULT '11:00',
  close_time    TIME         NOT NULL DEFAULT '23:00',
  created_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ  NOT NULL DEFAULT now(),
  CONSTRAINT restaurants_email_key UNIQUE (email),
  CONSTRAINT restaurants_slug_key  UNIQUE (slug),
  CONSTRAINT restaurants_hours_valid CHECK (close_time > open_time)
);

CREATE TRIGGER restaurants_set_updated_at
  BEFORE UPDATE ON restaurants FOR EACH ROW EXECUTE FUNCTION set_updated_at();
