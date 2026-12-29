-- +goose Up

-- The tokens the server has issued: each a sign-in from the command line, or
-- a tool acting for someone. Neither a token nor the provider's refresh token
-- behind it can be read from here: hash is the token's, and refresh is
-- encrypted with a key only the token gives.
CREATE TABLE tokens (
  id             TEXT PRIMARY KEY,
  hash           TEXT NOT NULL UNIQUE,
  name           TEXT NOT NULL,
  access         TEXT NOT NULL,
  owner_issuer   TEXT NOT NULL,
  owner_subject  TEXT NOT NULL,
  owner_email    TEXT NOT NULL,
  refresh        BLOB,          -- none when the provider gave none
  created_at     TEXT NOT NULL, -- RFC 3339, in UTC, as every time here is
  expires_at     TEXT NOT NULL,
  used_at        TEXT,
  checked_at     TEXT NOT NULL, -- when the provider last said its owner is still let in
  check_at       TEXT NOT NULL, -- when to ask it again
  checking_until TEXT           -- while a request is asking, how long the others wait for it
) STRICT;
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
  refresh       BLOB,
  created_at    TEXT NOT NULL,
  expires_at    TEXT NOT NULL, -- the code's own
  token_expires_at TEXT NOT NULL
) STRICT;

-- +goose Down
DROP TABLE token_codes;
DROP TABLE tokens;
