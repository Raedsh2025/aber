BEGIN;
ALTER TABLE users ADD COLUMN IF NOT EXISTS session_version integer NOT NULL DEFAULT 0,
 ADD COLUMN IF NOT EXISTS license_number text, ADD COLUMN IF NOT EXISTS license_until date;
CREATE UNIQUE INDEX IF NOT EXISTS one_license_per_driver ON users (lower(license_number)) WHERE license_number IS NOT NULL;
CREATE OR REPLACE FUNCTION invalidate_old_sessions() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
 IF NEW.password_hash IS DISTINCT FROM OLD.password_hash OR NEW.is_active IS DISTINCT FROM OLD.is_active OR NEW.role IS DISTINCT FROM OLD.role THEN
   NEW.session_version:=OLD.session_version+1;
 END IF;
 RETURN NEW;
END $$;
CREATE OR REPLACE TRIGGER invalidate_sessions BEFORE UPDATE ON users FOR EACH ROW EXECUTE FUNCTION invalidate_old_sessions();
COMMIT;
