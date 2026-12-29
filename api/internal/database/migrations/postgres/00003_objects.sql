-- +goose Up

-- The files people upload. Their bytes are in an object store, under a key
-- that's never shown. Files kept in the database until now are dropped.
CREATE TABLE objects (
  id                    TEXT COLLATE "C" PRIMARY KEY,
  product               TEXT NOT NULL,
  project               TEXT NOT NULL,
  provider              TEXT NOT NULL, -- the object store holding its bytes
  external_reference_id TEXT NOT NULL, -- the key they're under there
  name                  TEXT NOT NULL,
  content_type          TEXT NOT NULL,
  size                  BIGINT NOT NULL,
  created_at            TIMESTAMPTZ NOT NULL,
  UNIQUE (provider, external_reference_id)
);

DROP TABLE feedback_files;
DROP TABLE update_files;

-- The pictures and documents users added to feedback.
CREATE TABLE feedback_files (
  feedback_id TEXT COLLATE "C" NOT NULL REFERENCES feedback (id),
  object_id   TEXT COLLATE "C" NOT NULL UNIQUE REFERENCES objects (id),
  position    INTEGER NOT NULL,
  PRIMARY KEY (feedback_id, position)
);

-- The images and videos on an update.
CREATE TABLE update_files (
  update_id   TEXT COLLATE "C" NOT NULL REFERENCES updates (id),
  object_id   TEXT COLLATE "C" NOT NULL UNIQUE REFERENCES objects (id),
  description TEXT NOT NULL,
  PRIMARY KEY (update_id, object_id)
);

-- +goose Down
DROP TABLE feedback_files;
DROP TABLE update_files;
DROP TABLE objects;

CREATE TABLE feedback_files (
  id           TEXT COLLATE "C" PRIMARY KEY,
  feedback_id  TEXT COLLATE "C" NOT NULL REFERENCES feedback (id),
  position     INTEGER NOT NULL,
  name         TEXT NOT NULL,
  content_type TEXT NOT NULL,
  size         BIGINT NOT NULL,
  body         BYTEA NOT NULL
);
CREATE INDEX feedback_files_by_feedback ON feedback_files (feedback_id);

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
