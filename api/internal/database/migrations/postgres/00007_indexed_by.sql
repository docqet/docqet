-- +goose Up

-- The docqet that indexed each commit, so apply can tell when a newer one may
-- find more in files that haven't changed. Empty for commits from before this.
ALTER TABLE commits ADD COLUMN indexed_by TEXT NOT NULL DEFAULT '';

-- +goose Down
ALTER TABLE commits DROP COLUMN indexed_by;
