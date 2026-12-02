# GitHub submission

Repository: [tanishqasd/store-rating-platform](https://github.com/tanishqasd/store-rating-platform). Visibility: public. Branch: `main`. The original implementation and documentation-review commits are retained; publication adds only actual documentation, screenshot and verification work. No history was rewritten or backdated.

## Verification

The supplied assignment, requirements matrix, source and recorded evidence were reviewed. No missing mandatory role feature, validation rule, database constraint, authorization boundary or requested sorting/filtering/pagination capability was identified. Verification is limited to the cases and environment documented in FINAL_AUDIT.md.

The publication check used a clean source archive extraction and a separate UTF-8 PostgreSQL cluster. It passed:

- `npm ci`, backend/frontend production builds and lint.
- Database migrations and explicit seed.
- 52 validation/React tests, 89 API/configuration tests and nine Chromium workflows: the same **150 test cases passed again**, with no skipped/flaky browser tests.
- All three intentionally seeded demo logins through the compiled UI.
- A fresh dependency audit with zero reported findings.
- Nine actual screenshots, covering login, registration, administrator overview, user/store management, member directory, rating submission, owner dashboard and mobile.

See [fresh verification](evidence/github-verification.json). Earlier detailed reports retain their original timestamps. The browser suite verifies rating/session persistence after backend restart; earlier PostgreSQL restart and seed-repeatability checks are retained in the database evidence. The existing development database was not reset or modified.

## Included files and safeguards

Source, lockfile, environment templates, migrations, seed, tests, screenshots and useful documentation/evidence are included. Real `.env` files, local binaries/databases, node_modules, builds, caches, temporary files and Git metadata are excluded from the source ZIP. CLI authentication is kept outside the repository. Source, staged files and Git-history blobs are scanned before publication; public local-demo credentials are intentional.

Application source, test logic, migrations and dependencies are unchanged from the verified implementation. Documentation now includes the actual clone URL and all requested screenshots. No license was added. Implementation used Codex assistance; follow the company's disclosure policy.

## Local evaluation

Follow the [README](../README.md) from a clean clone. Configure your own database password and a random JWT secret. All three demo accounts use `StoreRate!2026` after explicit seed: `admin@storerate.local`, `user@storerate.local`, `owner@storerate.local`.

The repository publishes source only. No application deployment, cloud database or paid infrastructure is created. Hosted HTTPS/Secure-cookie round trips, other browser engines, screen-reader use and load testing remain unverified. This is not a production-readiness or independent human-audit claim.
