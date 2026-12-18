# Backend test report — 2026-12-12

## Scope

Added isolated HTTP/service coverage for active backend features that lacked
module-level tests. The Vitest suite points to a synthetic unreachable database URL
and disables external integrations. A separate, bounded PostgreSQL smoke run against
the user's connected database was performed afterward; details are below.

## Changes

- Added Quiz service and HTTP tests for bounded cursor pagination, cursor/filter
  scope, authenticated owner propagation, inaccessible quiz behavior, malformed
  IDs, answer ordering, response contract, bearer auth, and OpenAPI metadata.
- Added Grammar service and HTTP tests for category/level/search cursor filters,
  cursor scope, 30/31 pagination boundary, lesson sections, question subtype data,
  not-found behavior, malformed UUIDs, bearer auth, and OpenAPI metadata.
- Added Progress service and HTTP tests for DTO bounds, rejection of client identity,
  JWT user scoping, idempotency response, timezone validation, complete local week,
  streak calculation, bearer auth, and OpenAPI metadata.
- Added User profile HTTP tests for missing/invalid JWT, JWT subject scoping, public
  response fields, not-found behavior, and OpenAPI auth metadata.
- Added Health HTTP tests for liveness/readiness, no-store headers, and safe readiness
  failure. Existing service tests verify liveness does not depend on PostgreSQL.
- Added Auth HTTP tests for registration, separate code-send request, verification,
  login, refresh cookie and Origin behavior. Existing Auth service/logout tests remain
  in the full run.
- Updated stale Vocabulary test expectations to the implemented 30-item contract and
  current controller arguments. Fixed the disabled Resend test so it exercises the
  real disabled-client provider instead of injecting a fake client.

## Verification

| Command | Result |
| --- | --- |
| `npm test` | **Passed:** 53 files, 470 tests |
| `npm run typecheck` | **Passed** |
| `npm run lint` | **Passed** |
| `npm run build` | **Passed** |
| `npx prettier --check` on the newly added test files | **Passed** |
| `npm run format:check` | **Not clean:** reports three schema files outside the new test files: `grammar-point-sections.schema.ts`, `grammar-questions.schema.ts`, `quiz-questions.schema.ts` |

The full format failure was not hidden by formatting files outside this test scope.
All newly added test files pass the targeted Prettier check.

## PostgreSQL smoke test — 2026-12-12

Connected to PostgreSQL 18.6 database `nihongo` without printing the connection URL
or credentials. The smoke test used application `QuizRepository`/`QuizService` and
`AuthRepository`/`AuthSessionService` implementations from the current backend build.

- Quiz fixtures: inserted a synthetic user, private and published public quiz, and
  two questions inside one transaction. Verified owner/public visibility, search,
  inaccessible private quiz behavior, question order, and answer mapping. The test
  transaction rolled back and a follow-up count confirmed zero fixture rows remained.
- Refresh race: inserted one synthetic user and refresh-token row, concurrently
  submitted the same token twice through `AuthSessionService.refresh`, and verified
  exactly one rotation succeeded while reuse revoked the family. Cleanup deleted only
  the generated session/user IDs and confirmed zero rows remained.
- No migrations, email sends, AWS calls, or modifications to existing user/content
  rows were performed.
- The `learning_activity_sessions` table is absent from this database, so real
  Progress repository tests were not run. No migration was applied as part of this
  test request.

## API ramp smoke — 2026-12-12

Started the backend locally with Redis/S3/email/AWS integrations disabled only in
that process; no ENV file was edited. Sent 30 `GET /health/ready` requests at each
concurrency level. This endpoint runs the database readiness probe (`SELECT 1`) and
does not write application data.

| Concurrent requests | Total | HTTP errors | Avg ms | P50 ms | P95 ms | Max ms |
| ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | 30 | 0 | 18.60 | 15.52 | 20.64 | 140.52 |
| 5 | 30 | 0 | 19.06 | 10.72 | 84.08 | 90.80 |
| 10 | 30 | 0 | 23.89 | 12.88 | 87.85 | 88.83 |
| 20 | 30 | 0 | 23.06 | 21.21 | 33.97 | 34.34 |

All 120 requests returned HTTP 200. The temporary backend process was stopped after
the run. This is a small local readiness ramp, not a load/capacity test of feature
APIs; CPU/RAM and production-like concurrency were not measured.

## Findings and limits

- API/controller tests use fake services/repositories. They verify HTTP routing,
  guards, validation, response shape and service inputs, but they do not prove SQL
  ownership filters, transaction rollback, unique constraints, cursor behavior against
  real concurrent writes, or Redis TTL/`SET NX` atomicity.
- Additional guarded API, seed/cleanup, load, security, and concurrency checks were
  completed against a separate marked database. See [API inventory](./api-inventory.md),
  [load report](./load-test-report.md), [security report](./security-audit-report.md),
  [concurrency report](./concurrency-report.md), and [findings](./bugs-and-recommendations.md).
- The local tests found `GET /progress/overview` returns HTTP 500 with PostgreSQL
  grouping error 42803 for a valid authenticated request. It is recorded in the
  findings report; no product-code fix was made in the testing task.
- No dedicated Redis target was available, so real Redis TTL/atomic replay testing
  remains **not run**. 100,000/500,000 data tiers and production-like load were also
  skipped after latency crossed the stop threshold at 10,000 catalog rows and local
  disk headroom proved limited. CPU percentages, database lock waits, and slow-query
  counts were not instrumented.
- The code inventory still has no login-attempt or OTP-entry-attempt rate limiter.
  The tests do not assert one exists; this remains a security follow-up to decide and
  implement separately.
- Test success is not a production security certification or capacity result.
