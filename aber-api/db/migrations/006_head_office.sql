-- Keep all existing foreign keys. A multi-company installation requires a separate data decision.
BEGIN;
LOCK TABLE companies, users IN ACCESS EXCLUSIVE MODE;
DO $$
BEGIN
  IF (SELECT count(*) FROM companies) <> 1 THEN
    RAISE EXCEPTION 'يتطلب التحويل شركة واحدة فقط. راجع البيانات قبل الترقية، لن تُدمج الشركات تلقائياً.';
  END IF;
  IF EXISTS (SELECT FROM companies WHERE status <> 'approved') THEN
    RAISE EXCEPTION 'توقف التحويل لأن الشركة غير نشطة. راجع حالة الشركة قبل الترقية.';
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS aber_one_company ON companies ((true));
UPDATE companies SET name='عابر' WHERE name='شركة عابر التجريبية';

UPDATE users SET role='system_admin', company_id=(SELECT id FROM companies), branch_id=NULL,
  updated_at=now()
WHERE role='company_admin' OR (role='system_admin' AND (company_id IS NULL OR branch_id IS NOT NULL));

-- Keep the legacy enum label for compatibility with PostgreSQL backups, but forbid new rows using it.
ALTER TABLE users DROP CONSTRAINT IF EXISTS aber_head_office;
ALTER TABLE users ADD CONSTRAINT aber_head_office CHECK (
  role <> 'company_admin' AND (role <> 'system_admin' OR (company_id IS NOT NULL AND branch_id IS NULL))
);
COMMIT;
