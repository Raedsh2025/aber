BEGIN;
ALTER TABLE shipping_requests
 ADD COLUMN IF NOT EXISTS complaint text,
 ADD COLUMN IF NOT EXISTS reply text,
 ADD COLUMN IF NOT EXISTS replied_by uuid REFERENCES users(id),
 ADD COLUMN IF NOT EXISTS service_at timestamptz,
 ADD COLUMN IF NOT EXISTS rating smallint CHECK(rating BETWEEN 1 AND 5);
CREATE TABLE IF NOT EXISTS event_reads(
 user_id uuid REFERENCES users(id) ON DELETE CASCADE,
 event_key text NOT NULL,
 PRIMARY KEY(user_id,event_key)
);
ALTER TABLE event_reads ENABLE ROW LEVEL SECURITY;
COMMIT;
