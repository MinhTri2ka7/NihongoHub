# API load-test report — 2026-12-12

## Environment and method

- Target: disposable PostgreSQL database `nihongo_stress_test_20261212`, created separately from `nihongo`, marked `codex-test-environment:nihongo-stress-test-20261212`, and migrated from the current Drizzle migration set.
- Target service: local backend on port 3000 with test-only JWT settings. Redis, Resend/email, S3, SQS, CloudWatch, and Observe were disabled for this process. No external API was contacted.
- Dataset: 1,000 and 10,000 rows **per catalog table** for vocabulary topics, grammar topics, custom quizzes, and vocabulary quizzes; two synthetic users. Each run sent 200 requests at each concurrency step: 1, 5, 10, 20, 50, 100, 150, 200.
- Stop threshold: stop a route's ramp when HTTP error rate exceeds 1% or P95 exceeds 1,000 ms. Reaching the threshold is a measured limit, not a runner failure.
- Requests used valid synthetic JWTs except the read-only health endpoint. POST progress used a new idempotency ID for each request; repeated enrollment requests exercised the idempotent write path.

## Results at 1,000 rows per catalog

All HTTP responses were successful through the listed maximum. Each measurement below is for the 200-request batch at that concurrency.

| Endpoint | Highest concurrency | RPS | Average ms | P50 ms | P95 ms | P99 ms | Status codes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `GET /users/me` | 200 | 432.6 | 386.9 | 387.7 | 433.4 | 435.7 | 200: 200 |
| `GET /vocabulary/topics?search=...` | 100* | 126.9 | 729.9 | 713.2 | 922.1 | 952.4 | 200: 200 |
| `GET /vocabulary/quizzes?search=...` | 200 | 300.2 | 465.5 | 465.9 | 623.9 | 626.5 | 200: 200 |
| `GET /quizzes?search=...` | 200 | 410.3 | 360.3 | 375.0 | 459.0 | 462.8 | 200: 200 |
| `GET /grammar/topics?category=&level=&search=` | 200 | 458.5 | 344.5 | 344.6 | 412.6 | 416.1 | 200: 200 |
| `POST /progress/sessions` | 200 | 618.1 | 270.7 | 273.9 | 301.8 | 302.0 | 200: 200 |
| `POST /vocabulary/topics/:slug/enrollment` | 200 | 344.7 | 501.6 | 502.8 | 556.7 | 561.0 | 200: 200 |

`*` Vocabulary topic list reached P95 1,166.9 ms at concurrency 150 and stopped before 200.

## Results at 10,000 rows per catalog

| Endpoint | Last completed step | RPS | Average ms | P50 ms | P95 ms | P99 ms | Status codes |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | --- |
| `GET /grammar/topics?category=&level=&search=` | 100 | 125.7 | 626.9 | 723.1 | 841.3 | 879.0 | 200: 200 |
| `GET /vocabulary/topics?search=...` | 20 | 36.5 | 528.0 | 520.0 | 726.4 | 816.2 | 200: 200 |

The Grammar list exceeded the threshold at concurrency 150 (P95 1,179.8 ms). The Vocabulary topic list exceeded it at concurrency 50 (P95 1,829.7 ms). No HTTP error was recorded before either ramp stopped.

## Database and host observations

- `pg_database_size`: 23,107,263 bytes with the 1,000-row fixture; 69,940,927 bytes with 10,000 rows per catalog.
- During a load sample, PostgreSQL reported 5 active test-database connections. A post-load sample showed 1 active and 10 idle connections. These are point-in-time samples, not pool saturation or peak counts.
- Backend process working set sampled at approximately 127.5 MiB before the load and 449.1 MiB during the 10,000-row run. Windows process CPU time was sampled cumulatively, not as host CPU percentage.
- `/health/ready` returned 200 after the ramp; the service recovered. The temporary backend was stopped afterward.
- `EXPLAIN (ANALYZE, BUFFERS)` on simplified 10,000-row filtered-page queries returned 31 rows in approximately 0.10 ms with 3 shared-buffer hits. The category-distinct query took approximately 4.12 ms and read 272 shared buffers. These are warm local-cache plans, not disk-cold measurements or the complete repository query.
- Index definitions were present in PostgreSQL for topic order `(order_index, id)`, trigram search on `name`/`description`, lesson/stage ordering, and progress/enrollment joins. After the load, `pg_stat_user_indexes` showed 0 scans on the two vocabulary-topic trigram indexes and 2 scans on the order index. The synthetic search term matched all 10,000 seeded topics, so the planner had little selectivity incentive to use the trigram indexes. This run does not establish that trigram search is missing; it shows those indexes were not used by this broad-match test query.

## Limits and conclusion

This was a bounded local API test, not a production capacity estimate. The 10,000-row fixture tests catalog list/search paths; it does not create 10,000 questions or words. Dataset sizes 100,000 and 500,000 were not run: list latency had already crossed the stop threshold at 10,000, only a few GB were free on the local volumes, and no database CPU, host CPU percentage, lock-wait, deadlock, or slow-query telemetry collector was available. Do not extrapolate the RPS figures to cloud or production.

