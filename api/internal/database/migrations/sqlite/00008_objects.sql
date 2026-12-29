-- +goose Up

-- The files people upload. Their bytes are in an object store, under a key
-- that's never shown. Files kept in the database until now are dropped.
CREATE TABLE objects (
  id                    TEXT PRIMARY KEY,
  product               TEXT NOT NULL,
  project               TEXT NOT NULL,
  provider              TEXT NOT NULL, -- the object store holding its bytes
  external_reference_id TEXT NOT NULL, -- the key they're under there
  name                  TEXT NOT NULL,
  content_type          TEXT NOT NULL,
  size                  INTEGER NOT NULL,
  created_at            TEXT NOT NULL, -- RFC 3339, in UTC
  UNIQUE (provider, external_reference_id)
) STRICT;

DROP TABLE feedback_files;
DROP TABLE update_files;

-- The pictures and documents users added to feedback.
CREATE TABLE feedback_files (
  feedback_id TEXT NOT NULL REFERENCES feedback (id),
  object_id   TEXT NOT NULL UNIQUE REFERENCES objects (id),
  position    INTEGER NOT NULL,
  PRIMARY KEY (feedback_id, position)
) STRICT;

-- The images and videos on an update.
CREATE TABLE update_files (
  update_id   TEXT NOT NULL REFERENCES updates (id),
  object_id   TEXT NOT NULL UNIQUE REFERENCES objects (id),
  description TEXT NOT NULL,
  PRIMARY KEY (update_id, object_id)
) STRICT;

-- +goose Down
DROP TABLE feedback_files;
DROP TABLE update_files;
DROP TABLE objects;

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
