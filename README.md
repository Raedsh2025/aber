# Aber (عابر)

A web platform for Aber, one shipping company operating routes between Syrian governorates. Branch staff receive shipments, origin managers or assigned drivers scan them onto trips after driver readiness, drivers scan arrivals and destination branches confirm custody and complete delivery with a one-time password (OTP). The public can track shipments and estimate shipping prices without signing in.

Graduation project. [خطة التنفيذ والصلاحيات](docs/ROADMAP.md). Coding rules: `docs/clinerules.md`.

## Project status

[دليل التأسيس على لابتوب جديد](docs/NEW_LAPTOP.md) · Local PostgreSQL only.

The local environment has been initialized and manually verified:

- PostgreSQL 19 local service and database `aber_local`.
- Database schema created from the SQL migrations.
- 14 governorates, 1 demo company, 3 branches and 6 initial route prices.
- Demo seed created 8 user accounts, 4 trips and 15 shipments.
- API database health check returned `status: ok`.
- Admin login through the local API returned a JWT.

These are manual environment checks; they do not replace the automated test and deployment checks described below.

## Stack

- **Web:** React 18, TypeScript, Vite, Tailwind CSS v4, Zustand, React Hook Form + Zod, Arabic RTL, Cairo font bundled locally (`@fontsource/cairo`).
- **API:** Node.js 20+, Express 5, TypeScript, raw SQL with `pg`, Zod, JWT, bcrypt.
- **Database:** Local PostgreSQL only, accessed by the API through the `pg` driver.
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

## Roles

| Role | Capabilities |
| --- | --- |
| Head office | Users, statistics, branches, staff, vehicles, trips, tariffs, complaints, shipments, expenses, settlements and reports |
| Branch manager | Branch operations, confirmation of automatically proposed trips for unassigned outbound shipments, origin loading scans, reports, expense vouchers and own-branch staff management |
| Branch staff | Create shipments, print labels, confirm proposed trips for their outbound parcels, record loading after driver readiness, accept custody at destination, process delivery with OTP and view daily reports |
| Line driver | View assigned trips and scan loading and arrival |
| Customer | Submit or cancel pending requests, view linked shipments, file a complaint and rate after delivery |
| Public visitor | Track a shipment and estimate a price without logging in |

Customers may register to submit and track their own shipping requests. Branch staff, branch managers and head office issue the waybill after weighing the parcel. The assigned driver accepts the trip and confirms readiness before origin staff can confirm physical loading from the waybill. Customer requests and public tracking refresh every 15 seconds while visible and distinguish arrival from pickup readiness.

## Requirements

- Node.js 20 or newer and npm.
- PostgreSQL 15 or newer. Local development has been verified with PostgreSQL 19.
- Git (recommended).

## Run locally on Windows (PowerShell)

The project uses a local PostgreSQL database only.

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

Install Node.js 22 LTS and PostgreSQL. Start the local PostgreSQL service. In a fresh VS Code PowerShell terminal at the repository root, run:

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
Copy-Item .env.example .env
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

Demo delivery OTP: `123456`.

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

Run commands from the relevant package directory.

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
