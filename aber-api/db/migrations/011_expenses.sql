BEGIN;
CREATE TABLE IF NOT EXISTS branch_expenses(
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 branch_id uuid NOT NULL REFERENCES branches(id),
 recorded_by uuid NOT NULL REFERENCES users(id),
 voucher text NOT NULL,
 amount numeric(12,2) NOT NULL CHECK(amount>0),
 description text NOT NULL,
 spent_on date NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(branch_id,voucher)
);
CREATE INDEX IF NOT EXISTS expenses_day ON branch_expenses(branch_id,spent_on);
ALTER TABLE branch_expenses ENABLE ROW LEVEL SECURITY;
COMMIT;
