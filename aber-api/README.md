# aber-api

Aber (عابر) API: Node.js + Express + TypeScript.

## تشغيل محلي

1. ثبّت PostgreSQL وشغّل الخدمة المحلية.
2. أنشئ قاعدة بيانات فارغة باسم `aber_db`.
3. انسخ `.env.example` إلى `.env` وضع كلمة مرور PostgreSQL المحلية في `DATABASE_URL`.
4. تأكد أن `DATABASE_SSL=false`.
5. طبّق ملفات SQL بالترتيب على قاعدة البيانات المحلية:

```powershell
psql -U postgres -h localhost -p 5432 -d aber_db -v ON_ERROR_STOP=1 -f ".\\db\\migrations\\001_init.sql"
psql -U postgres -h localhost -p 5432 -d aber_db -v ON_ERROR_STOP=1 -f ".\\db\\migrations\\002_seed_demo.sql"
```

> أنشئ الدورين المحليين `anon` و`authenticated` قبل تطبيق migration الأولى إذا لم يكونا موجودين؛ فالملف يضبط صلاحياتهما. طبّق migration الأولى مرة واحدة فقط على قاعدة فارغة.

6. أنشئ حساب مدير النظام باستخدام `npm run seed:admin -- <email>` بعد ضبط `ADMIN_PASSWORD`.
7. ثبّت الحزم وشغّل الخادم:

```powershell
npm ci
npm run dev
```

API: `http://localhost:4000/health`  
فحص اتصال قاعدة البيانات: `http://localhost:4000/health/db`

## أوامر التطوير

```powershell
npm run build
npm run lint
npm test
```

المشروع يستخدم PostgreSQL محلياً عبر `pg`، ولا يعتمد على Supabase أو أي خدمة قاعدة بيانات سحابية.
