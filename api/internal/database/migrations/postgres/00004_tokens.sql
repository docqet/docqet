-- +goose Up

-- The tokens the server has issued: each a sign-in from the command line, or
-- a tool acting for someone. Neither a token nor the provider's refresh token
-- behind it can be read from here: hash is the token's, and refresh is
-- encrypted with a key only the token gives.
CREATE TABLE tokens (
  id             TEXT COLLATE "C" PRIMARY KEY,
  hash           TEXT NOT NULL UNIQUE,
  name           TEXT NOT NULL,
  access         TEXT NOT NULL,
  owner_issuer   TEXT NOT NULL,
  owner_subject  TEXT NOT NULL,
  owner_email    TEXT NOT NULL,
  refresh        BYTEA,                -- none when the provider gave none
  created_at     TIMESTAMPTZ NOT NULL,
  expires_at     TIMESTAMPTZ NOT NULL,
  used_at        TIMESTAMPTZ,
  checked_at     TIMESTAMPTZ NOT NULL, -- when the provider last said its owner is still let in
  check_at       TIMESTAMPTZ NOT NULL, -- when to ask it again
  checking_until TIMESTAMPTZ           -- while a request is asking, how long the others wait for it
);
CREATE INDEX tokens_by_owner ON tokens (owner_issuer, owner_subject, id);

-- Codes a browser carries back to the command line, each swapped once for a
-- token.
CREATE TABLE token_codes (
  hash          TEXT PRIMARY KEY,
  challenge     TEXT NOT NULL,
  name          TEXT NOT NULL,
  access        TEXT NOT NULL,
  owner_issuer  TEXT NOT NULL,
  owner_subject TEXT NOT NULL,
  owner_email   TEXT NOT NULL,
  refresh       BYTEA,
  created_at    TIMESTAMPTZ NOT NULL,
  expires_at    TIMESTAMPTZ NOT NULL, -- the code's own
  token_expires_at TIMESTAMPTZ NOT NULL
);

-- +goose Down
DROP TABLE token_codes;
DROP TABLE tokens;
