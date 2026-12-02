# GitHub submission readiness

Repository name: **store-rating-platform**. Local review is ready: all three roles, the required PostgreSQL/Express stack, migrations, explicit demo seed, source, lockfile, automated tests, role screenshots, API reference, requirements matrix, manual guide and interview handoff are included.

## Final verification

| Check                   | Observed result                                                                                                                                    |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| Automated tests         | **150 passed**: 52 validation/React, 89 PostgreSQL/API/configuration, 9 Chromium workflows; no skipped or flaky browser tests                      |
| Frontend/backend builds | Both succeeded                                                                                                                                     |
| ESLint and Prettier     | Passed after final source/document formatting                                                                                                      |
| Clean installation      | Separate source copy without node_modules, builds or environment secrets: npm ci succeeded, then both builds and all 52 unit/frontend tests passed |
| Compiled application    | Health and SPA fallback returned 200; login, identity and logout returned 200 for all three demo roles                                             |
| Database persistence    | PostgreSQL restarted with the same UTF-8 data directory; 31 users, 12 stores and 75 ratings remained                                               |
| Seed repeatability      | Two more seed runs preserved the same counts and two unrated stores                                                                                |
| Schema agreement        | Live PostgreSQL to Prisma comparison: empty migration                                                                                              |
| Dependency audit        | Zero reported vulnerabilities for the pinned lockfile at verification                                                                              |
| Publication             | No Git remote, push, hosting deployment or paid infrastructure created                                                                             |

Machine-readable results are in `docs/evidence`, with local absolute paths sanitized. The release ZIP contains source and review artifacts, without node_modules, real .env files, database clusters, test caches, builds or Git metadata. The local repository retains an actual implementation commit; no artificial history was created. Staged source was checked against the local JWT/database secrets and common token/private-key patterns before committing.

## Start on this machine

From `outputs/store-rating-platform`, in one terminal:

```sh
node scripts/local-postgres.mjs
```

In a second terminal:

```sh
npm run dev
```

Open `http://127.0.0.1:5180`. Local dependencies and the ignored environment configuration were prepared during verification. For a downloaded ZIP or clean clone, follow the README first; the archive intentionally contains only environment templates. All demo accounts use `StoreRate!2026`: `admin@storerate.local`, `user@storerate.local`, `owner@storerate.local`.

## Before a GitHub push

Choose your own repository under the company's requested visibility, inspect the source and audit, and confirm any AI-use requirements. No push is authorized or performed by this handoff. An eventual push needs your chosen remote and approval.

Implementation was produced with Codex assistance. The test results record commands actually executed. Understand the code and follow the company's disclosure policy; the interview handoff identifies the main flows and files.

The remaining verification limits are production HTTPS/TLS, other browser engines, assistive-technology use and high-volume load. Store editing/deletion, owner reassignment and account recovery are outside the requested scope. See FINAL_AUDIT.md for details.
