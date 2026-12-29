-- +goose Up

-- IDs that are ordered by are in the "C" collation, so they order the same
-- whatever the database's locale.

-- Each distinct state, once, by the SHA-256 of its JSON without the commit it
-- was indexed at or when.
CREATE TABLE states (
  hash TEXT PRIMARY KEY,
  body BYTEA NOT NULL
);

-- Each commit applied for a project, pointing at its state. A project's ID is
-- its own only within its product.
CREATE TABLE commits (
  product      TEXT COLLATE "C" NOT NULL,
  project      TEXT COLLATE "C" NOT NULL,
  sha          TEXT NOT NULL,
  parents      JSONB NOT NULL, -- an array of SHAs
  committed_at TIMESTAMPTZ NOT NULL,
  applied_at   TIMESTAMPTZ NOT NULL,
  state_hash   TEXT NOT NULL REFERENCES states (hash),
  indexed_at   TEXT NOT NULL,  -- a commit's SHA
  PRIMARY KEY (product, project, sha)
);

CREATE INDEX commits_by_time ON commits (product, project, committed_at);
-- Deleting a state looks for commits that point at it.
CREATE INDEX commits_by_state ON commits (state_hash);

-- What pieces of feedback about the same thing are put together in, named for
-- what they share.
CREATE TABLE feedback_groups (
  id      TEXT PRIMARY KEY,
  product TEXT NOT NULL,
  name    TEXT NOT NULL
);

-- Each piece of feedback about a project, from a user of its app or the team.
CREATE TABLE feedback (
  id        TEXT COLLATE "C" PRIMARY KEY,
  product   TEXT NOT NULL,
  project   TEXT NOT NULL,
  type      TEXT NOT NULL,    -- issue, idea, question or praise, or empty for none
  words     TEXT NOT NULL,
  summary   TEXT NOT NULL,
  page      TEXT NOT NULL,
  address   TEXT NOT NULL,
  user_id   TEXT NOT NULL,    -- whatever the app calls them, or empty
  from_team BOOLEAN NOT NULL, -- whether it's the team's own, not a user's
  metadata  JSONB NOT NULL,   -- an array of {name, value}
  docs      JSONB NOT NULL,   -- an array of references to docs
  group_id  TEXT REFERENCES feedback_groups (id),
  update_id TEXT NOT NULL,    -- the update they were reading, or empty
  closed    BOOLEAN NOT NULL,
  given_at  TIMESTAMPTZ NOT NULL
);

CREATE INDEX feedback_by_time ON feedback (product, given_at);
CREATE INDEX feedback_by_group ON feedback (group_id);

-- The pictures and documents users added to it.
CREATE TABLE feedback_files (
  id           TEXT PRIMARY KEY,
  feedback_id  TEXT COLLATE "C" NOT NULL REFERENCES feedback (id),
  position     INTEGER NOT NULL,
  name         TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size         BIGINT NOT NULL,
  body         BYTEA NOT NULL
);

CREATE INDEX feedback_files_by_feedback ON feedback_files (feedback_id);

-- What updates that go out together are put in, under one name.
CREATE TABLE releases (
  id           TEXT COLLATE "C" PRIMARY KEY,
  product      TEXT NOT NULL,
  project      TEXT NOT NULL,
  name         TEXT NOT NULL,
  intro        TEXT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL,
  published_at TIMESTAMPTZ -- null while it's a draft
);

CREATE INDEX releases_by_product ON releases (product);

-- What the users of a project's app are told has changed.
CREATE TABLE updates (
  id           TEXT COLLATE "C" PRIMARY KEY,
  product      TEXT NOT NULL,
  project      TEXT NOT NULL,
  kind         TEXT NOT NULL,    -- new, improved or fixed
  title        TEXT NOT NULL,
  body         TEXT NOT NULL,
  docs         JSONB NOT NULL,   -- an array of references to docs
  answers      JSONB NOT NULL,   -- an array of IDs of feedback, or groups of it
  asked_for    BOOLEAN NOT NULL, -- whether users are told people asked for it
  commits      JSONB NOT NULL,   -- an array of commits' SHAs
  release_id   TEXT COLLATE "C" REFERENCES releases (id),
  drafted_by   TEXT NOT NULL,    -- whoever signed in, or empty on an open server
  published_by TEXT NOT NULL,
  created_at   TIMESTAMPTZ NOT NULL,
  published_at TIMESTAMPTZ       -- null while it's a draft
);

CREATE INDEX updates_by_project ON updates (product, project);
CREATE INDEX updates_by_release ON updates (release_id);

-- The images and videos on it.
CREATE TABLE update_files (
  id           TEXT COLLATE "C" PRIMARY KEY,
  update_id    TEXT COLLATE "C" NOT NULL REFERENCES updates (id),
  name         TEXT NOT NULL,
  description  TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size         BIGINT NOT NULL,
  body         BYTEA NOT NULL
);

CREATE INDEX update_files_by_update ON update_files (update_id);

-- +goose Down
DROP TABLE update_files;
DROP TABLE updates;
DROP TABLE releases;
DROP TABLE feedback_files;
DROP TABLE feedback;
DROP TABLE feedback_groups;
DROP TABLE commits;
DROP TABLE states;
