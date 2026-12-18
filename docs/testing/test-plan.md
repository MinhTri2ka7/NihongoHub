# Backend test plan

Phased plan for testing active APIs in NihongoHub. API scope and current runtime status are tracked in [API inventory](./api-inventory.md). This document distinguishes tests to write from tests actually executed; it is not a test report.

## Current test and environment baseline

- Backend uses Vitest 4.1.12, `backend/vitest.config.ts`, and `backend/test/setup.ts`.
- Test setup injects synthetic settings, disables email/AWS integrations, and sets `DATABASE_URL` to `127.0.0.1:1/nihongo_test`. It is intentionally not a usable database connection.
- Existing HTTP integration tests start isolated Nest applications with mocked dependencies; this is not evidence of PostgreSQL/Redis concurrency or production-like load.
- Automated suites cover auth, user, vocabulary, quiz, grammar, progress, health, common verification/logging, and infrastructure units. Latest run evidence is in [backend test report](./backend-test-report.md).
- A dedicated marked database, `nihongo_stress_test_20261212`, has been created separately from `nihongo`; all migrations were applied there. The test target was local PostgreSQL 18.6. The current run's load limits and metrics are in the [load report](./load-test-report.md).
- Fail-closed seed/cleanup and HTTP ramp/security/concurrency utilities now live in `backend/scripts/testing/`. The scripts support 1,000 and 10,000 rows per catalog and reject non-test database names or missing markers.
- A dedicated Redis instance was not available; Redis TTL/atomic replay tests remain unrun. Local CPU percentage, slow-query totals, lock waits, and database resource telemetry were not collected.

## Test layers

| Layer | Purpose | Allowed dependencies | Evidence produced |
| --- | --- | --- | --- |
| DTO/unit | Boundaries, normalization, state transitions, error mapping | In-memory mocks/fakes | Test output, no external data |
| Isolated HTTP | Route, guard, cookie, status, response and request validation | Nest test app, Supertest, mocked repositories/providers | HTTP request/response assertions |
| Database integration | Constraints, transactions, ownership, actual atomic behavior | Dedicated disposable PostgreSQL database only | Final rows plus query/transaction result |
| Redis integration | TTL, atomic consume, replay/cooldown | Dedicated disposable Redis namespace | Key state/TTL before and after requests |
| Load/stress | Throughput, latency, errors and resource saturation | Isolated app and dedicated test database/cache | RPS, average/P50/P95/P99, status distribution, CPU/RAM, pool/lock metrics |

Mock-based suites cannot substantiate database execution plans, transaction isolation, Redis TTL timing, or CPU/RAM capacity.

## Priority scenarios by feature

| Priority | Feature | Cases to write |
| --- | --- | --- |
| P0 | Auth | Registration input and duplicate race; OTP invalid/expired/replay; Redis failure; resend after email failure; secret fingerprint and remaining TTL; login uniform failure; JWT signature/claims/expiry; refresh rotation/replay/concurrency; Origin/cookie/logout behavior. Record that login and OTP-attempt rate limits are not currently implemented instead of asserting they already work. |
| P0 | Authorization | Missing/invalid/revoked JWT rejected by every protected controller; user ID always comes from verified JWT; quiz/vocabulary ownership and public/published visibility enforced in both metadata and content queries. |
| P0 | Write integrity | Vocabulary enrollment repeated/concurrent; CSV batch rollback and foreign ownership; progress same `clientSessionId` repeated/concurrent; registration with duplicate normalized email; refresh token family rotation and reuse. Verify final DB rows, not status alone. |
| P1 | Pagination/search | First/last/empty page, 30/31 boundary, malformed cursor, cursor reused with different filter/topic, stable sort ties, filter/search applied before limit, cursor does not skip/duplicate rows. Include Japanese, Vietnamese, punctuation and Unicode search input. |
| P1 | Quiz and grammar | Quiz public/published/owner boundaries, malformed UUID, question order and expected answer contract; grammar published-only content, topic/stage/point ownership path, question subtype payload, category/level/search filters. |
| P1 | Progress | Invalid bounds/activity/time zone, client session idempotency, per-user isolation, local-day/week boundaries, retry and duplicate submission. Treat counts as client-reported aggregates, not proof of mastery. |
| P1 | Health and errors | Liveness stays independent from DB; readiness fails safely when DB is unavailable; stable status/error body/request ID; no SQL, credential, token, OTP, or raw provider detail in response/log. |
| P2 | Data growth | Compare selected read/search queries at 1k, 10k, 100k rows; test 500k only if preflight resource limits permit. Use `EXPLAIN (ANALYZE, BUFFERS)` only on the isolated database and retain plans with the run ID. |
| P2 | Load | Ramp active read/write workflows at 1, 5, 10, 20, 50, 100, 150 and 200 concurrent clients; stop at the pre-agreed error/latency/resource ceiling. Do not run against production, shared dev databases, Resend, AWS, or a developer's local account data. |

## Phases

