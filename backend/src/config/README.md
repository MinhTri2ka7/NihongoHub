# Cấu hình backend

Nguồn đọc env duy nhất cho source là envConfig trong env.config.ts; dotenv đọc .env.local trước .env. Đọc [README backend](../../README.md) và [AGENTS](../../AGENTS.md). Không log hoặc trả env/config/secrets; .env.example chỉ dùng mẫu, env local bị Git ignore.

## Phạm vi

- nodeEnv/port/requestLog, database pool/timeouts, jwt, CloudWatch, Cloudflare R2, SQS, Swagger và Observe giữ contract hiện tại trong README backend và README infrastructure tương ứng.
- Market nạp ví dùng cấu hình QR `MARKET_PAYMENT_BANK`, `MARKET_PAYMENT_ACCOUNT`, `MARKET_PAYMENT_HOLDER`, `MARKET_PAYMENT_STORE`; backend chỉ dùng để tạo VietQR và đối chiếu account webhook, không nhận thông tin nhận tiền từ frontend. `SEPAY_WEBHOOK_SECRET` xác thực HMAC webhook; để trống cho app khởi động nhưng endpoint từ chối ghi có. `main.ts` giữ raw body chỉ để xác minh chữ ký. Local values thuộc `.env.local` bị ignore; chỉ dùng secret phù hợp ở môi trường deploy.
- email đọc/validate EMAIL_ENABLED, RESEND_API_KEY, EMAIL_FROM và RESEND_TIMEOUT_MS. Khi tắt, bỏ qua cấu hình Resend và không giữ API key trong envConfig.email.
- auth.emailVerificationKey đọc AUTH_EMAIL_VERIFICATION_KEY: cho phép trống khi AuthModule chưa tích hợp; nếu có phải là 64 hex/32 byte và khác JWT_SECRET. AuthVerificationTokenService dùng khóa này mã hóa AES-256-GCM và từ chối khởi tạo khi thiếu khóa. Không dùng chung khóa JWT hoặc đọc/sửa env thật trong test.
- auth.emailVerificationKeyId đọc AUTH_EMAIL_VERIFICATION_KEY_ID, mặc định v1; 1–32 ký tự chữ/số/gạch dưới/gạch ngang. auth.verificationTokenTtlSeconds đọc AUTH_VERIFICATION_TOKEN_TTL_SECONDS, mặc định 300; số nguyên thập phân 60–900 giây, không dấu/khoảng trắng/số thập phân. TTL này chỉ áp dụng token mã hóa, không thay period/tolerance TOTP. Hiện chỉ có một khóa hoạt động; đổi key/key ID khiến token cũ không dùng được.
- Boolean email phải true/false; khi bật cần hostname, port nguyên 1–65535, secure đúng định dạng, port465 dùng TLS, user/pass có giá trị, sender hợp lệ không CR/LF, timeout nguyên 1–120000ms. Lỗi cấu hình không in giá trị env.

Chi tiết contract và giới hạn tại [email README](../infrastructure/email/README.md). Cấu hình hợp lệ không chứng minh API key được Resend chấp nhận hoặc email đã vào hộp thư.

## Kiểm chứng

Chạy npm run typecheck, npm test, npm run lint, npm run format:check và npm run build trong backend. Test setup mock dotenv và env rõ ràng để không đọc env local. Test email config tại test/src/config/email.config.spec.ts bao phủ bật/tắt, sai port/TLS/sender/timeout/key và lỗi không echo giá trị.

Test auth config tại test/src/config/auth.config.spec.ts kiểm tra default, TTL biên, key ID, khóa sai/trùng JWT và lỗi không echo giá trị. Test setup đặt rõ cả key ID và TTL để không dùng cấu hình của máy chạy.

## Auth session and refresh cookie

`envConfig.auth` reads refresh idle/absolute lifetime, persistent cookie Secure setting and Origin allowlist. Defaults are 30 days idle and 90 days absolute. Local CORS defaults include frontend origin `http://localhost:3001`; backend API listens on port 3000. Cookie is HttpOnly, SameSite=Lax, Path=/auth; closing the browser does not clear it. The client uses a saved access JWT first and refreshes it through POST /auth/refresh when needed. Backend hashes the presented opaque token and verifies it against an unconsumed row in the existing `refresh_tokens` table before rotation; the body is never a refresh-token source.
