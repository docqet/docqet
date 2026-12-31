-- +goose Up

-- The address of the user who gave feedback, or empty, and whether they said
-- the team can write to it, rather than their app only sending it.
ALTER TABLE feedback ADD COLUMN email TEXT NOT NULL DEFAULT '';
ALTER TABLE feedback ADD COLUMN can_be_emailed INTEGER NOT NULL DEFAULT 0;
-- What broke, and what the app last said before it: a JSON object, or null.
ALTER TABLE feedback ADD COLUMN error TEXT;

-- +goose Down
ALTER TABLE feedback DROP COLUMN error;
ALTER TABLE feedback DROP COLUMN can_be_emailed;
ALTER TABLE feedback DROP COLUMN email;
