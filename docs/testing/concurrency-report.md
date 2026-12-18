# Database concurrency report — 2026-12-12

All database-backed concurrency checks used the marked disposable database `nihongo_stress_test_20261212`. Each fixture used a generated run identifier and was removed with the exact-run cleanup script; follow-up counts confirmed zero remaining test users, quizzes, vocabulary topics/words, grammar topics, and run markers.

| Scenario | Requests | Result | Evidence |
| --- | ---: | --- | --- |
| Same user's `POST /progress/sessions`, same `clientSessionId` | 20 simultaneous | Passed | All 20 returned HTTP 200; exactly one response had `recorded: true`. |
| Same `clientSessionId` submitted by two different users | 2 simultaneous | Passed | Both returned HTTP 200 and `recorded: true`, consistent with the composite user/id uniqueness boundary. |
| Same refresh cookie sent to `POST /auth/refresh` concurrently | 2 simultaneous | Passed | One HTTP 200 and one HTTP 401; access token from the successful response was rejected after reuse revoked the family. |
| Repeated vocabulary topic enrollment by one user | Ramp through 200 simultaneous | Passed | All requests returned HTTP 200; enrollment stayed idempotent. |
| Private custom/vocabulary quiz requested by another user | 2-user isolation | Passed | Owner received HTTP 200; second user received HTTP 404 for each private resource. |
| User profile with a forged `userId` query parameter | 1 request | Passed | `/users/me` returned the authenticated user's own profile. |

No concurrent delete or user-facing update endpoint exists in the active API inventory. There is no bounded-quantity business operation in the current route set. This run did not deliberately reverse lock order between custom SQL transactions, and did not sample PostgreSQL deadlock/lock-wait counters; deadlock retry/lock-timeout behavior therefore remains untested.

The database growth measurements and query-plan samples are in [load-test report](./load-test-report.md). Database connection counts were point-in-time samples only; peak pool exhaustion, lock wait duration, and slow-query frequency were not instrumented.
