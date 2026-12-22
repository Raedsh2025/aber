-- Opt-in only. Called inside the same transaction as the full upgrade.
LOCK TABLE companies, branches, users, vehicles, trips, shipments, collections
  IN ACCESS EXCLUSIVE MODE;

DO $repair$
DECLARE
  original uuid;
  duplicate uuid;
  demo_name constant text := 'شركة عابر التجريبية';
BEGIN
  IF (SELECT count(*) FROM companies) = 1 THEN
    RETURN; -- normal migration still verifies approval
  END IF;

  SELECT id INTO original FROM companies
   WHERE name = demo_name AND status = 'approved';
  SELECT id INTO duplicate FROM companies
   WHERE name = convert_from(convert_to(demo_name,'UTF8'),'WIN1256')
     AND status = 'approved' AND nullif(trim(phone),'') IS NULL;

  IF (SELECT count(*) FROM companies) <> 2 OR original IS NULL OR duplicate IS NULL
     OR NOT EXISTS (SELECT FROM shipments WHERE company_id=original)
     OR NOT EXISTS (SELECT FROM users WHERE company_id=original) THEN
    RAISE EXCEPTION 'لا تطابق الشركات حالة تكرار بيانات العرض المعروفة. لم تُغيّر البيانات.';
  END IF;

  -- Protect even cross-company branch links and installations with custom cascading FKs.
  IF EXISTS (SELECT FROM users WHERE company_id=duplicate OR branch_id IN
              (SELECT id FROM branches WHERE company_id=duplicate))
     OR EXISTS (SELECT FROM vehicles WHERE company_id=duplicate)
     OR EXISTS (SELECT FROM trips WHERE company_id=duplicate OR from_branch_id IN
              (SELECT id FROM branches WHERE company_id=duplicate) OR to_branch_id IN
              (SELECT id FROM branches WHERE company_id=duplicate))
     OR EXISTS (SELECT FROM shipments WHERE company_id=duplicate OR origin_branch_id IN
              (SELECT id FROM branches WHERE company_id=duplicate) OR dest_branch_id IN
              (SELECT id FROM branches WHERE company_id=duplicate))
     OR EXISTS (SELECT FROM collections WHERE branch_id IN
              (SELECT id FROM branches WHERE company_id=duplicate))
     OR EXISTS (SELECT FROM pg_constraint WHERE contype='f'
              AND confrelid IN ('companies'::regclass,'branches'::regclass)
              AND confdeltype IN ('c','n','d')
              AND conrelid NOT IN ('branches'::regclass,'users'::regclass,'vehicles'::regclass,'trips'::regclass)) THEN
    RAISE EXCEPTION 'توجد ارتباطات تحتاج إلى مراجعة في الشركة ذات الاسم المشوّه. أوقف الإصلاح.';
  END IF;

  IF EXISTS (
    SELECT FROM branches b
    LEFT JOIN (VALUES ('ALP','حلب'),('DAM','دمشق'),('HMS','حمص')) AS v(code,city)
      ON v.code=b.governorate_code
    WHERE b.company_id=duplicate AND (
      v.code IS NULL OR nullif(trim(b.phone),'') IS NOT NULL
      OR b.name NOT IN ('فرع '||city,convert_from(convert_to('فرع '||city,'UTF8'),'WIN1256'))
      OR b.address NOT IN (city,convert_from(convert_to(city,'UTF8'),'WIN1256'))
      OR NOT EXISTS (SELECT FROM branches live WHERE live.company_id=original AND live.governorate_code=v.code)
    )
  ) THEN
    RAISE EXCEPTION 'توجد فروع غير مطابقة لبيانات العرض. لم تُنقل أي سجلات.';
  END IF;

  CREATE TABLE IF NOT EXISTS demo_company_archive (
    company_id uuid PRIMARY KEY, company_row jsonb NOT NULL, branch_rows jsonb NOT NULL,
    archived_at timestamptz NOT NULL DEFAULT now()
  );
  ALTER TABLE demo_company_archive ENABLE ROW LEVEL SECURITY;
  INSERT INTO demo_company_archive(company_id,company_row,branch_rows)
    SELECT c.id,to_jsonb(c),coalesce((SELECT jsonb_agg(to_jsonb(b)) FROM branches b
             WHERE b.company_id=c.id),'[]'::jsonb) FROM companies c WHERE c.id=duplicate;
  IF NOT FOUND THEN RAISE EXCEPTION 'تعذرت الأرشفة'; END IF;
  DELETE FROM branches WHERE company_id=duplicate;
  DELETE FROM companies WHERE id=duplicate;
END $repair$;
