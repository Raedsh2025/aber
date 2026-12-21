# Aber (عابر)

A web platform for shipping companies that operate routes between Syrian governorates. Branch staff receive shipments, drivers scan them onto trips, destination branches scan arrivals and complete delivery with a one-time password (OTP). The public can track shipments and estimate shipping prices without signing in.

Graduation project. Product reference: `docs/aber_project_blueprint.md`. Coding rules: `docs/clinerules.md`.

## Project status

The project now supports two database environments:

- **Local development:** PostgreSQL running on the developer's machine.
- **Hosted environment:** Supabase PostgreSQL, retained for hosted use and deployment.

The local environment has been initialized and manually verified:

- PostgreSQL 19 local service and database `aber_local`.
- Database schema created from the SQL migrations.
- 14 governorates, 1 demo company, 3 branches and 6 initial route prices.
- Demo seed created 5 user accounts, 4 trips and 15 shipments.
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
  db/migrations/           001_init.sql, 002_seed_demo.sql, 003_shipment_handover.sql, 004_dispatch.sql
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
| System admin | Approve companies and view platform statistics |
| Company admin | Manage branches, staff, vehicles, trips, shipments and reports |
| Branch staff | Create shipments, print labels, process delivery with OTP and view daily reports |
| Line driver | View assigned trips and scan loading and arrival |
| Public visitor | Track a shipment and estimate a price without logging in |

Shipments are created by branch staff and company admins. The `customer` value remains in the database enum for compatibility.

## Requirements

- Node.js 20 or newer and npm.
- PostgreSQL 15 or newer. Local development has been verified with PostgreSQL 19.
- Git (recommended).

## Run locally on Windows (PowerShell)

The project uses a local PostgreSQL database only.

### 1. Create the local database

Install PostgreSQL and make sure its Windows service is running. Then create an empty database:

```powershell
psql -U postgres -h localhost -p 5432
```

At the `postgres=#` prompt:

```sql
CREATE DATABASE aber_local;
\q
```

Connect to the new database and create the two roles referenced by the migration's permission-revocation statements:

```powershell
psql -U postgres -h localhost -p 5432 -d aber_local
```

At the `aber_local=#` prompt:

```sql
DO $$
BEGIN
    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'anon') THEN
        CREATE ROLE anon NOLOGIN;
    END IF;

    IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'authenticated') THEN
        CREATE ROLE authenticated NOLOGIN;
    END IF;
END
$$;
\q
```

If PowerShell cannot find `psql`, add PostgreSQL's `bin` directory to PATH or call it by its full path. For a standard PostgreSQL 19 Windows installation:

```powershell
& "C:\Program Files\PostgreSQL\19\bin\psql.exe" --version
```

### 2. Apply the database migrations

From the repository root, run the migrations in order against the **empty local database**:

```powershell
cd aber-api
& "C:\Program Files\PostgreSQL\19\bin\psql.exe" -U postgres -h localhost -p 5432 -d aber_local -v ON_ERROR_STOP=1 -f ".\db\migrations\001_init.sql"
& "C:\Program Files\PostgreSQL\19\bin\psql.exe" -U postgres -h localhost -p 5432 -d aber_local -v ON_ERROR_STOP=1 -f ".\db\migrations\002_seed_demo.sql"
& "C:\Program Files\PostgreSQL\19\bin\psql.exe" -U postgres -h localhost -p 5432 -d aber_local -v ON_ERROR_STOP=1 -f ".\db\migrations\003_shipment_handover.sql"
& "C:\Program Files\PostgreSQL\19\bin\psql.exe" -U postgres -h localhost -p 5432 -d aber_local -v ON_ERROR_STOP=1 -f ".\db\migrations\004_dispatch.sql"
```

**Upgrade an existing database before deploying the API.** Apply `003_shipment_handover.sql` if missing, then `aber-api/db/migrations/004_dispatch.sql`. Review overlapping open trips and reassign conflicting drivers before resuming operations. Drivers must accept and confirm readiness for existing trips. Staff must confirm outstanding arrivals individually. Historical deliveries remain unchanged.

The first migration creates the schema, tables, indexes, triggers, views and row-level security settings. The second adds the initial demo company, branches and route prices.

**Important:** `001_init.sql` is not re-runnable. Run it only once against a new, empty database. Do not run it again against an existing database, and never drop or reset a database to resolve a migration error without first confirming which environment it targets.

### 3. Configure the API for the local database

The API reads `DATABASE_URL` and `DATABASE_SSL` from `aber-api/.env`. Configure them for your local PostgreSQL instance.

For a local PowerShell session, set the local connection in the same terminal before running the API or database scripts:

