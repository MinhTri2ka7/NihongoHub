# Findings and recommendations — 2026-12-12

## Confirmed findings

### P1 — `GET /progress/overview` returns 500 for a valid authenticated request

- **Reproduction:** in the isolated test database, record one valid progress session, then request `GET /progress/overview?timeZone=Asia%2FHo_Chi_Minh` with the same user's valid access JWT.
- **Expected:** HTTP 200 with a seven-day summary, streak, and recent sessions.
- **Actual:** HTTP 500 with the generic safe error response. The same user's `POST /progress/sessions` succeeds.
- **Root cause evidence:** PostgreSQL error `42803`: `learning_activity_sessions.completed_at` must appear in `GROUP BY` or be aggregated. The generated query binds the same time zone expression separately in `SELECT`, `WHERE`, `GROUP BY`, and `ORDER BY`; PostgreSQL sees distinct parameterized expressions and does not consider the selected expression grouped.
- **Recommendation:** define a single local-day expression in a subquery/CTE and aggregate by that value, or group/order by the selected expression position; add a PostgreSQL-backed regression test for overview with and without sessions.
- **Code change:** not applied in this testing task.

### P2 — Topic lists cross the latency stop threshold at 10,000 catalog rows

- Vocabulary topics crossed P95 1,000 ms at 50 concurrent requests (P95 approximately 1,830 ms); Grammar topics crossed it at 150 concurrent requests (P95 approximately 1,180 ms). Both had zero HTTP errors before the ramp stopped.
- Representative warm `EXPLAIN (ANALYZE, BUFFERS)` for the basic filtered page query was fast; the category-distinct query scanned 272 shared buffers and took about 4.12 ms. Vocabulary topic listing also aggregates progress and curriculum joins. Analyze the complete repository SQL before changing indexes or query shape.
- Re-run against 100,000 rows after fixing/optimizing the query and obtaining sufficient disk headroom.

## Security follow-up

No login password-guessing or OTP-entry rate limiter was found in the current backend. Add a separately designed and tested limiter (including shared-store behavior and safe account enumeration policy) before exposing authentication to untrusted high-volume traffic. This task only records the finding; it does not change auth policy.

## Environment/test limitations

Redis was disabled rather than pointed at a developer's WSL instance; therefore real OTP Redis atomicity/TTL is not verified. The local machine had only a few GB free, and P95 already crossed the stop boundary at the 10,000-row dataset. The 100,000/500,000 data-growth tiers were skipped. Host CPU percentage, database CPU/RAM, slow-query counts, lock waits, deadlocks under reversed lock order, and network latency were not collected.
