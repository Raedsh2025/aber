-- Existing shipments have no verified destination receipt. Never infer one from a scan.
BEGIN;
ALTER TABLE shipments
  ADD COLUMN IF NOT EXISTS accepted_by uuid REFERENCES users(id),
  ADD COLUMN IF NOT EXISTS accepted_at timestamptz,
  ADD COLUMN IF NOT EXISTS otp_reissued_at timestamptz;
COMMIT;
