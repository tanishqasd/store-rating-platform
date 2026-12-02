# StoreRate

A store-rating application for a full-stack internship assignment. Members discover and rate stores, owners see their customers' ratings, and administrators manage stores and accounts. Every displayed count and average comes from PostgreSQL.

## Stack and structure

React 19, TypeScript, Vite, Tailwind CSS 4, React Router, TanStack Query, Lucide; Express 5, Prisma 6, PostgreSQL, bcrypt, JWT and Zod. Vitest, Supertest, React Testing Library and Playwright cover behavior. Dependencies are installed once at the repository root to avoid Windows workspace-link permissions. The project .npmrc disables automatic peer expansion to avoid an npm 10 dependency resolver crash; required React/testing peers are explicitly listed and the pinned combination is tested.

```text
backend/
  prisma/             schema, SQL migration, deterministic demo seed
  src/
    middleware/       cookie authentication, roles, Origin protection
    routes/           authentication, administrator, member and owner APIs
    services/         database-backed store search and aggregates
    app.ts            Express configuration and error handling
    server.ts         startup and shutdown
  tests/              PostgreSQL integration tests
frontend/src/
  components/         layout, accessible forms, tables and dialogs
  pages/              role-specific pages
  api.ts              API errors and credentialed requests
  auth.tsx            session state and role destinations
shared/               authoritative validation, reused by both applications
e2e/                  real browser workflows, including backend restart
scripts/              test-database safety checks
docs/                 API, testing, audit, manual guide, interview handoff
```

## Local setup

Prerequisites: Node.js **22.12 or later**, npm, PostgreSQL 16 or later, and Git. The verified environment used Node 22.13.1, npm 10.9.2, PostgreSQL 17.6 and Windows. No cloud account is needed.

From the repository root:

```sh
npm ci
```

Create the databases using native PostgreSQL. Open `psql -U postgres`, then run the following with a password of your choice:

```sql
CREATE ROLE storerate LOGIN PASSWORD 'choose-a-local-password';
CREATE DATABASE storerate OWNER storerate ENCODING 'UTF8' TEMPLATE template0 LC_COLLATE 'C' LC_CTYPE 'C';
CREATE DATABASE storerate_test OWNER storerate ENCODING 'UTF8' TEMPLATE template0 LC_COLLATE 'C' LC_CTYPE 'C';
CREATE DATABASE storerate_e2e_test OWNER storerate ENCODING 'UTF8' TEMPLATE template0 LC_COLLATE 'C' LC_CTYPE 'C';
\q
```

Copy `backend/.env.example` to `backend/.env`. In PowerShell:

```powershell
Copy-Item backend/.env.example backend/.env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Set `DATABASE_URL` and test URLs to the databases above. URL-encode special characters in the database password. Paste the generated value as `JWT_SECRET`. Keep `APP_ORIGIN=http://127.0.0.1:5180`, without a trailing slash. Use **127.0.0.1** consistently in your browser; `localhost` is a different allowed origin. Set `ALLOW_DEMO_SEED=true` only for local demonstration data.

