# تأسيس عابر على لابتوب جديد

هذا المسار ينشئ قاعدة PostgreSQL محلية جديدة من ملفات Git. بيانات جهازك القديم وكلمات المرور لا تنتقل معه. إذا كنت تريد السجلات القديمة، خذ نسخة احتياطية واستعدها في قاعدة منفصلة قبل تشغيل أي أمر تأسيس.

للقواعد الموجودة، راجع [تغيّر صلاحيات الإدارة وخطة الترقية](ROADMAP.md#الترقية) قبل تشغيل التحديث. تشمل ملفات التأسيس الجداول حتى 011 ومراحل العمل العشر.

## تجهيز الجهاز

ثبّت Git وNode.js 22 LTS وPostgreSQL محلياً وشغّل خدمته. احتفظ بكلمة مرور مستخدم PostgreSQL الذي اخترته عند التثبيت. افتح PowerShell في VS Code ونفّذ الأوامر بالتتابع. توقّف عند أي خطأ.

```powershell
git clone --branch main https://github.com/Raedsh2025/aber.git
cd aber
```

إذا نزّلت المشروع مسبقاً، افتح مجلده مباشرة وتابع من هنا.

```powershell
cd aber-api
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

في ملف `aber-api/.env` ضع القيمة العشوائية الناتجة مكان قيمة `JWT_SECRET` مرة واحدة. استبدل `YOUR_LOCAL_PASSWORD` بكلمة مرور PostgreSQL مع ترميز الرموز الخاصة في الرابط مثل `%40` للحرف `@`. تحقّق من اسم المستخدم والمنفذ واسم القاعدة `aber_local` ومن `DATABASE_SSL=false`. احفظ الملف محلياً فقط. أي قيمة مسبقة في الطرفية لـ `DATABASE_URL` لها الأولوية على الملف.

## إنشاء القاعدة مرة واحدة

```powershell
npm run db:setup
```

يحتاج الحساب إلى صلاحية إنشاء قواعد البيانات. يطبّق الأمر ملفات التأسيس والتحديثات بالترتيب ويتحقق من بنية الجداول. إذا كانت القاعدة موجودة مسبقاً يتوقف دون حذفها.

- إذا كانت القاعدة فارغة وموجودة، أو فشل بناء الجداول بعد إنشاء القاعدة، عالج السبب ثم استخدم `npm run db:init`.
- لتحديث قاعدة عابر المستخدمة، خذ نسخة احتياطية وأوقف خادم التطبيق ثم استخدم `npm run db:update`.

## تجهيز عرض مشروع التخرج

لإضافة حسابات العرض والرحلات والشحنات، أضف سطراً باسم `DEMO_PASSWORD` متبوعاً بعلامة `=` وكلمة مرور من 8 محارف على الأقل في ملف إعداد الخادم ثم نفّذ `npm run seed:demo`. تظهر عناوين الحسابات في الطرفية. هذه الخطوة اختيارية.

شغّل الخادم من مجلد `aber-api` بالأمر `npm run dev`. افتح http://localhost:4000/health/db وتأكد أن قيمة `status` هي `ok`.

افتح طرفية ثانية من مجلد المشروع الرئيسي وشغّل الواجهة.

```powershell
cd aber-web
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm run dev
```

افتح http://localhost:5173 واترك الطرفيتين تعملان. في المرات التالية يكفي تشغيل PostgreSQL ثم `npm run dev` في كل من مجلدي الخادم والواجهة.

## الاحتفاظ بالبيانات عند نقل المشروع

إذا كان المطلوب قاعدة جديدة ببيانات عرض، يكفي مسار التأسيس أعلاه. لنقل السجلات الحالية، استخدم الخطوات التالية قبل مغادرة الجهاز القديم. ثبّت أدوات سطر أوامر PostgreSQL المطابقة لإصدار الخادم على الجهازين وأضف مجلد `bin` إلى `PATH`. أغلق التطبيق أثناء النقل واترك PostgreSQL يعمل.

من داخل `aber-api` على الجهاز القديم، تحقّق من اسم القاعدة في `.env` ومن عدم وجود متغير طرفية يتجاوزها، ثم نفّذ الأوامر التالية.

```powershell
pg_dump --version
pg_restore --version
npm run db:backup
```

ينشئ الأمر مجلداً مستقلاً في `$HOME\AberBackups` ويتحقق من قراءة فهرس الأرشيف. انسخ ملف `aber.dump` الذي ظهر مساره في الطرفية إلى وسيلة تخزين آمنة. يحتوي على بيانات شخصية وحسابات، فلا ترفعه إلى Git. لا تعتمد على ملف اسمه `incomplete.dump`.

### اختبار الاستعادة على الجهاز الجديد

انقل ملفك الموثوق إلى مجلد التنزيلات باسم `aber.dump`. جهّز إعدادات الخادم والحزم كما في بداية الدليل. استخدم قاعدة مستقلة باسم جديد. عدّل المستخدم والمنفذ إذا لزم الأمر.

```powershell
$archive = Join-Path $HOME 'Downloads\aber.dump'
if (!(Test-Path $archive)) { throw 'Archive not found' }
createdb -h localhost -p 5432 -U postgres -T template0 -E UTF8 aber_restored
if ($LASTEXITCODE -ne 0) { throw 'Choose a new database name before restoring' }
pg_restore -h localhost -p 5432 -U postgres --single-transaction --exit-on-error --no-owner --no-privileges -d aber_restored $archive
if ($LASTEXITCODE -ne 0) { throw 'Restore failed' }
psql -h localhost -p 5432 -U postgres -d aber_restored -c "SELECT (SELECT count(*) FROM users) AS users, (SELECT count(*) FROM shipments) AS shipments, (SELECT count(*) FROM trips) AS trips"
```

قارن الأعداد بالجهاز القديم وراجع آخر بوليصة معروفة. عند نجاح الاستعادة غيّر اسم القاعدة في نهاية `DATABASE_URL` إلى `aber_restored`، ونفّذ `npm run db:update` لتطبيق التحديثات الأحدث. شغّل الخادم والواجهة وتحقق من دخول حساباتك. لا تشغّل التأسيس أو تحميل بيانات العرض على النسخة المستعادة. احتفظ بالأصل حتى تنتهي من التحقق.
