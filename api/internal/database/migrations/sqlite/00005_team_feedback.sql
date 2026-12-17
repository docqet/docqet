-- +goose Up

-- Whether a piece is the team's own, rather than something a user said. Only
-- users are counted. Everything kept so far came from an app, so from a user.
ALTER TABLE feedback ADD COLUMN from_team INTEGER NOT NULL DEFAULT 0;

-- +goose Down
ALTER TABLE feedback DROP COLUMN from_team;
