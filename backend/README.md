## Tài liệu kỹ thuật dành cho AI và lập trình viên

## Kích hoạt local — 2026-12-15

Đã áp dụng riêng hai migration admin 20261214163541_handy_venus và
20261214164736_colorful_typhoid_mary trên database ứng dụng theo yêu cầu tạo tài
khoản admin thử nghiệm. Đã cấp role cho đúng tài khoản người dùng chỉ định và
khởi động lại backend. Login/profile và tám API admin đọc dữ liệu trả 200;
JWT thiếu/sai trả 401, JWT role user trả 403. Phiên đăng nhập kiểm thử đã logout.
Tài khoản mới đặt mật khẩu riêng qua Quên mật khẩu. Không lưu mật khẩu/token
kiểm thử trong tài liệu. Trạng thái này thay phần “chưa áp dụng migration admin”
trong các ghi nhận kiểm chứng trước đó; R2/CORS thật vẫn chưa được kiểm chứng.

## Admin Chợ Nihongo — code 2026-12-14

Frontend /admin, API /admin/market và /admin/wallet yêu cầu role admin trong access
JWT đã verify. Xem src/module/market/admin/README.md. Cần áp dụng migration theo
thứ tự trước khi chạy code mới; task này chưa chạy migration trên database ứng dụng.
Cấp quyền có chủ đích: node scripts/set-user-role.mjs <email> admin (dry-run),
thêm --apply để ghi; đăng nhập lại để nhận JWT role mới. Không có tài khoản tự được
nâng quyền. Ảnh upload cần cấu hình bucket CORS từ scripts/market-upload-cors.example.json.
Dọn staging/ảnh hết hạn: node scripts/cleanup-market-images.mjs (dry-run), --apply
để thực hiện; script không đụng ảnh chính thức đã gắn sản phẩm. Không tự chạy cleanup.

Trước mỗi lần viết hoặc sửa code backend, đọc [docs/backend/README.md](../docs/backend/README.md) và tuân thủ [AGENTS.md](./AGENTS.md). README kỹ thuật dẫn tới các quy ước trong [structure/](../docs/backend/structure/README.md), mô tả ranh giới giữa các phần và các kiểm tra bắt buộc.

<p align="center">
  <a href="http://nestjs.com/" target="blank"><img src="https://nestjs.com/img/logo-small.svg" width="120" alt="Nest Logo" /></a>
</p>

[circleci-image]: https://img.shields.io/circleci/build/github/nestjs/nest/master?token=abc123def456
[circleci-url]: https://circleci.com/gh/nestjs/nest

  <p align="center">A progressive <a href="http://nodejs.org" target="_blank">Node.js</a> framework for building efficient and scalable server-side applications.</p>
    <p align="center">
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/v/@nestjs/core.svg" alt="NPM Version" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/l/@nestjs/core.svg" alt="Package License" /></a>
<a href="https://www.npmjs.com/~nestjscore" target="_blank"><img src="https://img.shields.io/npm/dm/@nestjs/common.svg" alt="NPM Downloads" /></a>
<a href="https://circleci.com/gh/nestjs/nest" target="_blank"><img src="https://img.shields.io/circleci/build/github/nestjs/nest/master" alt="CircleCI" /></a>
<a href="https://discord.gg/G7Qnnhy" target="_blank"><img src="https://img.shields.io/badge/discord-online-brightgreen.svg" alt="Discord"/></a>
<a href="https://opencollective.com/nest#backer" target="_blank"><img src="https://opencollective.com/nest/backers/badge.svg" alt="Backers on Open Collective" /></a>
<a href="https://opencollective.com/nest#sponsor" target="_blank"><img src="https://opencollective.com/nest/sponsors/badge.svg" alt="Sponsors on Open Collective" /></a>
  <a href="https://paypal.me/kamilmysliwiec" target="_blank"><img src="https://img.shields.io/badge/Donate-PayPal-ff3f59.svg" alt="Donate us"/></a>
    <a href="https://opencollective.com/nest#sponsor"  target="_blank"><img src="https://img.shields.io/badge/Support%20us-Open%20Collective-41B883.svg" alt="Support us"></a>
  <a href="https://twitter.com/nestframework" target="_blank"><img src="https://img.shields.io/twitter/follow/nestframework.svg?style=social&label=Follow" alt="Follow us on Twitter"></a>
