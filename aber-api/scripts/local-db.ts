import 'dotenv/config';
import { readFileSync } from 'node:fs';
import { Client, DatabaseError } from 'pg';
import { localConfig, upgradeBody } from './localDatabase';

const migration = (name: string) => readFileSync('db/migrations/' + name + '.sql', 'utf8');
async function run() {
  const init = process.argv.includes('--init');
  const config = localConfig(process.env.DATABASE_URL);
  const db = new Client(config);
  await db.connect();
  try {
    console.log('قاعدة PostgreSQL المحلية', config.database);
    await db.query('BEGIN');
    await db.query(
      "SET LOCAL search_path=public,pg_catalog; SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='30s'",
    );
    await db.query("SELECT pg_advisory_xact_lock(hashtext('aber-local-migrations'))");
    if (init) {
      const used = await db.query(
        "SELECT 1 FROM pg_class WHERE relnamespace='public'::regnamespace LIMIT 1",
      );
      if (used.rowCount)
        throw new Error('القاعدة غير فارغة. لتحديث قاعدة عابر الحالية استخدم npm run db:update.');
      await db.query(migration('001_init'));
      await db.query(migration('002_seed_demo'));
    }
    const base =
      await db.query(`SELECT count(*)::int AS n FROM information_schema.columns WHERE table_schema='public' AND (table_name,column_name) IN (
 ('shipments','delivery_otp_hash'),('shipments','tracking_number'),('trips','driver_id'),('trips','vehicle_id'),('users','role'),('branches','governorate_code'),('route_prices','est_hours'))`);
    if (base.rows[0].n !== 7)
      throw new Error(
        'لم أجد جداول عابر الأساسية. راجع اسم القاعدة. استخدم npm run db:init فقط لقاعدة جديدة فارغة.',
      );
    for (const file of ['003_shipment_handover', '004_dispatch']) {
      console.log('تطبيق', file);
      await db.query(upgradeBody(migration(file)));
    }
    const result =
      await db.query(`SELECT count(*)::int AS n FROM information_schema.columns WHERE table_schema='public' AND (table_name,column_name,udt_name) IN (
 ('shipments','accepted_by','uuid'),('shipments','accepted_at','timestamptz'),('shipments','otp_reissued_at','timestamptz'),
 ('trips','driver_accepted_at','timestamptz'),('trips','driver_ready_at','timestamptz'),('trips','departed_at','timestamptz'),('trips','arrived_at','timestamptz'),('trips','dispatch_alert','text'),('trips','decline_reason','text'))`);
    const trigger = await db.query(
      "SELECT 1 FROM pg_trigger WHERE tgrelid='public.users'::regclass AND tgname='guard_driver_disable' AND tgenabled='O'",
    );
    await db.query(
      'SELECT trip_id,actor_id,action,note,recorded_at FROM trip_dispatch_events LIMIT 0',
    );
    await db.query('SELECT id,active,planned_end FROM v_dispatch_commitments LIMIT 0');
    if (result.rows[0].n !== 9 || !trigger.rowCount)
      throw new Error('لم تكتمل فحوصات بنية قاعدة البيانات.');
    await db.query('COMMIT');
    console.log('تم تحديث قاعدة عابر والتحقق من العهدة والرحلات بنجاح.');
  } catch (error) {
    await db.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    await db.end();
  }
}
run().catch((error: Error & { code?: string }) => {
  const messages: Record<string, string> = {
    ECONNREFUSED: 'تحقق من تشغيل PostgreSQL ورقم المنفذ.',
    '28P01': 'تحقق من اسم المستخدم وكلمة المرور المحلية.',
    '3D000': 'قاعدة البيانات غير موجودة. تحقق من الاسم أو أنشئ قاعدة فارغة أولاً.',
    '42501': 'استخدم حساب مالك جداول عابر.',
    '55P03': 'أوقف الخادم وأغلق المعاملات المفتوحة ثم أعد المحاولة.',
  };
  console.error(
    'تعذر التحديث.',
    messages[error.code ?? ''] ??
      (error instanceof DatabaseError
        ? error.message
        : error.message.startsWith('اضبط') || /[ء-ي]/.test(error.message)
          ? error.message
          : 'راجع إعدادات الاتصال المحلي.'),
    error.code ?? '',
  );
  process.exitCode = 1;
});
