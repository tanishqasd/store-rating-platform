# Technical interview handoff

## Start and source map

Run `npm ci`, configure `backend/.env`, generate Prisma, migrate, seed explicitly, and run `npm run dev`. Vite proxies `/api` to Express; only the backend accesses PostgreSQL.

| Concern                                           | Source                                               |
| ------------------------------------------------- | ---------------------------------------------------- |
| Startup, environment and HTTP setup               | `backend/src/server.ts`, `config.ts`, `app.ts`       |
| Login, registration, password change and logout   | `backend/src/routes/auth.ts`                         |
| Authentication, role checks and Origin protection | `backend/src/middleware/auth.ts`                     |
| Admin accounts/stores, details and counts         | `backend/src/routes/admin.ts`                        |
| Ratings and aggregate store listings              | `backend/src/routes/stores.ts`, `services/stores.ts` |
| Owner scope and customer ratings                  | `backend/src/routes/owner.ts`                        |
| Schema, SQL constraints and seed                  | `backend/prisma/`                                    |
| Validation shared across client/server            | `shared/validation.ts`                               |
| Client requests, session state and route guards   | `frontend/src/api.ts`, `auth.tsx`, `main.tsx`        |
| Forms, tables, dialogs and role pages             | `frontend/src/components/`, `pages/`                 |

## Authentication and authorization

Login normalizes email, checks bcrypt, creates a Session and signs a two-hour JWT containing user ID, session ID and session version. The browser sends an HttpOnly cookie; tokens stay out of localStorage. Middleware verifies HS256, expiry, issuer/audience, the database session and the current user's version. It loads the actual role, then `allow()` enforces permissions. Frontend guards support navigation; they do not grant API access. Public registration rejects a role field and always creates USER.

Logout deletes the current session. Password change checks the current hash, updates it with an optimistic comparison, increments the version and deletes every session in one transaction. The user logs in again. Exact Origin checks and JSON-only mutations protect cookie-authenticated writes. Secure cookies and HTTPS origins are required by production configuration; hosted TLS was not tested.

## Database and rating flow

User, Store, Rating and Session are normalized entities. A unique optional ownerId allows one store per owner. A rating links a user/store pair uniquely; SQL also enforces foreign keys, rating range, name/address bounds and associated roles. Owner provisioning and store creation share a transaction.

Saving a rating sends `PUT /api/stores/:id/rating`. The backend validates an integer 1–5 and obtains userId from authentication. Parameterized `INSERT ... ON CONFLICT (userId,storeId) DO UPDATE` handles creation, edits and concurrent first submissions without duplicates. Store averages use PostgreSQL AVG on actual rating records, with `null` for no ratings. TanStack Query invalidation refreshes the visible directory. Owner queries derive their store scope from the authenticated owner and omit customer contact details.

## Filtering, sorting, validation and errors

Strict Zod schemas whitelist query fields/directions and combine case-insensitive filters with AND. Store filters escape LIKE wildcards; admin user/owner filters use Prisma `contains`, where SQL wildcard behavior applies. Aggregate sorting runs in SQL before LIMIT/OFFSET, with ID breaking ties and unrated stores last. Count/list queries use repeatable-read transactions.

Names use the explicit 20–60 character rule for users and stores; addresses are required and at most 400 characters. Passwords require only the specified length, uppercase and special character. Validation runs on both sides; SQL constraints provide another boundary. Centralized errors return safe status/message/field responses without hashes, stack traces or database details. React renders untrusted text safely, and forms prevent duplicate pending submissions.

## Testing and trade-offs

The recorded suite has 52 validation/React tests, 89 real PostgreSQL/API/configuration tests and nine Chromium workflows. Tests cover permissions, boundaries, constraints, upserts, aggregates, logout/password revocation, failure recovery, three viewport sizes and backend restart persistence. Test runners guard dedicated local databases before resetting them. See TESTING.md for evidence and limitations; this final preparation reviewed the evidence without rebuilding the app or regenerating it.

Offset pagination, a process-local limiter and one small aggregate-query service suit this assignment. Multi-instance rate limiting, large-dataset search and hosted TLS need separate work. To change a database rule, add a migration; do not edit one already applied. Update the shared whitelist, query, UI control and ordering tests together when adding a sortable field.
