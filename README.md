# عابر | Aber

منصة عربية لإدارة الشحن بين فروع شركة عابر في المحافظات السورية. يقدّم العميل طلبه إلكترونيًا أو يسلّم الطرد مباشرةً إلى الفرع. يصدر الفرع البوليصة، وينقل السائق الطرد، ثم يؤكّد فرع الوجهة استلامه قبل التسليم للمستلم برمز تحقق.

[مخطط العلاقات ERD](docs/ERD.md) · [حالات الاستخدام Use Cases](docs/USE_CASES.md) · [التشغيل لأول مرة](docs/NEW_LAPTOP.md) · [سيناريو العرض](docs/DEMO.md) · [التحقق](docs/VERIFY.md) · [النشر](deploy/DEPLOYMENT_AR.md)

## من أين أبدأ؟

| المستخدم | نقطة البداية | ما يمكنك فعله |
| --- | --- | --- |
| الزائر والمستلم | [التتبّع](http://localhost:5173/) أو [حاسبة الشحن](http://localhost:5173/estimate) | أدخل رقم البوليصة لمعرفة آخر حركة، أو قدّر الأجرة حسب المسار والوزن ونوع البضاعة. |
| العميل | [التسجيل](http://localhost:5173/register) أو [دخول العملاء](http://localhost:5173/login) | افتح [طلبات الشحن](http://localhost:5173/requests) لإنشاء طلب أو متابعة طلباتك. يشرح «كيف أشحن؟» خطوات تسليم الطرد والتتبّع والدعم. |
| الإدارة وموظفو الفروع والسائقون | [دخول فريق عابر](http://localhost:5173/login?portal=team) | افتح لوحة المهام المخصّصة لدورك. تظهر للسائق رحلاته المكلّف بها، ويفصل السجل الرحلات المغلقة عن العمل الجاري. |

تعمل الروابط بعد تشغيل الخادم والواجهة محليًا. يجمع الشريط العلوي للعميل الطلبات والتتبّع والتسعير والإشعارات والحساب. تعتمد صلاحيات العمليات على دور الحساب ونطاق الفرع في الخادم.

## رحلة شحنة من حلب إلى دمشق

1. **الطلب** يحدّد العميل فرعي الإرسال والاستلام وبيانات الطرفين والطرد. يمكنه إلغاء الطلب ما دام بانتظار الاعتماد.
2. **البوليصة** يزن فرع حلب الطرد ويؤكد الأجرة ويصدر البوليصة. يستخدم المستلم رقمها للتتبّع، ويحتفظ برمز التسليم للتحقق عند الاستلام.
3. **النقل** يُسنَد الطرد إلى رحلة مناسبة. يقبل السائق التكليف ويؤكّد الجاهزية. تُمسح البوليصات عند التحميل ويُطابَق البيان قبل الانطلاق.
4. **العهدة** بعد وصول الرحلة ومسح الطرد، يؤكد فرع دمشق استلام العهدة. عندها فقط تصبح الشحنة جاهزة للاستلام.
5. **التسليم** يتحقق الفرع من الرمز ويسجّل مبلغ التحصيل إن وجد. يستطيع العميل تقييم الخدمة بعد التسليم. تراجع الإدارة التحصيلات وتسوّيها.

يمكن للإدارة إغلاق الرحلة بعد مطابقة الطرود ومعالجة البلاغات وتأكيد العهدة، حتى لو لم يحضر جميع المستلمين بعد. تظل حالة كل شحنة مستقلة عن حالة الرحلة.

## توثيق النظام

| المرجع | المحتوى |
| --- | --- |
| [Crow’s Foot ERD](docs/ERD.md) · [تعديل في Draw.io](docs/diagrams/Aber-Crow-Foot.drawio) · [معاينة PDF](docs/diagrams/Aber-Crow-Foot.pdf) | 15 جدولًا و131 حقلًا مع أنواع البيانات والمفاتيح وتعدّد العلاقات الـ37 على لوحة واحدة. |
| [Chen ERD](docs/ERD.md) · [تعديل في Draw.io](docs/diagrams/Aber-Chen.drawio) · [معاينة PDF](docs/diagrams/Aber-Chen.pdf) | لوحة واحدة تضم 15 كيانًا و37 علاقة بأسماء عربية مع الخصائص والمفاتيح بالإنجليزية. |
| [دليل الحقول SVG](docs/diagrams/erd.svg) | 131 حقلًا مع أنواع البيانات والمفاتيح والحقول الاختيارية، وفق الترحيلات 001–011. |
| [Use Cases](docs/USE_CASES.md) · [مخطط مستقل لكل طرف PDF](docs/diagrams/Aber-Use-Cases.pdf) | خمسة أدوار مسجّلة إضافة إلى الزائر، و15 حالة استخدام مع شروط التنفيذ والبدائل. |
| [خطة المشروع](docs/ROADMAP.md) · [قواعد التطوير](docs/clinerules.md) | سياق مشروع التخرّج ومراجع التطوير. |

## Development guide

Aber is a single-company shipping platform with an Arabic RTL interface. The setup below uses local PostgreSQL. For a hosted environment, follow the [deployment guide](deploy/DEPLOYMENT_AR.md).

## Stack

- **Web:** React 18, TypeScript, Vite, Tailwind CSS v4, Zustand, React Hook Form + Zod, Arabic RTL, Cairo font bundled locally (`@fontsource/cairo`).
- **API:** Node.js 22.12+, Express 5, TypeScript, raw SQL with `pg`, Zod, JWT, bcrypt.
- **Database:** PostgreSQL 15+, accessed by the API through the `pg` driver.
- **Tests:** Vitest (both packages), Testing Library (web), Supertest (API).

## Architecture

```
Browser (React SPA, RTL)
   |  HTTPS, JSON, Bearer JWT
   v
Express API ──> routes ──> service ──> repository ──> pg Pool ──> PostgreSQL
                 (Zod validation,        (SQL only)                 |
                  roles, rate limits)                               |
                                                        Local PostgreSQL

Web layers (dependencies point inward):
presentation (pages, components) -> application (use cases) -> domain (entities, interfaces)
infrastructure (Axios repositories) implements the domain interfaces; app/container wires them.
```

The browser communicates with the API. Database credentials stay on the API side and must never be exposed in frontend environment variables.

## Folder structure

```
aber-api/
  src/modules/<name>/      routes, service, repository, tests (auth, shipments, trips, estimate, stats, ...)
  src/middlewares/         authenticate, authorize, error handler
  scripts/                 seed-admin, seed-demo, verify-env
  db/migrations/           001_init.sql through 011_expenses.sql
  db/demo/                 003_demo_data.sql (legacy SQL demo alternative; see notes below)
aber-web/
  src/domain/              entities and repository interfaces
  src/application/         use cases
  src/infrastructure/      Axios repositories
  src/presentation/        features (pages), components, layouts, stores
  vercel.json, public/_redirects   SPA fallback for Vercel / Netlify
deploy/                    Arabic deployment guide and defence checklist
docs/                      blueprint, rules, VERIFY.md, DEMO.md
```

## Roles and permissions

| Role | Capabilities |
| --- | --- |
| Head office | Users, statistics, branches, staff, vehicles, trips, tariffs, complaints, shipments, expenses, settlements and reports |
| Branch manager | Branch operations, confirmation of automatically proposed trips for unassigned outbound shipments, origin loading scans, destination custody and delivery, reports, expense vouchers and own-branch staff management |
| Branch staff | Create shipments, print labels, confirm proposed trips for their outbound parcels, record loading after driver readiness, accept custody at destination, process delivery with OTP and view daily reports |
| Line driver | Accept or decline assignments, confirm readiness, scan parcels, report incidents and review trip history |
| Customer | Submit or cancel pending requests, view linked shipments, file a complaint and rate after delivery |
| Public visitor | Track a shipment and estimate a price without logging in |

Customers may register to submit and track their own shipping requests. Branch staff, branch managers and head office issue the waybill after weighing the parcel. The assigned driver accepts the trip and confirms readiness before origin staff can confirm physical loading from the waybill. Customer requests and public tracking refresh every 15 seconds while visible and distinguish arrival from pickup readiness.

## Requirements

- Node.js 22.12+ and npm recommended. Vite requires Node.js `^20.19.0 || >=22.12.0`.
- PostgreSQL 15 or newer. Local development has been verified with PostgreSQL 19.
- Git (recommended).

## Run locally on Windows (PowerShell)

Use a local PostgreSQL database for these commands. On a new laptop, skip the update section and start with step 1.

### Update an existing local database from VS Code

Back up your database, stop the API and keep PostgreSQL running. Open the repository root in the VS Code terminal. Verify that `aber-api/.env` points to your local project database. An existing terminal variable named `DATABASE_URL` takes precedence.

```powershell
git switch main
git pull --ff-only origin main
cd aber-api
npm ci
npm run db:update
```

Check each command succeeded before continuing. The updater runs 003 through 011 together in one transaction, verifies the schema and rolls back on failure. It can be repeated. It never runs the demo seed or recreates the base schema. Review any overlapping legacy trips and reassign conflicting drivers. Existing trips need explicit driver acceptance and readiness.

### 1. Configure a new laptop

Install Node.js 22 LTS (22.12+) and PostgreSQL. Start the local PostgreSQL service. In a fresh VS Code PowerShell terminal at the repository root, run:

```powershell
cd aber-api
npm ci
if (!(Test-Path .env)) { Copy-Item .env.example .env }
node -e "console.log(require('node:crypto').randomBytes(48).toString('hex'))"
```

Save the generated value as JWT_SECRET in .env. Replace YOUR_LOCAL_PASSWORD with the URL-encoded local PostgreSQL password. Check DATABASE_URL points to aber_local and DATABASE_SSL is false. Shell variables override .env.

### 2. Create and initialize the database

```powershell
npm run db:setup
```

Requires CREATEDB. This refuses existing names and creates the database before applying all numbered SQL files in one transaction. If the schema transaction fails, fix the error and run `npm run db:init` on the empty database. Use `npm run db:update` for an existing installation. New migrations after 002 must use the same outer BEGIN/COMMIT format as 003. Add only replayable upgrades to the existing-database list in scripts/local-db.ts.

### 3. Seed demo users and operational data

In the same API terminal, set a demo password and run the seed:

```powershell
$env:DEMO_PASSWORD = "choose-a-strong-demo-password"
npm run seed:demo
```

The demo password must be at least 8 characters. The seed creates or reuses the demo company, branches and route prices, then creates demo accounts, vehicles, trips and shipments. Existing account passwords are kept unless `DEMO_RESET_PASSWORDS=true` is explicitly set.

The current local demo seed produced 8 accounts, 4 trips and 15 shipments. It prints the account emails and the demo delivery OTP after a successful run.

### 4. Start the API

Keep the local database environment variables set in the API terminal:

```powershell
npm run dev
```

API health endpoints:

- `http://localhost:4000/health`
- `http://localhost:4000/health/db`

The database health endpoint should return `{ "data": { "status": "ok" } }` when the API can reach the configured database.

### 5. Configure and start the web app

Open a second terminal:

```powershell
cd aber-web
if (!(Test-Path .env)) { Copy-Item .env.example .env }
npm ci
npm run dev
```

The web environment file should contain:

```env
VITE_API_URL=http://localhost:4000/api
```

Open `http://localhost:5173`. Keep both the API and web development servers running while using the app.

### Local demo accounts

All demo accounts use the password supplied through `DEMO_PASSWORD` when they were created. The password is not stored in Git.

| Account | Role |
| --- | --- |
| `admin@aber.local` | Head office |
| `manager@aber.local` | Head office (second demo account) |
| `branch@aber.local` | Aleppo branch manager |
| `staff@aber.local` | Branch staff, Aleppo |
| `staff2@aber.local` | Branch staff, Damascus |
| `staff3@aber.local` | Branch staff, Homs |
| `driver@aber.local` | Line driver |
| `driver2@aber.local` | Second line driver |

The seeded demo shipments use OTP `123456`. Newly issued waybills have their own codes. All eight demo accounts use the team portal. Register a customer separately at `/register`.

A 5-minute demo script (Arabic) is in `docs/DEMO.md`.

## Environment variables

API (`aber-api/.env`, see `.env.example`):

| Variable | Meaning |
| --- | --- |
| `NODE_ENV` | Runtime environment: development, test or production |
| `DATABASE_URL` | PostgreSQL connection string |
| `DATABASE_SSL` | `false` for local PostgreSQL |
| `JWT_SECRET` | Random text, at least 32 characters. Keep it the same between runs |
| `JWT_EXPIRES_IN` | Token lifetime, default `8h` |
| `CORS_ORIGIN` | Allowed web origin(s), comma separated |
| `PORT` | API port, default `4000` |

Optional script variables:

| Variable | Used by |
| --- | --- |
| `DEMO_PASSWORD` | Required by `npm run seed:demo`; at least 8 characters |
| `DEMO_RESET_PASSWORDS` | Set to `true` to reset passwords for existing demo accounts |
| `ADMIN_PASSWORD` | Used by `npm run seed:admin` |
| `API_URL`, `VERIFY_LOGIN_EMAIL`, `VERIFY_LOGIN_PASSWORD`, `VERIFY_TRACKING_NUMBER` | Optional checks in `npm run verify:env` |

Web (`aber-web/.env`): `VITE_API_URL`, the API base URL including `/api`. It is public, not a secret.

Never commit `.env` files, database URLs containing passwords, JWT secrets or real account passwords. The repository's root `.gitignore` excludes `.env` and `.env.*`, while allowing `.env.example`.

## Tests and checks

Start each block in a separate terminal at the repository root.

API:

```powershell
cd aber-api
npm run lint
npm test
npm run build
```

Web:

```powershell
cd aber-web
npm run lint
npm test
npm run build
```

For the optional end-to-end API journey, set `ABER_QA_URL` to a new local database named `aber_qa_*` and run `npm run test:journey` in `aber-api`. The [script](aber-api/scripts/journey.mjs) creates the database and seeds it. Keep it separate from development and production data.

For TypeScript-only checks, use `npx tsc --noEmit` where supported by the package configuration; the web project uses project build mode (`npx tsc -b`).

For environment and database checks, see `docs/VERIFY.md`. Do not treat a successful local health check as proof that production deployment, camera access, printing or all user workflows have been verified.

## Deploy

Full Arabic guide: `deploy/DEPLOYMENT_AR.md`.

- **API on Render or Railway.** Root directory `aber-api`. Build: `npm ci && npm run build`. Start: `npm start`. Set `DATABASE_URL`, `DATABASE_SSL=true`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CORS_ORIGIN` (your web URL). Check `GET /health` and `GET /health/db`.
- **Web on Vercel or Netlify.** Root directory `aber-web`. Build: `npm run build`, output `dist`. Set `VITE_API_URL=https://<your-api>/api`. The SPA fallback is already configured (`vercel.json`, `public/_redirects`), so opening an inner URL directly works.
- After deploying, run the checks in `docs/VERIFY.md`.

## Scope and known limitations

- No server-side PDF. Reports and labels are printed from the browser (`Print / Save as PDF`, A4 print styles).
- Only shipments created from an account’s requests appear in its history. No automatic ownership by phone number. See [the demo and verification guide](docs/ROADMAP.md).
- No GPS or live vehicle location.
- No online payment. Cash on delivery is recorded when a shipment is delivered; there is no card or online checkout.
- Camera QR scanning needs HTTPS (or localhost). A manual tracking-number input is next to the camera.
- Local database connectivity, login and demo seeding have been manually verified. Phone camera and printing still require their own checks (`docs/VERIFY.md`).
