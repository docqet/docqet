-- +goose Up

-- A project's ID is its own only within its product, so commits are keyed by
-- both. A project that declares no product is a product of its own, named for
-- it. Commits a project made before it was in its product, or while it was in
-- another, come with it, as they did when its ID alone named it.
CREATE TABLE commits_by_product (
  product      TEXT NOT NULL,
  project      TEXT NOT NULL,
  sha          TEXT NOT NULL,
  parents      TEXT NOT NULL, -- a JSON array of SHAs
  committed_at TEXT NOT NULL, -- RFC 3339, in UTC
  applied_at   TEXT NOT NULL,
  state_hash   TEXT NOT NULL REFERENCES states (hash),
  indexed_at   TEXT NOT NULL,
  PRIMARY KEY (product, project, sha)
) STRICT;

INSERT INTO commits_by_product (product, project, sha, parents, committed_at, applied_at, state_hash, indexed_at)
SELECT
  COALESCE(NULLIF((
    SELECT latest.product FROM commits AS latest
    WHERE latest.project = c.project
    ORDER BY latest.committed_at DESC, latest.applied_at DESC LIMIT 1
  ), ''), c.project),
  c.project, c.sha, c.parents, c.committed_at, c.applied_at, c.state_hash, c.indexed_at
FROM commits AS c;

DROP TABLE commits;
ALTER TABLE commits_by_product RENAME TO commits;
CREATE INDEX commits_by_time ON commits (product, project, committed_at);

-- +goose Down

-- Where two products have a project with the same ID and commit, one is kept.
CREATE TABLE commits_by_project (
  project      TEXT NOT NULL,
  sha          TEXT NOT NULL,
  product      TEXT NOT NULL,
  parents      TEXT NOT NULL,
  committed_at TEXT NOT NULL,
  applied_at   TEXT NOT NULL,
  state_hash   TEXT NOT NULL REFERENCES states (hash),
  indexed_at   TEXT NOT NULL,
  PRIMARY KEY (project, sha)
) STRICT;

INSERT OR IGNORE INTO commits_by_project (project, sha, product, parents, committed_at, applied_at, state_hash, indexed_at)
SELECT project, sha, product, parents, committed_at, applied_at, state_hash, indexed_at FROM commits;

DROP TABLE commits;
ALTER TABLE commits_by_project RENAME TO commits;
CREATE INDEX commits_by_time ON commits (project, committed_at);
