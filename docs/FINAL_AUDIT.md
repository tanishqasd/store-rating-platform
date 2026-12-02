# Final QA audit

Verification date: 2 December 2026, Asia/Kolkata. Review combined direct API requests, database constraint checks, actual Chromium interaction and visual inspection. It was performed within this Codex task, not by a separate human reviewer.

## Observed checks

- Real PostgreSQL 17.6, explicitly UTF-8; migration applied to fresh development, API-test and browser-test databases. Prisma's live-database comparison produces an empty migration.
- Seed run repeatedly without extra rows: 31 users, 12 stores, 75 ratings and two unrated stores. Development demonstration passwords remain usable; browser password tests use their isolated database.
- 52 validation/frontend tests, 89 PostgreSQL/API/configuration tests, and nine real browser workflows passed. Final JSON evidence and role screenshots are included.
- Both production builds and ESLint pass. Formatting, clean-copy build recheck, compiled-server smoke and source-package scans are recorded in the submission report.
- The dependency audit reports zero vulnerabilities for the pinned tree at the audit date. Prisma 6's CLI transitive dependencies `effect` and `deepmerge-ts` are explicitly overridden to patched versions; migrations/builds/test suites pass with them. `.npmrc` avoids an observed npm 10 dependency resolver crash, with required peers listed explicitly.
- Browser refresh and a real backend stop/start retain a member's login and saved rating. Native PostgreSQL upserts handle eight simultaneous submissions without duplicates. Aggregate sorting is checked before pagination.
- Actual screenshots were inspected for all three roles and mobile. Small table/filter text and singular store-count wording were improved. No uncaught JavaScript exceptions were observed in the final browser suite.

## Defects found and resolved

| Severity         | Finding                                                                                                                | Resolution and evidence                                                                                                                                                                                          |
| ---------------- | ---------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| High             | Login API succeeded but clearing TanStack Query detached the active session observer and returned the UI to login.     | Keep the session query and replace its data; clear other cached account data. Dedicated React regression test and all-role browser workflows pass.                                                               |
| High             | Initial dependency pins included runtime and test-tool advisories.                                                     | Updated packages and patched CLI transitives; final audit reports zero vulnerabilities. All suites rerun after updates.                                                                                          |
| Medium           | Windows portable PostgreSQL inherited a legacy encoding and rejected valid Unicode text.                               | Explicit UTF-8/C initialization and native setup SQL; API startup rejects non-UTF-8 databases. Existing local cluster preserved in ignored work storage. Fresh UTF-8 migration/seed and Unicode HTTP tests pass. |
| Medium           | JavaScript name-length counting could disagree with PostgreSQL for non-BMP text.                                       | Count Unicode code points for name/address validation and permit adequate input lengths. Boundary and real persistence tests pass.                                                                               |
| Medium           | Shared validation module was treated as CommonJS by the seed runner.                                                   | Declare root ESM format. Seed and compiled builds execute successfully.                                                                                                                                          |
| Low              | Decorative sort symbols polluted accessible button names.                                                              | Explicit sort-button labels. Browser table-control checks pass.                                                                                                                                                  |
| Low              | Small filter/table text and singular directory count wording.                                                          | Increased important text sizes; corrected singular/plural. Responsive browser checks and inspected screenshots.                                                                                                  |
| Test harness     | Windows absolute ESM loader path, premature navigation after login, ambiguous form locators and child-server shutdown. | Use module-specifier loading, wait for completed login, role-specific locators and a programmatically managed Vite server. Full nine-test suite passes without retries.                                          |
| Test expectation | Role sort initially assumed alphabetic enum-token order.                                                               | Test the documented PostgreSQL enum order ADMIN, USER, STORE_OWNER in both directions.                                                                                                                           |
| Environment      | Port 5173 was occupied; npm workspace symlinks were denied.                                                            | Use 5180/5181 and a root dependency install with separate frontend/backend directories. No unrelated server or project was modified.                                                                             |

No known reproducible critical, high or medium defect remains from this scoped review. This is not a claim that undiscovered defects cannot exist.

## Remaining limitations

- Hosted deployment, real TLS termination/Secure-cookie round trip, Firefox/Safari, screen-reader use and high-volume performance were not verified. Chromium coverage includes keyboard navigation and three viewport sizes, not a formal accessibility certification.
- No email verification, password recovery, store editing/deletion, owner reassignment or role-editing UI is included. Those operations were not requested. Stores/owners may await association, which is selected during store creation.
- Offset pagination and process-local rate limiting fit the assignment's single-process scale. They should be revisited before a multi-instance production launch.
- Vite/Rollup emits two non-blocking annotations warnings originating in Zod's distributed code. Both builds complete successfully; the final dependency audit has no reported findings.
- The portable PostgreSQL wrapper uses a beta-suffixed package version around stable PostgreSQL 17.6 binaries. Native UTF-8 PostgreSQL is documented as the standard alternative. Native installation on a second machine and Docker were not tested; no Docker claim is made.
- Final application behavior was checked with automated browser interaction and source review. A company's policy may require disclosure of AI assistance; follow that policy. The technical handoff is intended to support an honest review and explanation of the code.

See REQUIREMENTS_CHECKLIST.md for mapping, TESTING.md for commands/evidence and SUBMISSION.md for final repository/package checks.

## Submission preparation

The subsequent submission review kept application functionality frozen. It reconciled documentation with source/configuration and saved evidence, corrected the README browser-test port to 5181 and search semantics, repaired checklist encoding, and reviewed package exclusions, links and Git-history secret scans. It did not rebuild the app, rerun functional tests or alter the recorded evidence. No missing mandatory feature was identified; the verification limits above remain.

## GitHub-publication verification

The later publication request required a fresh reproducibility run. It passed dependency installation, both builds, lint, isolated PostgreSQL migrations/seeding, 52 validation/React tests, 89 API/configuration tests and nine browser workflows. A new audit found zero reported dependency vulnerabilities. All three seeded accounts were verified and nine screenshots captured from the compiled UI. The application source and dependency lockfile remain unchanged; [fresh verification evidence](evidence/github-verification.json) distinguishes this run from the original reports. Hosted deployment and the other verification limits above remain unchanged.