### Phase 1 — API inventory and test plan

Completed in this phase: list active routes from controllers, mark guards and inputs, identify storage/side effects, separate README-only designs, and establish phased coverage. Files: `api-inventory.md` and `test-plan.md`.

### Phase 2 — Isolated functional and security suites — completed

Added module-scoped HTTP and service tests for Auth, Quiz, Grammar, Progress, User and Health; Vocabulary/Auth/Redis/email tests already in the suite were also run. Tests use synthetic values and mocked dependencies. See the [backend test report](./backend-test-report.md) for files, counts, and limitations. This phase does not prove database/Redis atomicity or production load behavior.

### Phase 3 — Dedicated database and Redis integration — PostgreSQL completed, Redis pending

Created `nihongo_stress_test_20261212` with a database comment marker and applied the migration set there; no migration was run against `nihongo`. Test scripts verify the exact database name and marker, and cleanup validates an exact generated run ID before deleting. PostgreSQL runs covered owner isolation, progress idempotency, enrollment idempotency, refresh replay, and migration-created schema. Redis TTL/atomic operations remain pending because a dedicated Redis service was not provisioned.

### Phase 4 — Namespaced seed and cleanup tools — completed

Added guarded tools in `backend/scripts/testing/`. Seed accepts only 1,000 or 10,000 rows per vocabulary/grammar/custom-quiz/vocabulary-quiz catalog and generates two synthetic users. Cleanup requires the exact generated run ID, removes rows under that prefix, and reports remaining counts. Two runs were cleaned; both verified zero remaining fixtures. Larger sizes are disabled in these scripts due local disk headroom and measured query degradation.

### Phase 5 — Controlled load and concurrency runs — bounded local run completed

Added `ramp-http-load.mjs`, using 200 requests per level and concurrency levels 1–200; it stops a route at >1% HTTP errors or P95 >1,000 ms. Selected reads and writes were tested at 1,000 rows; Grammar and Vocabulary topic lists were tested at 10,000 rows. The vocabulary topic endpoint crossed the threshold at concurrency 150 with 1,000 rows and 50 with 10,000 rows; Grammar crossed at 150 with 10,000 rows. Progress and refresh races passed. Exact evidence and telemetry limits are in the [load report](./load-test-report.md) and [concurrency report](./concurrency-report.md).

### Phase 6 — Findings and reports

Published evidence-backed [security](./security-audit-report.md), [concurrency](./concurrency-report.md), [load](./load-test-report.md), and [findings](./bugs-and-recommendations.md) reports. `GET /progress/overview` has a confirmed PostgreSQL grouping error; no product-code fix was applied as part of testing. Redis-backed checks and larger data tiers are explicitly marked unrun.

Planned artifacts for later phases, not created as empty placeholders now:

| Artifact | Phase |
| --- | --- |
| `backend/test/src/<module>/` regression and HTTP tests | Phase 2 completed; DB-backed cases remain Phase 3 |
| `backend/scripts/testing/security-smoke.mjs`, `progress-race.mjs`, `ramp-http-load.mjs` | 3–5 completed for local API scope |
| `backend/scripts/testing/seed-test-data.mjs`, `cleanup-test-data.mjs` guarded tools | 4 completed |
| `docs/testing/backend-test-report.md` | Phase 2 completed |
| `docs/testing/concurrency-report.md` | 3–5 completed, stated limits remain |
| `docs/testing/load-test-report.md` | 5 completed, bounded local run |
| `docs/testing/security-audit-report.md` | 3–6 completed, external integrations excluded |
| `docs/testing/bugs-and-recommendations.md` | 6 completed |

## Run rules and completion criteria

- Functional test code runs through `npm test` from `backend/`; typecheck/lint/format/build follow `backend/AGENTS.md` when code changes.
- A mock test is reported as a mock test; only dedicated DB/Redis runs count as persistence/concurrency evidence.
- No test seed or stress run occurs until the isolated target and cleanup boundary are verified.
- Each phase reports exact files, commands, results, skipped work, and limits before moving to the next phase.
- Do not commit, push, migrate, deploy, or contact real email/AWS services as a side effect of this plan.

```mermaid
sequenceDiagram
    participant Plan as Test plan
    participant Suite as Vitest/HTTP suites
    participant DB as Dedicated test DB
    participant Redis as Dedicated test Redis
    participant Load as Bounded load runner
    participant Report as Evidence reports
    Plan->>Suite: Run isolated functional/security cases
    Suite->>DB: Use DB only after test target guard passes
    Suite->>Redis: Check TTL/replay in a test namespace
    Plan->>Load: Start load only after preflight and thresholds
    Load->>DB: Generate bounded, namespaced workload
    Load->>Redis: Use isolated cache namespace
    DB-->>Report: Rows, constraints, plans and lock evidence
    Redis-->>Report: TTL and atomic-operation evidence
    Load-->>Report: RPS, latency, errors and resource metrics
    Suite-->>Report: Test result and exact skipped coverage
```
