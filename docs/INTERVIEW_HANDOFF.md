# Technical interview handoff

## Start and navigate the code

Run `npm ci`, configure `backend/.env`, generate Prisma, apply migrations, seed explicitly, and run `npm run dev`. The root script starts Express and Vite together. Vite proxies `/api`; the frontend never talks directly to PostgreSQL. `backend/src/server.ts` connects Prisma before listening. `backend/src/app.ts` configures headers, parsing, CORS, routers and the centralized error handler. Production builds also let Express serve the frontend bundle.

## Authentication request flow

`frontend/src/pages/auth.tsx` validates input and sends login through `api.ts`. `backend/src/routes/auth.ts` normalizes email, looks up the account and checks bcrypt. It creates a database Session and signs a two-hour JWT identifying its user, session ID and session version. The browser stores it in an HttpOnly cookie. `/auth/me` populates `auth.tsx`; `home()` chooses the role's initial route. Tokens stay out of JavaScript storage.

`middleware/auth.ts` verifies signature, expiry, issuer and audience, then checks the database session and current user version. `allow()` enforces roles on every protected router. The frontend Guard improves navigation; the backend remains the security boundary. Public signup uses a strict schema without a role field and explicitly creates USER.

Logout deletes the current session, invalidating copied cookies as well. Password change checks the old hash, updates it using an optimistic hash comparison, increments the version and deletes every session in a transaction. The user then logs in again. Concurrent password changes cannot silently overwrite each other using the same old password.

## Relationships and constraints

`backend/prisma/schema.prisma` maps User, Store, Rating and Session. A store has an optional unique ownerId: an owner can manage at most one store. Ratings link users and stores, with a unique pair. SQL in `prisma/migrations` adds the rating CHECK, trimmed-name/address and normalized-email checks, and cross-table role triggers. This guards direct database writes too. Role changes are not exposed as an API, and associated roles are protected in SQL.

Store creation accepts an existing owner or nested owner details. `routes/admin.ts` checks role/assignment and uses one transaction, so provisioning cannot leave a newly created owner behind if store creation fails. A uniqueness constraint resolves races between two requests choosing the same owner.

## Rating flow and averages

`frontend/src/pages/stores.tsx` opens a native modal dialog with a radio group. Saving sends `PUT /stores/:id/rating`. `routes/stores.ts` validates the UUID and integer 1–5 input; the user ID comes from authentication. A parameterized `INSERT ... ON CONFLICT(userId,storeId) DO UPDATE` modifies one row even for concurrent first submissions. Nobody can send another userId in the strict body.

`services/stores.ts` joins a grouped rating aggregate to stores and the current member's one rating. AVG is calculated in PostgreSQL, never stored. Null means no ratings; the UI renders **Not yet rated**. TanStack Query invalidation refetches the visible list after saving. Owners get only their own store's aggregate and customer names, ratings and timestamps.

## Filters, sorting and pagination

Shared Zod query schemas whitelist fields and directions. Filters combine with AND and case-insensitive substring matching. Prisma handles ordinary user/rating lists; store aggregates use `Prisma.sql` with bound values. The only raw SQL fragments are selected from fixed sort/direction maps. LIKE wildcards in search text are escaped. Sorting occurs in SQL before LIMIT/OFFSET, so average-rating ordering works across pages. ID breaks ties, and unreviewed stores sort last. Counts and pages use repeatable-read transactions for a consistent snapshot.

## Errors, request state and accessibility

`backend/src/errors.ts` turns validation, duplicate and missing-record failures into consistent responses. Unexpected errors produce a safe 500; logs contain the error type, never request bodies or passwords. `api.ts` converts network/server errors to usable UI messages. Query errors have retry controls; forms disable submission while pending and guard double submission immediately with a ref.

`components/ui.tsx` contains labelled inputs, inline `aria-describedby` messages, password controls, null-safe averages, sortable headings and pagination. Native `<dialog>` supplies focus containment and Escape behavior. Ratings use actual radio inputs. React escapes user-supplied text; there is no raw HTML rendering. Responsive tables scroll within their container.

## Testing and trade-offs

Validation tests cover exact boundaries; React Testing Library exercises errors, normalization, duplicate prevention and password visibility. Supertest drives real Express and a separate PostgreSQL database, including authorization, transactions, aggregates, session revocation and concurrent upserts. Playwright drives real forms in Chromium, restarts the backend and checks three viewport sizes. See TESTING.md for observed results and FINAL_AUDIT.md for limits.

This is a single-process assignment: a process-local limiter, offset pagination, one shared validation file and a small service for aggregate queries are sufficient. For a much larger dataset, consider indexed search and cursor pagination; for multiple API instances, use a shared rate-limit store. These are trade-offs, not implemented claims. Password reset, store deletion/reassignment and email verification are outside the assignment. HTTPS configuration is provided but hosted TLS is not an observed test result.

To change a validation rule, update `shared/validation.ts`, its boundary tests and any corresponding SQL constraint in a **new migration**. To add a sortable field, update the shared whitelist, backend map/query, UI column and ordering tests together. Do not edit an already-applied migration.
