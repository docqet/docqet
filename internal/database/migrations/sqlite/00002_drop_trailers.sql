-- +goose Up

-- Docqet no longer keeps commits' Docqet-Became trailers: nothing that tracks
-- change over time is built yet.
ALTER TABLE commits DROP COLUMN trailers;

-- +goose Down
ALTER TABLE commits ADD COLUMN trailers TEXT NOT NULL DEFAULT '[]';
