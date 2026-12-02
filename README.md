# StoreRate

A role-based store rating platform built with React, Express and PostgreSQL. Members rate stores, owners see their store feedback, and administrators manage stores and accounts. Counts and averages come from actual PostgreSQL records.

## Features

- **Administrator:** database counts; create all account roles; create stores with existing or newly provisioned owners; filter, sort and paginate accounts/stores; inspect user details and owner-store averages.
- **Member:** register, search stores by name/address, submit or edit one rating per store, and see personal/overall ratings update after saving.
- **Owner:** see only their associated store, its average/count, and customer names, scores and dates.
- **Shared:** one login, server-enforced permissions, current-password verification, password changes and logout. Two-hour HttpOnly JWT cookies identify revocable sessions. Logout revokes one session; password change revokes all sessions. JSON and an exact Origin are required for mutations.

## Technology Stack

React, TypeScript, Vite, Tailwind CSS, React Router, TanStack Query and Lucide; Express, Prisma, PostgreSQL, JWT, bcrypt and Zod. Dependencies install once at the root.

## Screenshots

Actual captures from the local compiled application. Only intentionally seeded demo data is shown.

![Normal-user store directory](docs/screenshots/member-directory.png)

<details>
<summary>Login, registration and administration</summary>

![Login](docs/screenshots/login.png)
![Registration](docs/screenshots/registration.png)
![Administrator dashboard](docs/screenshots/admin-dashboard.png)
![User management](docs/screenshots/admin-users.png)
![Store management](docs/screenshots/admin-stores.png)

</details>

<details>
<summary>Rating submission, store owner and mobile</summary>

![Rating submission](docs/screenshots/rating-submission.png)
![Store-owner dashboard](docs/screenshots/owner-dashboard.png)
![Mobile store directory](docs/screenshots/member-mobile.png)

</details>

## Database Design

```mermaid
erDiagram
    User ||--o| Store : owns
    User ||--o{ Rating : submits
    Store ||--o{ Rating : receives
    User ||--o{ Session : authenticates
```

User emails and store owner IDs are unique. Ratings have foreign keys, a unique `(userId, storeId)` pair and a database CHECK for 1–5. SQL triggers enforce owner/rater roles. A native PostgreSQL upsert updates the existing rating; averages are calculated on read and remain `null` for unrated stores. See the [schema](backend/prisma/schema.prisma) and [migration](backend/prisma/migrations/202612020001_initial/migration.sql).

## Getting Started

Clone the published repository, then enter its directory:

```sh
git clone https://github.com/tanishqasd/store-rating-platform.git
cd store-rating-platform
```

Requirements: Node.js 22.12+, npm and UTF-8 PostgreSQL 16+ (or the optional local helper below). Verification used Windows, Node 22.13.1, npm 10.9.2 and PostgreSQL 17.6. Start in the extracted `store-rating-platform` directory:

```sh
npm ci
```

In `psql -U postgres`, create the development and isolated test databases with a password of your choice:

```sql
CREATE ROLE storerate LOGIN PASSWORD 'choose-a-local-password';
CREATE DATABASE storerate OWNER storerate ENCODING 'UTF8' TEMPLATE template0 LC_COLLATE 'C' LC_CTYPE 'C';
CREATE DATABASE storerate_test OWNER storerate ENCODING 'UTF8' TEMPLATE template0 LC_COLLATE 'C' LC_CTYPE 'C';
CREATE DATABASE storerate_e2e_test OWNER storerate ENCODING 'UTF8' TEMPLATE template0 LC_COLLATE 'C' LC_CTYPE 'C';
\q
```

Create the backend configuration (PowerShell):

```powershell
Copy-Item backend/.env.example backend/.env
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Set the three database URLs to the databases above, URL-encoding the database password. Replace `JWT_SECRET` with the generated value. Keep `APP_ORIGIN=http://127.0.0.1:5180` and set `ALLOW_DEMO_SEED=true` for explicit local seeding. The remaining settings are documented in the environment template.

```sh
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

Open [StoreRate](http://127.0.0.1:5180). Use **127.0.0.1**, matching the allowed origin. Vite runs on 5180 and proxies `/api` to Express on 3001. Keep PostgreSQL running; Ctrl+C stops the app. To start each application separately, use `npm run dev --prefix backend` and `npm run dev --prefix frontend` in separate terminals.

### Without a PostgreSQL installation

After `npm ci` and environment setup, set all three database URLs to the same local username, password and port **55432**. This alternative creates the databases without the psql steps:

```sh
npm install --prefix work/postgres embedded-postgres@17.6.0-beta.15
node scripts/local-postgres.mjs
```

Keep that terminal open, then run the migration, seed and app commands in another terminal. This verified Windows helper downloads real PostgreSQL 17.6 binaries; its wrapper has a beta-suffixed version. Data remains in ignored `work/postgres-data`. Native PostgreSQL is the standard alternative; other platforms were not verified.

## Demo Accounts

All three use **`StoreRate!2026`** after explicit seeding:

| Role          | Email                   |
| ------------- | ----------------------- |
| Administrator | `admin@storerate.local` |
| Normal user   | `user@storerate.local`  |
| Store owner   | `owner@storerate.local` |

The seed creates 31 users, 12 stores and 75 ratings, including two unrated stores. Repeating it preserves existing passwords and ratings without duplicates. It refuses production execution. These are public local-demo credentials; actual `.env` files are excluded.

## Testing

```sh
npm test
npm run test:api
npx playwright install chromium
npm run test:e2e
npm run build
npm run lint
npm run format:check
```

The recorded run passed **150 tests**: 52 validation/React, 89 API/configuration and 9 browser workflows. [Testing](docs/TESTING.md) explains the evidence and reset safeguards. Tests require the two explicitly named local test databases. Browser tests manage API port 3002 and frontend port **5181**. On Windows, stop the regular API before building, generating Prisma Client or reinstalling, because the native engine DLL can be locked.

After a build, `npm start` serves the compiled API and frontend together. For local use set `APP_ORIGIN=http://127.0.0.1:3001`. Production configuration requires HTTPS and Secure cookies; hosted TLS has not been verified. The project `.npmrc` avoids an observed npm 10 peer-resolution error; the lockfile records the tested dependency tree.

The same 150 test cases passed again in a fresh, isolated GitHub-publication check. All three seeded accounts were verified through the compiled UI. The browser suite verifies saved ratings and sessions after a backend restart. See [fresh verification](docs/evidence/github-verification.json) for the new run summary; earlier detailed reports retain their original dates.

## Assumptions and Limitations

Names for users **and stores** must contain 20–60 characters after trimming; addresses are required and limited to 400. Passwords require 8–16 characters, uppercase and a special character; numbers/lowercase are optional. One owner manages at most one store, assigned during store creation. Stores/owners may initially be unassigned. Filters combine with AND; searches are case-insensitive. Role sorting follows `ADMIN`, `USER`, `STORE_OWNER`; unrated stores sort last.

Store editing/deletion, reassignment and account recovery are outside the assignment. Chromium, not Firefox/Safari, was verified. Production TLS, screen-reader use and high-volume load remain unverified. The limiter is process-local.

[API](docs/API.md) · [Requirements matrix](docs/REQUIREMENTS_CHECKLIST.md) · [QA audit](docs/FINAL_AUDIT.md) · [Manual testing](docs/MANUAL_TESTING.md) · [Interview handoff](docs/INTERVIEW_HANDOFF.md) · [Submission review](docs/SUBMISSION.md)