The clearest scaling concern is the topic-list query cost. At 10,000 rows, vocabulary topic listing slowed sharply and grammar listing crossed the P95 stop threshold at 150 concurrent requests. The test also found an independent `GET /progress/overview` 500, documented in [bugs and recommendations](./bugs-and-recommendations.md).

## Trigram vs. full-text search comparison

To compare the vocabulary-topic search predicates under the same broad-match workload, both query variants ran against the marked test database with 10,000 seeded vocabulary topics and a `pg.Pool` maximum of 10. Each variant sent 200 SQL requests at concurrency 1, 5, and 10. The query included the topic page and the same lesson, word, and user-progress aggregates. The trigram variant used `ILIKE '%stress%'`; the full-text variant used `to_tsvector('simple', name || description) @@ plainto_tsquery('simple', 'stress')`. Both matched all 10,000 topics before pagination. The benchmark SQL returned up to 31 topic rows per request (31 in this all-match case) to check whether another page exists; the production service then keeps 30 for the API response. The synthetic seed attached one lesson and 10 words to one topic, so this did not represent 10,000 topics each having a large lesson/word graph.

| Concurrency | Search | RPS | Average ms | P50 ms | P95 ms | P99 ms | HTTP/DB errors |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | Trigram | 4.05 | 247.2 | 239.6 | 273.0 | 363.1 | 0 |
| 1 | Full-text | 3.36 | 297.9 | 293.6 | 325.1 | 353.6 | 0 |
| 5 | Trigram | 12.59 | 394.5 | 396.2 | 460.7 | 492.6 | 0 |
| 5 | Full-text | 9.89 | 501.0 | 510.2 | 590.8 | 619.3 | 0 |
| 10 | Trigram | 11.24 | 874.9 | 829.3 | 1,190.0 | 1,431.3 | 0 |
| 10 | Full-text | 9.90 | 995.9 | 947.2 | 1,288.6 | 1,409.3 | 0 |

The comparison stopped after the paired concurrency-10 batches because both variants crossed the configured P95 threshold of 1,000 ms. At the measured levels, full-text did not outperform trigram for this broad-match query. `EXPLAIN (ANALYZE, BUFFERS)` also showed sequential scans for both search predicates: because every topic matched, neither the trigram GIN index nor the temporary full-text GIN expression index was selected. The full query took approximately 260 ms with trigram and 305 ms with full-text in the plan sample.

Search behavior is not identical: the hyphenated synthetic run ID matched 10,000 rows with substring `ILIKE` but matched 0 rows with `plainto_tsquery('simple', ...)`. Full-text tokenizes terms and is not a substring-search replacement. The benchmark therefore used the shared term `stress` to compare equivalent result sets. The temporary full-text index was created only in the marked stress-test database, then removed. The fixture rows were cleaned and cleanup verified. This is a direct SQL benchmark with the database pool, not an HTTP/API benchmark; it excludes Nest middleware, auth, serialization, and other endpoint work. It does not establish which search method is faster for selective real user queries.

### Selective search term (`vocabulary 9999`)

The same 10,000-topic dataset and 200 requests per concurrency step were used with a term that matched one topic in both variants. Each SQL request returned that single topic. The pool maximum remained 10. Both query plans used sequential scans rather than their GIN search indexes; the selective term therefore did not make PostgreSQL choose either index in this joined/aggregated query shape.

| Concurrency | Search | RPS | Average ms | P50 ms | P95 ms | P99 ms | Errors |
| ---: | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| 1 | Trigram | 51.86 | 19.3 | 17.3 | 24.1 | 28.7 | 0 |
| 1 | Full-text | 12.47 | 80.2 | 79.1 | 97.6 | 109.2 | 0 |
| 5 | Trigram | 160.12 | 31.1 | 30.7 | 39.7 | 100.5 | 0 |
| 5 | Full-text | 43.55 | 113.9 | 117.4 | 138.9 | 145.6 | 0 |
| 10 | Trigram | 207.76 | 47.6 | 38.4 | 113.8 | 147.6 | 0 |
| 10 | Full-text | 49.97 | 197.5 | 190.1 | 262.3 | 339.4 | 0 |
| 20 | Trigram | 174.70 | 109.7 | 103.5 | 132.7 | 324.7 | 0 |
| 20 | Full-text | 46.55 | 413.0 | 412.5 | 513.4 | 536.1 | 0 |
| 50 | Trigram | 191.05 | 229.8 | 245.3 | 261.7 | 505.3 | 0 |
| 50 | Full-text | 48.12 | 927.1 | 1,010.4 | 1,092.8 | 1,127.0 | 0 |

The paired run stopped at concurrency 50 when full-text crossed the 1,000 ms P95 threshold; trigram was still at 261.7 ms. In the warm plan sample, the complete grouped query took 17.5 ms with trigram and 70.4 ms with full-text. On this test, full-text was not faster even for a one-result query. The `to_tsvector` expression was evaluated during a sequential scan, while the planner did not use the temporary full-text GIN index. This result applies to the current query shape and local 10,000-row test database, not every search workload. Fixture data and the temporary index were removed and verified after the run.
