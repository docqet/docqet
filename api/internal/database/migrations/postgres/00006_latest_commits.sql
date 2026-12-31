-- +goose Up

-- Each project's latest commit, kept as commits are applied, so a read finds
-- them without going through every commit there is.
CREATE TABLE latest_commits (
  product TEXT COLLATE "C" NOT NULL,
  project TEXT COLLATE "C" NOT NULL,
  sha     TEXT NOT NULL,
  PRIMARY KEY (product, project),
  FOREIGN KEY (product, project, sha) REFERENCES commits (product, project, sha)
);

INSERT INTO latest_commits (product, project, sha)
SELECT product, project, sha FROM (
  SELECT product, project, sha,
    ROW_NUMBER() OVER (PARTITION BY product, project ORDER BY committed_at DESC, applied_at DESC) AS place
  FROM commits
) AS placed WHERE place = 1;

-- +goose Down
DROP TABLE latest_commits;