```sh
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

Open [StoreRate locally](http://127.0.0.1:5180). The frontend runs on port 5180 and proxies `/api` to Express on 3001. PostgreSQL must remain running. `Ctrl+C` stops the development application.

Separate startup commands, if preferred:

```sh
npm run dev --prefix backend
npm run dev --prefix frontend
```

There is no automatic production seed or Docker dependency. The SQL migration applies with `migrate deploy` and needs no shadow database.

### Optional portable PostgreSQL

If PostgreSQL is not installed, the included helper runs real PostgreSQL 17.6 binaries locally. Configure the three URLs in `backend/.env` with the same loopback host, port, username and password, using port **55432** to avoid an installed server. Then run:

```sh
npm install --prefix work/postgres embedded-postgres@17.6.0-beta.15
node scripts/local-postgres.mjs
```

Keep that terminal open and run migration/seed/application commands in a second terminal. The helper creates the three databases without deleting existing ones. Its wrapper package has a beta version suffix; the engine is PostgreSQL 17.6. Data stays in ignored `work/postgres-data`. The native PostgreSQL setup above remains the standard alternative. This helper requires an internet download on first installation and supported native binaries for your platform.

## Demonstration accounts

Explicit local seeding creates the following accounts. The password for all three is **`StoreRate!2026`**.

| Role          | Email                   |
| ------------- | ----------------------- |
| Administrator | `admin@storerate.local` |
| Normal user   | `user@storerate.local`  |
| Store owner   | `owner@storerate.local` |

The seed creates 31 users, 12 stores and 75 ratings, including two unrated stores. Repeating it adds no duplicates and preserves existing passwords and ratings. It refuses to run in production or without the explicit seed flag. These credentials are public demonstration data, not production secrets.

## Features

| Role          | Capabilities                                                                                                                                                                                               |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Administrator | Live counts; create all account roles; create stores with an existing owner or provision an owner atomically; search/filter/sort/paginate stores and users; inspect user details and owner-store averages. |
| Normal user   | Public signup; search stores by name and address; sort and paginate; create or update one rating per store; see personal and aggregate ratings immediately.                                                |
| Store owner   | See associated store, average and count; search, sort and paginate customer names, ratings and dates without customer emails or addresses.                                                                 |
| Shared        | Single login; backend role enforcement; password change with current-password verification; logout; loading, empty, error and forbidden states; mobile navigation.                                         |

## Schema

```mermaid
erDiagram
    User ||--o| Store : owns
    User ||--o{ Rating : submits
    Store ||--o{ Rating : receives
    User ||--o{ Session : authenticates
    User {
      uuid id PK
      string email UK
      enum role
      string passwordHash
      int sessionVersion
    }
    Store {
      uuid id PK
      uuid ownerId FK,UK
    }
    Rating {
      uuid id PK
      uuid userId FK
      uuid storeId FK
      int rating
    }
    Session {
      uuid id PK
      uuid userId FK
      datetime expiresAt
    }
```

The SQL migration enforces normalized unique user email, name/address constraints, foreign keys, unique owner/store association, unique `(userId, storeId)` and a rating CHECK constraint. Triggers enforce owner/rater roles and protect associated roles. Ratings are aggregated on read; unrated averages remain `null`. A native PostgreSQL `ON CONFLICT` update safely handles concurrent rating submissions.

## Security and session behavior

Passwords use bcrypt cost 12. Two-hour JWTs are signed with HS256 and constrained by issuer and audience. The HttpOnly, SameSite=Lax cookie contains no role or password; authorization loads the current account from PostgreSQL. Each token identifies a revocable database session. Logout deletes that session, so replaying a copied cookie fails. Password change increments a session version and deletes **all** the user's sessions; the user must log in again. Tokens are never placed in localStorage.

Mutations require JSON and an exact allowed `Origin`, including login and signup. CORS permits only `APP_ORIGIN`; Helmet sets security headers. Production requires an HTTPS origin and uses Secure cookies. The app binds to loopback; use a trusted HTTPS reverse proxy for a real deployment. Do not enable arbitrary proxy trust. Login/signup share a 30-attempt/15-minute IP limit (a larger limit is used only by isolated tests). Public registration rejects role fields. API responses omit password hashes and database errors.

## Commands and tests

```sh
npm run build
npm run lint
npm test
npm run test:api
npx playwright install chromium
npm run test:e2e
npm run format:check
```

Set `TEST_DATABASE_URL` and `E2E_DATABASE_URL` as described in [testing](docs/TESTING.md). Integration/browser suites reset their dedicated test databases, never the development database. Browser tests manage their own API on 3002 and frontend on 5180; stop `npm run dev` before running them. On Windows, also stop the API before rebuilding or regenerating Prisma Client because its native engine DLL is locked while loaded. Test demo passwords change within the browser suite; the development accounts are unaffected.

`npm run build` generates Prisma Client, compiles the API and creates the frontend bundle. After building, `npm start` starts the compiled backend; its static fallback also serves `frontend/dist`. To use this combined server locally, set `APP_ORIGIN=http://127.0.0.1:3001` and open that URL. `NODE_ENV=production` requires HTTPS and a reverse proxy. Hosted TLS deployment has not been verified here.

## Screenshots

Actual Chromium captures from the browser suite:

![Administrator overview](docs/screenshots/admin-dashboard.png)
![Member store directory](docs/screenshots/member-directory.png)
![Store-owner dashboard](docs/screenshots/owner-dashboard.png)

## Assumptions and scope

- The assignment's 20–60 character name rule applies to users **and stores**, after trimming. Addresses are required and at most 400 characters. Passwords require only the specified length, uppercase and special character; numbers/lowercase are optional. Special characters exclude whitespace.
- One owner manages at most one store. A store may have no owner, and an owner account may await store creation. Assignment occurs during store creation; editing/deleting stores, reassignment and account recovery are outside this assignment.
- User emails are unique; store contact emails need not be. Public signup creates members and then asks them to log in.
- Filters combine with AND. Searches are case-insensitive literal substrings. Sorting happens before pagination, with ID as a deterministic tie-breaker. Role ordering follows `ADMIN`, `USER`, `STORE_OWNER`; unrated stores sort last in both directions.
- Rating dates display in the viewer's locale/timezone. Backend timestamps are stored as PostgreSQL timestamps through Prisma.
- TanStack Query handles request state and invalidation; there is no additional global state library or redundant service layer.
- The rate limiter is process-local, appropriate to this single-process assignment. Browser coverage is Chromium; other browsers, assistive-technology audits and production TLS require separate verification.

See [API](docs/API.md), [test evidence](docs/TESTING.md), [requirements matrix](docs/REQUIREMENTS_CHECKLIST.md), [final audit](docs/FINAL_AUDIT.md), [click-by-click guide](docs/MANUAL_TESTING.md), [interview handoff](docs/INTERVIEW_HANDOFF.md) and [submission report](docs/SUBMISSION.md).
