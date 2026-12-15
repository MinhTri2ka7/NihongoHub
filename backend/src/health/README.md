# Health API

## HTTP contract tests — added 2026-12-12

Cover public liveness and readiness routes, `Cache-Control: no-store`, successful
readiness, and safe 503 behavior when the database probe fails. The HTTP tests use a
fake service; service tests separately verify that liveness does not call the
database. No live database is used.
