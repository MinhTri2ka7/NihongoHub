# Backend stress-test tools

## Free checkout regression — 2026-12-15

Build backend, bật PostgreSQL disposable 127.0.0.1:55438/user admin_test rồi chạy
`node scripts/testing/free-checkout-database.mjs`. Runner tạo baseline trong schema
ngẫu nhiên, kiểm migration 20261215013528_tan_puppet_master, free/mixed/paid,
wallet/ledger không đổi khi free, rollback và tranh chấp tồn kho. Không đọc URL
database ứng dụng. Báo cáo tại [Free checkout report](../../../docs/testing/FREE_CHECKOUT_REPORT.md).

## Book multipart regression — 2026-12-15

Sau build, chạy `node scripts/testing/book-multipart-database.mjs` với PostgreSQL
disposable 127.0.0.1:55438/user admin_test đang bật. Runner không đọc DB URL ứng
dụng; kiểm identity, tạo baseline trong schema ngẫu nhiên, áp dụng riêng migration
20261215010355_spotty_the_hand và kiểm lease/attach/snapshot/token/constraints.
Chỉ xóa schema của lần chạy. Xem [báo cáo](../../../docs/testing/BOOK_MULTIPART_REPORT.md).

## Admin learning regression — 2026-12-15

`node scripts/testing/admin-learning-database.mjs` chạy sau `npm run build`, chỉ
dùng PostgreSQL disposable 127.0.0.1:55438/user admin_test. Script kiểm tra danh
tính, tạo baseline trong schema ngẫu nhiên, áp dụng riêng hai migration learning,
chạy repository/service thật và xóa đúng schema đó. Không đọc URL database ứng
dụng. Kiểm tra CSV, draft/publish, nested relations, concurrency, rollback, giữ
progress/ID, bốn dạng ngữ pháp và phân trang ID-first. Báo cáo tại
`output/admin-learning-qa-20261215/database-report.json`; chi tiết tại
[Admin Learning report](../../../docs/testing/ADMIN_LEARNING_REPORT.md).

This directory contains opt-in utilities for the isolated stress-test database. They must never use the developer database or a production URL. The default `.env.local` URL points to the user's normal local database, so each database or HTTP test requires an explicit `DATABASE_URL` for the dedicated test database and verifies its database comment before doing work. HTTP utilities reject non-local and HTTPS targets. Start the backend process with that same test `DATABASE_URL` and with integrations disabled; the runner cannot inspect another process's private environment.

## Design and scope

The tools use existing project dependencies (`pg`, Node.js `fetch`, and `argon2`); they add no package. `seed-test-data.mjs` creates one exact run marker, synthetic users, and bounded list fixtures across Vocabulary, Quiz, and Grammar. `cleanup-test-data.mjs` removes only rows whose email/title/slug carries that exact run marker and verifies that those rows are gone. `ramp-http-load.mjs` sends bounded HTTP requests in increasing concurrency levels and stops when error rate exceeds 1% or P95 exceeds 1 second. `progress-race.mjs` repeatedly submits one idempotency key concurrently and checks that exactly one request records it.

Use sizes 1,000 and 10,000 for this local machine. The preflight showed only a few GB free on each local volume, so 100,000 and 500,000 datasets are intentionally not enabled by these scripts. Do not run a larger dataset unless storage and database resource limits are checked again and the tool is deliberately extended.

```mermaid
sequenceDiagram
    participant Operator as Test operator
    participant Guard as Test DB guard
    participant Seed as Seed/cleanup scripts
    participant API as Local API
    participant DB as Dedicated PostgreSQL
    Operator->>Guard: Supply DATABASE_URL for marked test DB
    Guard->>DB: Verify exact database name and marker
    alt Marker mismatch or non-test database
        Guard-->>Operator: Abort before reads/writes
    else Dedicated test target
        Guard-->>Seed: Permit exact run namespace
        Seed->>DB: Insert only synthetic run-owned fixtures
        Operator->>API: Run bounded requests with synthetic JWT
        API->>DB: Query/insert only test fixtures
        DB-->>Operator: Status, latency and row evidence
        Operator->>Seed: Cleanup exact run marker
        Seed->>DB: Delete exact fixture rows and verify zero remain
    end
```

## Commands

Run from `backend/` with an explicit test URL. Do not copy the URL into logs or reports.

```powershell
$env:DATABASE_URL = '<dedicated-test-database-url>'
node scripts/testing/seed-test-data.mjs --size 1000
$env:TEST_BASE_URL = 'http://localhost:3000'
$env:TEST_LOGIN_EMAIL = '<synthetic owner email from seed output>'
$env:TEST_LOGIN_PASSWORD = 'Nihongo-Stress-Test-Only-42!'
$env:LOAD_PATH = '/grammar/topics?search=<run-id>'
node scripts/testing/ramp-http-load.mjs
node scripts/testing/progress-race.mjs
node scripts/testing/cleanup-test-data.mjs --run <run-id>
```

Seed prints the generated run ID and synthetic login email. The password is a fixed test-only value documented by the script. Do not enable Resend, S3, SQS, Redis, CloudWatch, or Observe integrations during the HTTP run. This first toolset does not claim resource telemetry, Redis TTL testing, email delivery testing, or production capacity results.

## Admin database regression — 2026-12-14

`node scripts/testing/admin-market-database.mjs` uses only the disposable PostgreSQL
cluster at 127.0.0.1:55438 with user admin_test; it verifies identity before creating
a random schema, applies the two new admin migrations to a minimal baseline built
from the compiled table definitions, exercises real repositories and removes only
its own schema. It never reads the application database URL. Run npm run build first.
The runner covers ID subquery pagination, literal search, READY transition races,
product edit races, cover attach, rollback/audit, multi-line orders, wallet reads
and role refresh. It exports an EXPLAIN ANALYZE report under output/admin-qa-20261214.
Baseline old constraints are not fully recreated; this runner verifies the new admin
migrations/repositories, not every historical migration or checkout invariant.
