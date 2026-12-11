-- 005: refresh tokens (opaque random token; only its SHA-256 hash is stored; rotated on every refresh)
CREATE TABLE refresh_tokens (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  restaurant_id INTEGER     NOT NULL REFERENCES restaurants(id) ON DELETE CASCADE,
  token_hash    CHAR(64)    NOT NULL,
  expires_at    TIMESTAMPTZ NOT NULL,
  revoked_at    TIMESTAMPTZ,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT refresh_tokens_token_hash_key UNIQUE (token_hash)
);

CREATE INDEX refresh_tokens_restaurant_idx ON refresh_tokens (restaurant_id);