```powershell
cd aber-api
$env:DATABASE_URL = "postgresql://postgres:YOUR_URL_ENCODED_PASSWORD@localhost:5432/aber_local"
$env:DATABASE_SSL = "false"
```

Replace the placeholder with your local PostgreSQL password. URL-encode special characters in the password. Do not commit credentials or paste them into issues or chat.

These PowerShell environment variables apply only to the current terminal session. Set them again in each new terminal that runs an API command. The API's `dotenv/config` loads `.env`; the shell variables above take precedence over values loaded from that file.

### 4. Seed demo users and operational data

In the same API terminal, set a demo password and run the seed:

```powershell
$env:DEMO_PASSWORD = "choose-a-strong-demo-password"
npm ci
npm run seed:demo
```

The demo password must be at least 8 characters. The seed creates or reuses the demo company, branches and route prices, then creates demo accounts, vehicles, trips and shipments. Existing account passwords are kept unless `DEMO_RESET_PASSWORDS=true` is explicitly set.

The current local demo seed produced 5 accounts, 4 trips and 15 shipments. It prints the account emails and the demo delivery OTP after a successful run.

### 5. Start the API

Keep the local database environment variables set in the API terminal:

```powershell
npm run dev
```

API health endpoints:

- `http://localhost:4000/health`
- `http://localhost:4000/health/db`

The database health endpoint should return `{ "data": { "status": "ok" } }` when the API can reach the configured database.

### 6. Configure and start the web app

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
| `admin@aber.local` | System admin |
| `manager@aber.local` | Company admin |
| `staff@aber.local` | Branch staff, Aleppo |
| `staff2@aber.local` | Branch staff, Damascus |
| `staff3@aber.local` | Branch staff, Homs |
| `driver@aber.local` | Line driver |
| `driver2@aber.local` | Second line driver |

Demo delivery OTP: `123456`.

A 5-minute demo script (Arabic) is in `docs/DEMO.md`.

### Switching between local PostgreSQL and Supabase

The API uses the database URL supplied through the environment:

| Environment | `DATABASE_URL` | `DATABASE_SSL` |
| --- | --- | --- |
| Local development | Local PostgreSQL database `aber_local` | `false` |
| Hosted Supabase | Supabase Session pooler connection string | `true` |

Set the correct values in the terminal/environment used to start the API. Do not point local seed scripts at production unless that is explicitly intended. Keep the Supabase credentials private and separate from local credentials.

## Environment variables

API (`aber-api/.env`, see `.env.example`):

| Variable | Meaning |
| --- | --- |
| `NODE_ENV` | Runtime environment: development, test or production |
| `DATABASE_URL` | PostgreSQL connection string |
| `DATABASE_SSL` | `true` for the configured Supabase connection; `false` for local PostgreSQL |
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

## Supabase setup (hosted database)

1. Create or select the Supabase project.
2. Use the **Session pooler** connection string for `DATABASE_URL`; URL-encode special characters in the password.
3. In the Supabase SQL editor, run `aber-api/db/migrations/001_init.sql` and then `002_seed_demo.sql` only if the schema has not already been created. Apply `003_shipment_handover.sql` then `004_dispatch.sql` to both new and existing databases before deploying the API.
4. Configure `DATABASE_SSL=true` for the hosted connection.
5. Create or update demo data with `npm run seed:demo` only when intentionally targeting that environment. Set the required environment variables first.
6. Run `npm run verify:env` (see `docs/VERIFY.md`) to check database connectivity, RLS, privileges and route prices.

The file `aber-api/db/demo/003_demo_data.sql` is an alternative SQL demo-data script written for the Supabase setup (it references the `extensions` schema and `pgcrypto`). Prefer the TypeScript `npm run seed:demo` script for local development.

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
- **Keep-alive.** `deploy/keepalive.yml` is a GitHub Actions workflow that calls `/health/db` every 3 days. Copy it to `.github/workflows/keepalive.yml` and set a repository variable `API_URL`. This lowers the chance that a free Supabase project is paused for inactivity. It is not a guarantee.
- After deploying, run the checks in `docs/VERIFY.md`.

## Scope and known limitations

- No server-side PDF. Reports and labels are printed from the browser (`Print / Save as PDF`, A4 print styles).
- No customer self-service shipment creation. The public customer can only track and estimate a price.
- No GPS or live vehicle location.
- No online payment. Cash on delivery is recorded when a shipment is delivered; there is no card or online checkout.
- Camera QR scanning needs HTTPS (or localhost). A manual tracking-number input is next to the camera.
- Local database connectivity, login and demo seeding have been manually verified. Phone camera and printing still require their own checks (`docs/VERIFY.md`).
