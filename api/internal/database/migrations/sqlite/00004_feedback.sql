-- +goose Up

-- What pieces of feedback about the same thing are put together in, named for
-- what they share.
CREATE TABLE feedback_groups (
  id      TEXT PRIMARY KEY,
  product TEXT NOT NULL,
  name    TEXT NOT NULL
) STRICT;

-- Each piece of feedback a user of a project's app gave.
CREATE TABLE feedback (
  id       TEXT PRIMARY KEY,
  product  TEXT NOT NULL,
  project  TEXT NOT NULL,
  type     TEXT NOT NULL, -- issue, idea, question or praise, or empty for none
  words    TEXT NOT NULL,
  summary  TEXT NOT NULL,
  page     TEXT NOT NULL,
  address  TEXT NOT NULL,
  user_id  TEXT NOT NULL, -- whatever the app calls them, or empty
  metadata TEXT NOT NULL, -- a JSON array of {name, value}
  docs     TEXT NOT NULL, -- a JSON array of references to docs
  group_id TEXT REFERENCES feedback_groups (id),
  closed   INTEGER NOT NULL,
  given_at TEXT NOT NULL  -- RFC 3339, in UTC
) STRICT;

CREATE INDEX feedback_by_time ON feedback (product, given_at);

-- The pictures and documents users added to it.
CREATE TABLE feedback_files (
  id           TEXT PRIMARY KEY,
  feedback_id  TEXT NOT NULL REFERENCES feedback (id),
  position     INTEGER NOT NULL,
  name         TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size         INTEGER NOT NULL,
  body         BLOB NOT NULL
) STRICT;

CREATE INDEX feedback_files_by_feedback ON feedback_files (feedback_id);

-- +goose Down
DROP TABLE feedback_files;
DROP TABLE feedback;
DROP TABLE feedback_groups;
