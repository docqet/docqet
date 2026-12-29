-- +goose Up

-- Whether a draft publishes itself once every commit it names is live.
ALTER TABLE updates ADD COLUMN when_live BOOLEAN NOT NULL DEFAULT FALSE;

-- +goose Down
ALTER TABLE updates DROP COLUMN when_live;
