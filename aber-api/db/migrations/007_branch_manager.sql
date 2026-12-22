BEGIN;
ALTER TYPE user_role ADD VALUE IF NOT EXISTS 'branch_manager';
ALTER TABLE users DROP CONSTRAINT IF EXISTS manager_has_branch;
ALTER TABLE users ADD CONSTRAINT manager_has_branch CHECK(role::text <> 'branch_manager' OR branch_id IS NOT NULL);
COMMIT;
