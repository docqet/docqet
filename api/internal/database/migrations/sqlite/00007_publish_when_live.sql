-- +goose Up

-- Whether a draft publishes itself once every commit it names is live.
ALTER TABLE updates ADD COLUMN when_live INTEGER NOT NULL DEFAULT 0;

-- +goose Down
ALTER TABLE updates DROP COLUMN when_live;