</p>
  <!--[![Backers on Open Collective](https://opencollective.com/nest/backers/badge.svg)](https://opencollective.com/nest#backer)
  [![Sponsors on Open Collective](https://opencollective.com/nest/sponsors/badge.svg)](https://opencollective.com/nest#sponsor)-->

## Description

[Nest](https://github.com/nestjs/nest) framework TypeScript starter repository.

## Email infrastructure

The [email module](src/infrastructure/email/README.md) exports `EmailService` for code,
email verification code and study reminder messages. It uses the Resend Node.js SDK with
three HBS templates copied into `dist` during build. See [configuration](src/config/README.md)
for the validated `RESEND_API_KEY`, sender and request timeout settings.

Email is disabled by default in `.env.example`. Local configuration supplied by the
user is stored only in the Git-ignored `.env.local`; no real email is sent at startup
or in tests. `AUTH_EMAIL_VERIFICATION_KEY` is configured separately from JWT settings
and is used by the auth verification-token helper. Auth sends registration OTPs through
EmailService. Sending a reminder does not schedule it; the caller owns delivery policy
and timing. Resend accepting an API request does not guarantee inbox delivery.

## Market API

The public catalog is served from PostgreSQL by [MarketModule](src/module/market/README.md).
Product cover art is stored in Cloudflare R2; PostgreSQL keeps only the object key.
For local demo catalog data, run `npm run db:seed:market-demo` from `backend/`.
The script is restricted to the local `nihongo` database and R2 bucket `nihongo`.

## Continuous integration

[Backend CI](../.github/workflows/backend-ci.yml) runs on every push to `main`
and on pull requests targeting `main` when opened, updated with commits, reopened
or marked ready for review. Draft PRs are checked too. A newer run for the same
PR or branch cancels the older run. It uses Node.js 24 and runs five independent jobs:

- **Tests and code style:** `npm ci`, `npm run format:check`, `npm run lint`,
  and `npm test` for unit and integration tests.
- **Code coverage:** `npm ci`, `npm run test:cov`, summary publishing.
- **Typecheck and build:** `npm ci`, `npm run typecheck`, and `npm run build`.
- **Security - Trivy:** scans the checked-out repository for dependency vulnerabilities,
  supported configuration issues and exposed secrets; publishes a sanitized summary.
- **Mutation testing pilot:** `npm ci`, `npm run test:mutation`, summary publishing
  for JWT verification and request logging middleware.

Commands run from `backend/`. Format checking reports differences without rewriting
files; use `npm run format` locally to fix them. Tests use mocks and test settings,
so CI does not need real database or AWS credentials. The build compiles the backend;
it does not start or deploy the application. A failing command fails its job.

### Pull request merge checks

The approved workflow change adds `Backend CI result`, an always-running final
job depending on all five jobs above. It reports each result in the workflow
Summary and emits an error annotation with the failing check names. Failure,
cancellation, skipped jobs and missing results all make this final check fail.
Open a failed job in the PR's **Checks** tab to find the exact command and error.
The workflow uses `pull_request` with read-only repository permissions, without
posting PR comments or requiring application secrets.

```mermaid
sequenceDiagram
    actor U as Người tạo PR
    participant G as GitHub
    participant C as Backend CI
    U->>G: Mở hoặc cập nhật PR vào main
    G->>C: Chạy test, coverage, security, build và mutation
    C->>C: Tổng hợp kết quả của tất cả job
    alt Tất cả job thành công
        C-->>G: Backend CI result thành công
        G-->>U: Cho phép merge nếu các điều kiện khác đạt
    else Có job lỗi, bị hủy hoặc không chạy
        C-->>G: Check thất bại, kèm Summary và lỗi
        G-->>U: Chặn merge bằng required check
    end
```

Workflow files alone cannot enforce merge restrictions. Branch protection for
`MinhTri2ka7/NihongoHub:main` was configured and read back on 2026-11-25: it requires
`Backend CI result` from GitHub Actions (app ID `15368`), an up-to-date PR branch
and a PR (zero mandatory approvals), and applies to administrators too. Force
pushes and branch deletion are disabled.
PR creation remains allowed so CI can report and help fix errors; merging stays
blocked until the required check passes. This check becomes available when the
updated workflow is pushed on a PR branch. No coverage or mutation-score threshold
is added; their existing policy remains unchanged.

Local verification parsed the YAML and exercised the aggregate script in 21
scenarios: all checks passing, plus failure, cancellation, skipping and missing
results for each dependency job. All scenarios and the 14 security-report tests
passed. The new PR workflow has not been executed on GitHub yet; commit and push
the workflow on a PR branch to produce the required check. Until then, the new
required check remains pending and prevents merging.

### Code coverage

Vitest V8 measures coverage across src/**/*.ts, including source files not reached
by the unit and isolated HTTP integration tests, excluding test/type declaration
files. Coverage is informational; no minimum percentage is enforced.

On GitHub, open the workflow Summary or PR Checks to view lines, branches,
functions and statements with covered/total counts. Locally, npm run test:cov
prints coverage in the terminal only. No HTML or LCOV report is exported.

Approved output policy: coverage, mutation and security results are displayed in
GitHub Checks/Summary and job logs, without downloadable artifacts. CI creates
only temporary machine-readable JSON needed to build its summaries under
RUNNER_TEMP. Local coverage scratch data and Stryker sandboxes use the operating
system temporary directory, outside backend/. Stryker cleans its sandbox after
both successful and failed runs; an interrupted process can leave temporary data.
No coverage/, reports/ or .stryker-tmp/ output is created inside backend/.

Verified locally on 2026-11-26: 337 tests with coverage, typecheck, lint,
format checking and build passed. The mutation pilot passed with an 88.89%
score (31 killed, 1 timeout, 4 survived). Both GitHub summary scripts were run
against the real temporary JSON reports; missing input fails instead of silently
passing. All 14 security report tests passed. After testing, no report directories
were present in backend/. The updated workflow still needs to be pushed to run on GitHub.

```mermaid
sequenceDiagram
    participant T as Test và scan
    participant R as Thư mục tạm runner
    participant G as GitHub Summary
    T->>R: Ghi JSON trung gian khi chạy trên CI
    T->>G: Hiển thị kết quả và lỗi trong log
    R->>G: Tạo bảng coverage, mutation và security
    G-->>T: Check thành công hoặc thất bại theo policy hiện có
```

### Security scanning

The security job uses Trivy Action v0.36.0 pinned to a commit SHA and Trivy v0.76.2.
It scans the repository tree, including the npm lockfile and development dependencies,
without installing application dependencies. Generated dependencies, build outputs,
coverage reports, Git metadata and temporary files are excluded. Git history is not scanned.

HIGH/CRITICAL vulnerabilities and misconfigurations fail the job, including unfixed
vulnerabilities. Any detected secret also fails the job, regardless of severity.
Lower severity dependency/configuration findings remain visible in the report.
Scanner failures or a missing/invalid report fail the job rather than imply a clean scan.

Open the **Security - Trivy** job or workflow Summary for counts and locations.
Up to 100 sanitized findings appear in the Summary. No report artifact is uploaded.
Intermediate raw/sanitized JSON stays in the runner temporary directory. Secret
matches, source snippets and raw scanner metadata are omitted from public output;
the raw report is deleted by the reporting step. Git history is not scanned.

Run the report safety/policy checks from the repository root with:

```bash
node --test .github/scripts/trivy-report.test.mjs
```

These checks verify redaction and failure behavior; they are not a substitute for a real
Trivy scan. False positives require review, and dependency upgrades or ignore rules are
separate changes; the workflow does not fix or suppress findings automatically.

### Dependency security pins

Vitest and `@vitest/coverage-v8` are pinned together at `4.1.12`. The npm overrides
keep vulnerable transitive dependencies on reviewed patched versions:

| Dependency | Pinned version | Scope |
| ---------- | -------------- | ----- |
| `brace-expansion` | `5.0.12` | Transitive glob handling |
| `cross-spawn` | `7.1.1` | Transitive command spawning |
| `fast-uri` | `3.1.9` | Transitive URI handling |
| `source-map-js` | `1.2.2` | Build/test source maps |
| `vite` | `8.2.4` | Vitest/Vite toolchain |
| `minimatch` | `11.0.10` | Under `@nestjs/cli` and `@stryker-mutator/core` |
| `qs` | `6.16.1` | Under `typed-rest-client` only |
| `undici` | `6.29.1` | Under `@nestjs/mau` only |
| `tmp` | `0.2.7` | Under `external-editor` only |

These overrides are temporary security constraints, not application dependencies.
The Stryker security fix replaces `minimatch@10.2.6` and the `typed-rest-client`
copy of `qs@6.15.1`. Trivy findings are addressed by pinning `cross-spawn@7.1.1`
in both apps and the scoped backend `minimatch@11.0.10` override.
Install with `npm install --ignore-scripts`, then verify `npm audit`, typecheck,
unit and integration tests, lint, build and the mutation pilot. The `minimatch`
major override requires the mutation pilot to confirm compatibility on Node.js 24.

Latest local verification after the dependency patches: `npm audit` reports zero
vulnerabilities in both workspaces; backend typecheck, lint and format check pass;
frontend typecheck, lint and tests pass. Backend `npm run test:cov` passes 644
tests with 64.76% statements, 60.90% branches, 50.74% functions and 66.18% lines.
The suite includes wallet webhook signature, replay-window, payload and purchase
mapping tests. PostgreSQL transaction/concurrency tests and Trivy itself still
need CI verification; Docker and Trivy are not installed in this local environment.
The mutation pilot was not rerun after these dependency changes.

```mermaid
sequenceDiagram
    participant N as npm
    participant D as Dependency
    participant T as Kiểm tra
    N->>D: Cài cross-spawn 7.1.1, minimatch 11.0.10 và qs 6.16.1 theo override
    D-->>N: Cập nhật lockfile
    N->>T: Chạy audit, test, build và mutation test
    alt Tất cả kiểm tra đạt
        T-->>N: Xác nhận bản sửa tương thích
    else Có lỗi
        T-->>N: Báo lỗi cần xử lý trước khi hoàn tất
    end
```

When upgrading parent packages, review whether each override can be removed, then
rerun Trivy (including development dependencies), `npm audit`, tests, coverage,
typecheck and build. Changes to CLI/editor dependencies also require checking
Nest generation in dry-run mode and temporary-file creation/cleanup without deploying.

### Mutation testing pilot

Run `npm run test:mutation` in `backend/` to assess whether tests detect deliberately
changed behavior in JWT verification and request logging middleware. StrykerJS
`10.1.1` runs the related Vitest tests first, then evaluates mutations in a sandbox.
Only the two source files listed in `stryker.config.mjs` are mutated; the original
source is not rewritten. Environment files are excluded from the sandbox and tests
use the existing mocked configuration/integrations.

- The mutation score and status counts appear in the GitHub Summary and terminal.
- Local runs do not export report files; CI writes only temporary JSON for the Summary.
- `Killed` means a test caught a mutation; `Survived` needs investigation.
- `NoCoverage` means no test exercised the mutation; `Timeout` means the mutant
  exceeded the runner timeout. Errors and ignored mutants are reported separately.
- The score is `(Killed + Timeout) / (Killed + Timeout + Survived + NoCoverage)`.
  A survivor can preserve observable behavior, so review it before changing tests.

The **Mutation testing pilot** job runs alongside the other jobs in
[Backend CI](../.github/workflows/backend-ci.yml) on pull requests targeting `main`
and every push to `main`, including merged commits. Open the same workflow run to see its status, Summary and job logs. Its score does not enforce
a minimum threshold. Failing baseline tests or runner errors still fail the job.

Stryker's sandbox and generated reports are ignored by Git and excluded from Vitest
discovery. New mutation-tool dependencies must also pass the normal security review.
The transitive `minimatch` and `qs` findings from the initial installation are
addressed by the scoped security overrides above, without suppressing CI findings.

## Project setup

Use Node.js 24 or later. Copy `.env.example` to `.env.local` and adjust the
values for your machine. `.env.local` is ignored by Git; `.env.example` is tracked.
The application loads `.env.local` first, then `.env` as a fallback, without
overwriting environment variables already supplied by the host.

## Environment configuration

`src/config/env.config.ts` is the single entry point for environment settings.
Import `envConfig` directly; no config service injection or config module is needed.
This file loads `.env.local` and `.env` once through `dotenv`, then exports a
plain object that maps environment variable names to settings. It only applies
defaults and basic number/boolean conversion; it has no DTO or env validation.
Other application files do not read env directly.

```typescript
import { Injectable } from '@nestjs/common';
import { envConfig } from './config/env.config.js';

@Injectable()
export class ExampleService {
  getPort(): number {
    return envConfig.port;
  }
}
```

Use `envConfig.database`, `envConfig.jwt`, `envConfig.cloudwatch`,
`envConfig.swagger`, `envConfig.observe`, and `envConfig.requestLog` for grouped
settings. Values are captured when the module is imported. To rename an env key,
change its mapping here without changing the consuming services/controllers.
Document sample values in `.env.example`; put actual local values in `.env.local`.
Tests mock `dotenv` and use explicit environment values, so they never read real
local configuration files. `PORT` defaults to 3000 and `NODE_ENV` to development.
Configuration errors are handled by the consuming library or operation rather
than by a separate env validator.

```bash
$ npm install
```

## Compile and run the project

```bash
# development
$ npm run start

# watch mode
$ npm run start:dev

# production mode
$ npm run start:prod
```

## Bootstrap and Swagger

`src/main.ts` contains `bootstrap()`, which creates the app, enables shutdown
hooks, configures Swagger, and starts the HTTP server. The `src/bootstrap/`
directory holds application startup configuration. Its `swagger.ts` configures
the API documentation and interactive API testing page, reading all settings
through `envConfig`.

- Swagger UI: `http://localhost:3000/docs`
- OpenAPI JSON: `http://localhost:3000/docs/json`
- `SWAGGER_ENABLED`: `true` or `false`; defaults to enabled outside production
  when omitted. The example and local environment files explicitly enable it.
- `SWAGGER_PATH`: relative path without leading/trailing slashes; defaults to `docs`.
- `SWAGGER_TITLE`: defaults to `Nihongo API`.
- `SWAGGER_VERSION`: defaults to `1.0.0`.

Set `SWAGGER_ENABLED=false` to disable both UI and JSON routes. Adjust the URLs
above if you change `PORT` or `SWAGGER_PATH`.

## Health check

After starting the application, call `GET http://localhost:3000/health` (or the
port configured in `PORT`). A running backend returns HTTP 200:

```json
{ "status": "ok", "uptime": 12.34, "timestamp": "2026-11-19T00:00:00.000Z" }
```

This endpoint checks application liveness only; it does not check database or
external service connectivity. `uptime` is the process uptime in seconds.

## Cloudflare R2 storage

`src/infrastructure/storage/` configures Cloudflare R2 through its S3-compatible API,
using `envConfig.r2` and the AWS SDK S3 client. It is imported by `AppModule`. See
[R2 configuration](./src/infrastructure/storage/README.md) for credentials, bucket settings,
startup checks and how feature modules access the client.

## HTTP exception handling

`src/common/filters/http-exception.filter.ts` is registered globally with
`APP_FILTER` in `AppModule`. Failed HTTP requests return exactly `code`, `message`,
`details`, and `requestId`. The status remains in the HTTP response status.
`requestId` matches the `X-Request-Id` header and the access log's `request_id`.
Responses omit the request path. Unmatched
routes use a fixed `Not Found` message without echoing the URL.

HTTP client errors retain their status and string messages. Validation message
arrays are returned as `details`, with a generic HTTP reason phrase in `message`.
Explicit client error `details` accept an array of public strings; other shapes
are discarded. Without details, the response contains `details: []`.
Unexpected errors return 500. All 5xx responses use a generic HTTP reason phrase
and empty details. The filter logs only `method` and `status`;
it does not log paths, request IDs, error codes, stacks, messages, or causes.
Malformed JSON remains a 400 with a fixed `Bad Request` message.

This filter covers errors propagated through the HTTP request pipeline,
including awaited service calls. Event listeners, background jobs, unawaited
promises, and startup errors need handling in their own execution contexts.

### Shared error codes

Declare stable error codes in `src/common/errors/error-code.ts`. Application code
should import `ErrorCode` instead of repeating error-code strings. For example:

```typescript
import { NotFoundException } from '@nestjs/common';
import { ErrorCode } from './common/errors/error-code.js';

throw new NotFoundException('User not found', {
  errorCode: ErrorCode.USER_NOT_FOUND,
});
// Also supported: new NotFoundException({ code: ErrorCode.USER_NOT_FOUND, message: 'User not found' })
```

The filter returns `code: "USER_NOT_FOUND"` with HTTP 404. It first checks Nest's
`errorCode` exception option, then the response body's `code`. Only values from
`ErrorCode` are accepted. Missing or unregistered codes fall back to the shared
HTTP-status mapping in the same file. Unknown exceptions use
`INTERNAL_SERVER_ERROR`; server error messages remain masked even with a custom
code. Clients should branch on `code` rather than on the display message.

## Request logging

`src/common/middleware/request-logging.middleware.ts` assigns `request_id`, returns
it in the `X-Request-Id` response header, and records each request once on finish
or disconnect. A valid incoming `X-Request-Id` (1–128 letters, digits, `.`, `_`,
`:`, or `-`) is reused; otherwise a UUID is generated. Error responses and request
logs include the same `request_id`; filter error logs contain only method and status.

`src/bootstrap/logging.ts` registers it before body parsing and Swagger, so 404s,
malformed JSON, and documentation requests are covered too. Request logs contain
timestamp, request ID, method, route template, status, duration in milliseconds, and whether
the connection was aborted (logged as status 499). Bodies, query strings, cookies,
and authorization headers are not included in request logs. The `path` field uses
the route template at completion, excluding parameter values and router mount
values. Missing or unsupported route metadata uses `[unmatched]`, including
requests rejected before routing. Raw request URLs are never used as a fallback.

`RequestLogService` writes JSON lines to the console and to daily UTC files such as
`logs/requests-2026-11-19.jsonl`. Set `REQUEST_LOG_DIR` through environment config
to change the directory. Writes are queued asynchronously and flushed during
graceful shutdown; disk write failures use a fixed log message without the original
error, stack, cause, or directory, and do not fail HTTP requests.
The default `logs/` directory is ignored by Git. File retention/cleanup is managed
by the deployment environment.

## PostgreSQL and Drizzle

The database setup lives in `src/infrastructure/database/`:

```text
database/
  database.module.ts       # Async Drizzle registration and pool configuration
  database.service.ts      # Startup connectivity check and readiness query
  database.types.ts        # Shared typed Database
  relations.ts             # Relational query definitions
  schema/index.ts          # Export table schemas
  schema/users.schema.ts   # User accounts
  schema/refresh-tokens.schema.ts # Refresh token sessions
```

Set `DATABASE_URL` in `.env.local` to your PostgreSQL connection string, including
the database name. The example URL is a local placeholder; create the database
and set your actual credentials before starting the backend. All application
database settings are read through `envConfig.database`.

- `DATABASE_POOL_MAX=10`: maximum connections per application instance.
- `DATABASE_CONNECT_TIMEOUT_MS=5000`: connection acquisition timeout.
- `DATABASE_IDLE_TIMEOUT_MS=30000`: idle pool connection timeout.
- `DATABASE_QUERY_TIMEOUT_MS=10000`: query and PostgreSQL statement timeout.

Supply positive integers for numeric settings. Use the connection URL's SSL
parameters when the database provider requires TLS. SQL parameter logging is
not enabled. `DatabaseService` executes `SELECT 1` during startup; the app fails
startup if PostgreSQL cannot be reached. Drizzle closes the pool on application
shutdown. Startup failures after app creation also close the application.

`GET /health` checks liveness. `GET /health/ready` executes `SELECT 1` and returns
200 when successful, or 503 with `code: "DATABASE_UNAVAILABLE"` when unavailable.
Unit tests mock database dependencies; repository integration tests must use an
isolated test database when checking actual queries and transactions.

Inject the database into future providers with `@InjectDrizzle()` from
`@nestjs/drizzle` and the `Database` type from `database.types.ts`. Table
definitions include `users` and `refreshTokens`, with a one-to-many relation
configured through `defineRelations`.

`users` stores UUID identifiers, email, password hash and creation/update times.
The unique email index ignores letter case. `updatedAt` is refreshed by Drizzle
updates; direct SQL updates must set it explicitly.

`refresh_tokens` stores a unique token hash, user reference, expiry, optional
revocation time and creation time. Store a hash of each refresh token rather
than its raw value. The foreign key cascades token deletion when a user is
deleted; indexes support user lookup and expired-token cleanup. Expiry must be
later than creation. Auth queries must still reject expired or revoked tokens.
This schema does not implement registration, login, rotation or cleanup jobs.

Drizzle Kit uses `drizzle.config.ts` at the repository root. It reads environment
values through `envConfig.database` from `src/config/env.config.ts`, with the same
precedence as the application: host environment, `.env.local`, then `.env`.
Only the config layer reads `process.env`; CLI scripts do not bootstrap Nest.
The CLI imports the same source `env.config.ts` directly; a build is not required.

```bash
npm run db:generate  # Generate SQL after adding/changing schema
npm run db:migrate   # Apply reviewed migrations to the configured database
npm run db:studio    # Open database browser
```

Commit generated files under `drizzle/`. Migrations run as an explicit command,
not automatically on backend startup. The initial `auth_users_refresh_tokens`
migration creates both auth tables; run `npm run db:migrate` to apply it.
ORM and Kit use matching v1 RC releases
as documented by the Nest integration; the lockfile records their exact versions.

## Direct CloudWatch logging

`src/infrastructure/cloudwatch/` contains `CloudwatchModule` and
`CloudwatchLogService`, following the database infrastructure layout. The app
sends request log JSON and filter server-error JSON directly using AWS SDK v3.
Filter error events contain only `method` and `status`. Existing console and
request-file logging remains available independently of CloudWatch delivery.

Configure these values in your untracked `.env.local`:

```dotenv
CLOUDWATCH_ENABLED=true
CLOUDWATCH_REGION=ap-southeast-1
CLOUDWATCH_LOG_GROUP=/nihongo/backend/dev
CLOUDWATCH_LOG_STREAM=local-dev
```

Use the exact name and Region of an existing log group. The service creates the
log stream if needed, but does not create log groups or change retention. Grant
the IAM identity `logs:CreateLogStream` and `logs:PutLogEvents` for the target
group's streams. See the [AWS PutLogEvents reference](https://docs.aws.amazon.com/AmazonCloudWatchLogs/latest/APIReference/API_PutLogEvents.html).

For local credentials, either configure an AWS profile (`AWS_PROFILE`) or set
`AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY` in `.env.local`. Temporary
credentials also need `AWS_SESSION_TOKEN`. Keep all keys out of source control.
If explicit keys are absent, the SDK uses its default credential provider chain.
Application settings and explicit credentials are accessed through
`envConfig`; feature code does not read environment variables directly.

CloudWatch defaults to disabled. When enabled, Region, group and stream are
required and validated without exposing their values in errors. Log messages
are queued without awaiting AWS in the HTTP pipeline and flushed every second.
The queue is capped at 1,000 events and 1 MiB (including AWS event overhead),
with a 256 KiB limit per event including overhead. Overflow drops new events
and emits a fixed local warning. Batches are sorted by timestamp and split at
24 hours; timestamps use enqueue time. Each SDK call has a 5-second abort signal,
up to three SDK attempts, and connection/request timeouts of 1/3 seconds.

Delivery is best effort: batches still failing after SDK retries, and events
rejected by AWS, are not requeued. Failures log only a fixed local message and
never include credentials, AWS responses, stacks or causes. Shutdown stops the
timer, drains buffered events, and destroys the SDK client. Abrupt termination
can lose buffered events; the local files are not a replay queue.

To verify delivery manually, start the backend with valid local configuration,
call `/health`, then open the configured log group and stream in CloudWatch.
Automated tests disable CloudWatch or mock its SDK and never send real logs.

## JWT utilities

`src/common/verifications/` contains `JwtSignService.signToken({ sub })` and
`JwtVerifyService.verifyToken(token)`. Import `VerificationsModule` in a consuming
module and inject the services. The module exports these services without adding
an authentication route or a guard.

JWT settings are read through `envConfig.jwt`:

- `JWT_SECRET`: required, at least 32 bytes; use a cryptographically random secret.
  `.env.example` leaves it blank; the untracked `.env.local` has its own secret.
- `JWT_EXPIRES_IN_SECONDS`: positive integer seconds, default 900 (15 minutes).
- `JWT_ISSUER`: default `nihongo-backend`.
- `JWT_AUDIENCE`: default `nihongo-client`.

Signing uses HS256 and only includes `sub` plus configured issuer, audience,
issued-at and expiration claims. Verification pins HS256 and checks signature,
issuer, audience, expiry, activation time and payload shape. It returns the
validated claims or throws 401 with `INVALID_TOKEN`/`TOKEN_EXPIRED`. Unexpected
internal errors propagate normally. Neither service logs tokens or secrets.
Verification alone does not check account status, revoke tokens or manage sessions.

Input and payload rules live in `common/verifications/dto/sign-jwt.dto.ts`,
`verify-jwt.dto.ts`, and `jwt-payload.dto.ts`. Services call the DTO parsers;
signature verification and JWT error handling stay in `JwtVerifyService`.
The payload DTO also provides the return type, so no duplicate JWT interface
is needed. Request log interfaces live in `common/logging/interfaces/log.interface.ts`;
CloudWatch queue interfaces live in `infrastructure/cloudwatch/interfaces/cloudwatch.interface.ts`.

## TOTP utilities

`VerificationsModule` also exports `TotpGenerateService` and `TotpVerifyService`,
using `otplib` 13.6.0:

```typescript
const otp = await totpGenerateService.generateCode(secret);
const valid = await totpVerifyService.verifyCode(otp, secret);
```

Both services use the current system time, HMAC-SHA1, six digits and 30-second
periods. Verification accepts the previous, current and next period (30 seconds
of tolerance in either direction). OTPs are strings so leading zeros survive.

Secrets must be Base32 encoding of 16–64 random bytes; surrounding whitespace and
letter case are normalized by the DTO. Use a unique random secret per account.
Invalid generation input throws a safe `TypeError`. Invalid verification input,
incorrect codes and codes outside the allowed window return `false`; unexpected
library/crypto failures propagate normally. The services do not log OTPs/secrets
or add any HTTP endpoints, environment variables or database tables.

Validation lives in `dto/generate-totp.dto.ts` and `dto/verify-totp.dto.ts` next to
the JWT DTOs. Tests use the public SHA-1 vectors from RFC 6238, reduced to six
digits, plus time boundaries and clock tolerance. Verification is stateless:
consumption/replay protection and attempt limits belong in the future auth flow.

## Run tests

Run `npm run typecheck` for TypeScript checks without emitting files. Vitest
disables Vite env-file loading and uses `test/setup.ts` to prevent Nest env-file
loading, provide synthetic configuration, and replace Observe with a test module.
The suite contains unit and integration tests. Existing isolated HTTP integration
tests use a small Nest application with test dependencies and do not require PostgreSQL.

```bash
# unit and integration tests
$ npm run test

# test coverage
$ npm run test:cov
```

## Deployment

When you're ready to deploy your NestJS application to production, there are some key steps you can take to ensure it runs as efficiently as possible. Check out the [deployment documentation](https://docs.nestjs.com/deployment) for more information.

If you are looking for a cloud-based platform to deploy your NestJS application, check out [Mau](https://mau.nestjs.com), our official platform for deploying NestJS applications on AWS. Mau makes deployment straightforward and fast, requiring just a few simple steps:

```bash
$ npm install -g @nestjs/mau
$ mau deploy
```

With Mau, you can deploy your application in just a few clicks, allowing you to focus on building features rather than managing infrastructure.

## Observability

In production applications, observability is essential for understanding how your system behaves, detecting issues early, and maintaining reliable performance.

[NestJS Observe](https://observe.nestjs.com) automatically instruments your NestJS application, giving you deep visibility into your system with minimal setup:

- **Distributed tracing:** Follow requests across services and understand how they flow through your system.
- **Waterfall analysis:** Visualize request execution and identify slow operations, bottlenecks, and unexpected delays.
- **Performance analysis:** Analyze application performance in real time and quickly pinpoint areas that need optimization.
- **Metrics:** Track key application and infrastructure metrics to understand system health and performance trends.
- **Logging:** Centralize and correlate logs with traces and other telemetry to make debugging easier.
- **Error tracking:** Detect errors quickly and investigate their root causes with the surrounding context.
- **SLA monitoring:** Track service-level objectives and identify when your application is approaching or exceeding defined thresholds.
- **Alarms and alerts:** Set up alerts for critical errors, performance degradation, SLA violations, and other anomalies so your team can react quickly.

## Resources

Check out a few resources that may come in handy when working with NestJS:

- Visit the [NestJS Documentation](https://docs.nestjs.com) to learn more about the framework.
- For questions and support, please visit our [Discord channel](https://discord.gg/G7Qnnhy).
- To dive deeper and get more hands-on experience, check out our official video [courses](https://courses.nestjs.com/).
- Deploy your application to AWS with the help of [NestJS Mau](https://mau.nestjs.com) in just a few clicks.
- Auto-instrument your application with [NestJS Observe](https://observe.nestjs.com). Distributed tracing, metrics, and logging made easy. Error tracking and performance monitoring for your NestJS applications.
- Visualize your application graph and interact with the NestJS application in real-time using [NestJS Devtools](https://devtools.nestjs.com).
- Need help with your project (part-time to full-time)? Check out our official [enterprise support](https://enterprise.nestjs.com).
- To stay in the loop and get updates, follow us on [X](https://x.com/nestframework) and [LinkedIn](https://linkedin.com/company/nestjs).
- Looking for a job, or have a job to offer? Check out our official [Jobs board](https://jobs.nestjs.com).

## Support

Nest is an MIT-licensed open source project. It can grow thanks to the sponsors and support by the amazing backers. If you'd like to join them, please [read more here](https://docs.nestjs.com/support).

## Stay in touch

- Author - [Kamil Myśliwiec](https://twitter.com/kammysliwiec)
- Website - [https://nestjs.com](https://nestjs.com/)
- Twitter - [@nestframework](https://twitter.com/nestframework)

## License

Nest is [MIT licensed](https://github.com/nestjs/nest/blob/master/LICENSE).

## Admin nội dung học tập — 2026-12-15

Đã triển khai Quiz + Từ vựng + Ngữ pháp trong một đợt: frontend form/xem trước,
API admin kiểm tra role JWT, phân trang SELECT ID trước JOIN, transaction và
expectedUpdatedAt. Xem [báo cáo triển khai và review](../docs/testing/ADMIN_LEARNING_REPORT.md).
Hai migration learning 20261214175736_absent_phil_sheldon và
20261214180602_tired_reptil mới được kiểm chứng trên PostgreSQL riêng, chưa áp
dụng database ứng dụng; cần migration và restart build mới trước khi sử dụng.

## Upload file sách — đã triển khai code 2026-12-15

Sản phẩm chọn URL hoặc file PDF/EPUB/ZIP tối đa 10 GiB. Multipart 32 MiB, 3 part
đồng thời, API xin lại URL part lỗi, pause/resume và chỉ gắn READY. Checkout giữ
snapshot file ID theo đơn. Tải sách bằng attachment stream 2 MiB/giây/request,
Range/206/416 và cookie HttpOnly sau xác minh JWT/PAID; không gom cả file vào RAM.
Xem [báo cáo và review](../docs/testing/BOOK_MULTIPART_REPORT.md). Migration mới
20261215010355_spotty_the_hand chỉ kiểm chứng trên PostgreSQL riêng; chưa áp dụng
vào database ứng dụng hoặc restart server ứng dụng. Không thêm package.

## Đã kích hoạt local multipart — 2026-12-15

Theo yêu cầu người dùng, đã áp dụng riêng migration 20261215010355_spotty_the_hand
vào database local nihongo trong transaction + ledger, build và restart backend
cổng 3000. Hai migration learning đã có ledger đúng hash, không chạy lại. Sản phẩm,
đơn và dòng đơn giữ nguyên. Health/ready, API sản phẩm, học tập và purchases đều
200; route multipart/download đã nạp và kiểm đúng JWT admin. Không tạo upload thử
hoặc thay CORS bucket. Ghi nhận “chưa áp dụng migration multipart” trước đây đã
được thay thế. Báo cáo: [Book multipart](../docs/testing/BOOK_MULTIPART_REPORT.md).

## Checkout sách 0đ — đã sửa và kích hoạt local 2026-12-15

Tổng đơn 0 được nhận miễn phí qua cùng conditional UPDATE ví như đơn có tiền:
`balance = balance - total WHERE balance >= total`; trừ 0 giữ nguyên số dư và làm
mới `updated_at`. Ledger chỉ ghi khoản dương. Đơn PAID, stock và snapshot vẫn atomic.
Frontend hiện Nhận miễn phí, chỉ link nạp ví khi thực sự thiếu tiền. Validator
response được tách trong feature market/schemas. Migration
20261215013528_tan_puppet_master đã áp dụng local; backend/frontend đã chạy lại.
Lần refactor luồng ví chưa chạy lại kiểm chứng tích hợp; xem [Free checkout report](../docs/testing/FREE_CHECKOUT_REPORT.md).
