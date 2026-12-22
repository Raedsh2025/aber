BEGIN;
CREATE TABLE IF NOT EXISTS shipping_requests (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 customer_id uuid NOT NULL REFERENCES users(id),
 branch_id uuid NOT NULL REFERENCES branches(id),
 destination_id uuid NOT NULL REFERENCES branches(id),
 payload jsonb NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 status text NOT NULL DEFAULT 'pending' CHECK(status IN ('pending','accepted','rejected','cancelled')),
 reason text, shipment_id uuid UNIQUE REFERENCES shipments(id),
 CHECK ((status='accepted')=(shipment_id IS NOT NULL)),
 CHECK(branch_id<>destination_id)
);
CREATE INDEX IF NOT EXISTS request_branch ON shipping_requests(branch_id,status);
CREATE INDEX IF NOT EXISTS request_owner ON shipping_requests(customer_id);
ALTER TABLE shipping_requests ENABLE ROW LEVEL SECURITY;
COMMIT;
