-- Apply after 003_shipment_handover.sql. Existing trips have no assumed driver consent.
BEGIN;
ALTER TABLE trips
 ADD COLUMN IF NOT EXISTS driver_accepted_at timestamptz,
 ADD COLUMN IF NOT EXISTS driver_ready_at timestamptz,
 ADD COLUMN IF NOT EXISTS departed_at timestamptz,
 ADD COLUMN IF NOT EXISTS arrived_at timestamptz,
 ADD COLUMN IF NOT EXISTS dispatch_alert text,
 ADD COLUMN IF NOT EXISTS decline_reason text;

CREATE TABLE IF NOT EXISTS trip_dispatch_events (
 id bigserial PRIMARY KEY,
 trip_id uuid NOT NULL REFERENCES trips(id),
 actor_id uuid NOT NULL REFERENCES users(id),
 action text NOT NULL,
 note text,
 recorded_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE trip_dispatch_events ENABLE ROW LEVEL SECURITY;
CREATE INDEX IF NOT EXISTS dispatch_driver ON trips(driver_id,departure_at) WHERE status <> 'closed';
CREATE INDEX IF NOT EXISTS dispatch_vehicle ON trips(vehicle_id,departure_at) WHERE status <> 'closed';

-- The vehicle and driver are free once every parcel has left their custody.
CREATE OR REPLACE VIEW v_dispatch_commitments AS
 SELECT t.id,t.driver_id,t.vehicle_id,t.departure_at,
 GREATEST(t.departure_at + interval '1 minute',COALESCE(t.estimated_arrival_at,
   t.departure_at + COALESCE(r.est_hours,1) * interval '1 hour')) AS planned_end,
 t.status <> 'scheduled' AS active
 FROM trips t JOIN branches a ON a.id=t.from_branch_id JOIN branches b ON b.id=t.to_branch_id
 LEFT JOIN route_prices r ON r.from_governorate=a.governorate_code AND r.to_governorate=b.governorate_code
 WHERE t.status <> 'closed' AND (t.status <> 'arrived' OR t.dispatch_alert IS NOT NULL OR EXISTS(
 SELECT 1 FROM shipments s WHERE s.trip_id=t.id AND s.status NOT IN ('returned','delivered')
 AND (s.accepted_at IS NULL OR s.status='issue')));

CREATE OR REPLACE FUNCTION prevent_active_driver_disable() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF OLD.role='line_driver' AND OLD.is_active AND NOT NEW.is_active AND EXISTS(
 SELECT 1 FROM v_dispatch_commitments WHERE driver_id=OLD.id AND active
 ) THEN
 RAISE EXCEPTION 'active driver' USING ERRCODE='P4001';
 END IF;
 RETURN NEW;
END $$;
DROP TRIGGER IF EXISTS guard_driver_disable ON users;
CREATE TRIGGER guard_driver_disable BEFORE UPDATE OF is_active ON users
 FOR EACH ROW EXECUTE FUNCTION prevent_active_driver_disable();

-- Preserve previous restrictions when optional roles exist on this server.
DO $permissions$
DECLARE target_role text;
BEGIN
  FOR target_role IN SELECT rolname FROM pg_roles WHERE rolname IN ('anon', 'authenticated') LOOP
    EXECUTE format('REVOKE ALL ON trip_dispatch_events FROM %I', target_role);
    EXECUTE format('REVOKE ALL ON SEQUENCE trip_dispatch_events_id_seq FROM %I', target_role);
    EXECUTE format('REVOKE ALL ON v_dispatch_commitments FROM %I', target_role);
  END LOOP;
END
$permissions$;
COMMIT;
