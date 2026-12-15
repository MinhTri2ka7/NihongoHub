# Authentication and authorization smoke report — 2026-12-12

## Scope

The audit used two fake, verified users in the marked test database and a test-only JWT secret. It did not contact Resend, AWS, or a shared Redis service. The OTP-send route was probed with Redis disabled to verify its dependency failure path; no email was sent.

## Results

- **27/27 boundary checks passed** across protected user, vocabulary, quiz, grammar, and progress routes: missing and malformed Bearer JWTs were rejected with HTTP 401.
- The current schema/controllers expose no role field or admin/role-specific API. Two synthetic users were used for ownership and cross-user isolation; role-based authorization scenarios do not exist in the active implementation and could not be seeded.
- Login with an unknown email and login with a wrong password both returned HTTP 401 with the same public message.
- `/auth/refresh` did not accept a token in the request body when its cookie was absent (401) and rejected an unapproved Origin (403). `/auth/logout` with allowed Origin and no cookie returned 204 idempotently.
- Two simultaneous refresh requests using one cookie produced one 200 and one 401; replay invalidated the session family, and the access JWT from the winning response then returned 401.
- Owner could read their private custom quiz. A second user received 404 for both that quiz and an owner-only vocabulary quiz.
- `/users/me` ignored a supplied `userId` query parameter and returned the authenticated user's own profile.
- Progress rejected invalid UUID/count inputs with HTTP 400. A client-generated idempotency ID was isolated per user.
- `POST /auth/register` returned an encrypted verification token without creating a user. Invalid OTP returned 401. `POST /auth/register/send-code` returned 503 because Redis was deliberately disabled; the Resend service was also disabled, so no message was sent.
- Source audit found no login-attempt or OTP-entry rate limiter. OTP send has a Redis cooldown per verification token. Do not treat the cooldown as protection against password guessing or repeated OTP verification.

## Unverified controls

Real Redis TTL, atomic `SET NX`, OTP replay across multiple app instances, and behavior under Redis outage/recovery were not exercised because no dedicated Redis instance was provisioned. The rate-limit absence is a code/configuration finding; no external credential stuffing or email delivery test was performed. This is a local smoke audit, not a full penetration test.
