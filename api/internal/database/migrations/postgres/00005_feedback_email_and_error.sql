-- +goose Up

ALTER TABLE feedback
  -- The address of the user who gave it, or empty, and whether they said the
  -- team can write to it, rather than their app only sending it.
  ADD COLUMN email          TEXT NOT NULL DEFAULT '',
  ADD COLUMN can_be_emailed BOOLEAN NOT NULL DEFAULT false,
  -- What broke, and what the app last said before it: an object, or null.
  ADD COLUMN error          JSONB;

-- +goose Down
ALTER TABLE feedback
  DROP COLUMN error,
  DROP COLUMN can_be_emailed,
  DROP COLUMN email;
