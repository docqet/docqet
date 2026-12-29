-- +goose Up

-- What updates that go out together are put in, under one name.
CREATE TABLE releases (
  id           TEXT PRIMARY KEY,
  product      TEXT NOT NULL,
  project      TEXT NOT NULL,
  name         TEXT NOT NULL,
  intro        TEXT NOT NULL,
  created_at   TEXT NOT NULL, -- RFC 3339, in UTC, as every time here is
  published_at TEXT           -- null while it's a draft
) STRICT;

-- What the users of a project's app are told has changed.
CREATE TABLE updates (
  id           TEXT PRIMARY KEY,
  product      TEXT NOT NULL,
  project      TEXT NOT NULL,
  kind         TEXT NOT NULL,    -- new, improved or fixed
  title        TEXT NOT NULL,
  body         TEXT NOT NULL,
  docs         TEXT NOT NULL,    -- a JSON array of references to docs
  answers      TEXT NOT NULL,    -- a JSON array of IDs of feedback, or groups of it
  asked_for    INTEGER NOT NULL, -- whether users are told people asked for it
  commits      TEXT NOT NULL,    -- a JSON array of commits' SHAs
  release_id   TEXT REFERENCES releases (id),
  drafted_by   TEXT NOT NULL,    -- whoever signed in, or empty on an open server
  published_by TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  published_at TEXT              -- null while it's a draft
) STRICT;

CREATE INDEX updates_by_project ON updates (product, project);

-- The images and videos on it.
CREATE TABLE update_files (
  id           TEXT PRIMARY KEY,
  update_id    TEXT NOT NULL REFERENCES updates (id),
  name         TEXT NOT NULL,
  description  TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size         INTEGER NOT NULL,
  body         BLOB NOT NULL
) STRICT;

CREATE INDEX update_files_by_update ON update_files (update_id);

-- The update a user was reading when they gave feedback, or empty.
ALTER TABLE feedback ADD COLUMN update_id TEXT NOT NULL DEFAULT '';

-- +goose Down
ALTER TABLE feedback DROP COLUMN update_id;
DROP TABLE update_files;
DROP TABLE updates;
DROP TABLE releases;
