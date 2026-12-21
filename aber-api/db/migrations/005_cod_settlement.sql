-- Keep legacy settlements unattributed rather than assuming a manager.
BEGIN;
ALTER TABLE collections ADD COLUMN IF NOT EXISTS settled_by uuid REFERENCES users(id);
CREATE INDEX IF NOT EXISTS collections_branch_date_idx ON collections (branch_id, collected_at);
COMMIT;
