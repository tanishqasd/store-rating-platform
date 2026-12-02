# Test execution and evidence

Verified locally on 2 December 2026 using Windows, Node 22.13.1, npm 10.9.2, PostgreSQL 17.6 with UTF-8, and Chromium 145 through Playwright 1.58.2. Test runners use zero Playwright retries; failures encountered during development were investigated and rerun.

| Check                                          | Command                                              | Final observed result                                                           |
| ---------------------------------------------- | ---------------------------------------------------- | ------------------------------------------------------------------------------- |
| Validation and frontend behavior               | `npm test`                                           | 52 passed across 3 files                                                        |
| Real PostgreSQL API and security configuration | `npm run test:api`                                   | 89 passed across 2 files                                                        |
| Real Chromium workflows                        | `npm run test:e2e`                                   | 9 passed across 1 file                                                          |
| Backend and frontend builds                    | `npm run build`                                      | Both succeeded                                                                  |
| Static analysis                                | `npm run lint`                                       | Passed                                                                          |
| Formatting                                     | `npm run format:check`                               | Passed in the recorded check                                                    |
| Dependency audit                               | `npm audit`                                          | Zero reported vulnerabilities at the recorded run                               |
| Clean source copy                              | `npm ci`, build and unit tests                       | Installation, both builds and tests succeeded; final source recheck also passed |
| Database/Prisma agreement                      | `prisma migrate diff` from live datasource to schema | Empty migration                                                                 |
| Seed repeatability                             | Run explicit seed twice, inspect database counts     | 31 users, 12 stores, 75 ratings, 2 unrated stores                               |
| Test database safety                           | Run test script with development URL as test URL     | Refused before migration/deletion                                               |

Machine-readable final reports are in [evidence](evidence/): `unit-results.json`, `api-results.json` and `browser-results.json`. Absolute local paths in distributed reports are replaced with `<repository>`; test outcomes and timings are unchanged. Screenshots in [screenshots](screenshots/) are actual browser captures. Playwright also writes an ignored local HTML report and retains traces on failures. Intentional 401/403/422 and failed network requests are expected in negative tests.

## Database safety

Set these in `backend/.env` before integration/browser tests:

```dotenv
DATABASE_URL=postgresql://storerate:YOUR_PASSWORD@127.0.0.1:5432/storerate?schema=public
TEST_DATABASE_URL=postgresql://storerate:YOUR_PASSWORD@127.0.0.1:5432/storerate_test?schema=public
E2E_DATABASE_URL=postgresql://storerate:YOUR_PASSWORD@127.0.0.1:5432/storerate_e2e_test?schema=public
```

Use UTF-8 databases; the README includes explicit SQL. Passwords must be URL-encoded. Test scripts accept only loopback hosts and the exact database names above. They refuse a test URL with the development database's name. API tests also guard their destructive setup independently, so bypassing the runner does not remove the safety check. The browser suite uses a third database and verifies its name before any deletion. These suites intentionally empty **their dedicated test databases**. Never place important data there.

The API runner applies migrations before testing. The browser suite migrates and seeds its database, starts an API on 3002, and starts Vite programmatically on 5181. It closes both afterwards. Stop the regular development frontend before browser tests; ports must be available. On Windows, stop running APIs before `db:generate`, a build or reinstall because Prisma's engine DLL may be locked.

## Coverage

- Shared/HTTP boundaries: names 19/20/60/61; addresses 400/401; passwords 7/8/16/17, uppercase and special rules; invalid/blank fields; normalized/duplicate email; integer rating types/ranges. Unicode name/address lengths match PostgreSQL character counts; HTTP tests persist valid Unicode names.
- Authentication: registration; all-role login; incorrect, missing, forged and expired credentials; body role injection; copied-cookie replay after logout; current-password check; old-password rejection and revocation of two active sessions.
- Administrator: all account roles, store creation, nested owner provisioning, valid/invalid owner assignments, conflicts, database counts, details, combined filters, ordering and pagination. Store ordering assertions compare full-page values and keep unrated records last.
- Member: store search, null averages, rating creation/modification, independent users, aggregate updates, unique rows, malformed/missing IDs, persistence and eight simultaneous upserts.
- Owner: own-store scope, individual raters, averages/counts, filtering/ordering, empty/unassigned stores, and blocked member/admin operations. Sensitive customer fields are excluded.
- Database/security: CHECK, unique and FK rejection; role triggers; associated-role protection; SQL injection and store-filter wildcard escaping; malformed JSON/query input; safe response fields; exact Origin checks; development cookies and production Secure configuration; production login limiter returns JSON 429 after the configured attempts.
- React: inline errors; normalized submission; synchronous duplicate prevention; error recovery; password visibility; escaped text; null averages; regression coverage for the login query observer.
- Chromium: administrator creates users, owners and stores; member registers, finds, rates and edits; backend restart and browser refresh preserve data/session; owner sees the updated score; administrator sees exact counts/details; all three roles change passwords and log out; direct forbidden routes; table controls; pagination; nested owner forms; duplicate errors; cancel links; stored XSS text; network failure/recovery; loading and empty states; keyboard/Escape; desktop 1440px, tablet 820px and mobile 390px with no page overflow. Every browser test records uncaught JavaScript errors and requires an empty error list.

## Limits

Passing tests establish these cases, not universal correctness. No hosted HTTPS deployment, Safari/Firefox run, screen-reader audit, high-volume load benchmark, or independent human code review is claimed. Production cookie flags and environment rejection are tested in isolated processes; a real HTTPS cookie round trip is not. The limiter uses an in-process store. See FINAL_AUDIT.md for defect resolution and remaining scope.

The final submission preparation reviewed these saved reports and the frozen source. It did not rebuild the application, rerun functional suites or refresh the dependency-service audit. The recorded results and timestamps were retained.

## Fresh GitHub-publication check

The subsequent publication task explicitly required new checks. From a clean source archive extraction and a separate UTF-8 PostgreSQL cluster, `npm ci`, both builds, migrations, seed, lint, all 52 validation/React tests, all 89 API/configuration tests and all nine Chromium workflows passed again. A fresh dependency audit reported zero findings. The three seeded demo accounts were verified in the compiled UI, and nine representative screenshots were captured with no uncaught JavaScript errors. This is a repeat of the same 150 cases, not 150 additional unique tests. See [github-verification.json](evidence/github-verification.json). The existing development database was not reset or modified.
