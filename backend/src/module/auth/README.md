# Auth — đăng ký, đăng nhập, reset và refresh token rotation

## Admin role trong access JWT — đã triển khai 2026-12-14

JWT cấp mới chứa sub và role user/admin. Create session đọc role khi khóa user;
refresh đọc role hiện tại từ database. AuthGuard gắn userId/role từ payload đã
verify; token cũ thiếu role được coi là user. RolesGuard và @Roles('admin') bảo vệ
API admin, không query database mỗi request. Đổi role không thu hồi JWT cũ trước
hạn. Đăng ký luôn dùng default user, không nhận role từ client. Profile trả role.
Thiết kế và kiểm chứng tại [Admin Market](../market/admin/README.md).

## Chuyển access JWT sang xác thực stateless — đã duyệt 2026-12-14

### Mục tiêu và hiện trạng

Access JWT hiện chứa `sub` và `sid`. `AuthGuard` xác minh JWT, sau đó truy vấn
`refresh_tokens` ở mỗi request để biết session còn hoạt động hay không. Thay đổi
này bỏ truy vấn đó: guard chỉ xác minh chữ ký, hạn, issuer, audience và subject.
Refresh token vẫn opaque, chỉ nằm trong HttpOnly cookie, được hash, lưu, xoay vòng
và thu hồi trong PostgreSQL như trước.

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant Client as Frontend
    participant Guard as AuthGuard
    participant Verify as JwtVerifyService
    participant API as Protected API
    User->>Client: Gọi chức năng cần đăng nhập
    Client->>Guard: Authorization: Bearer access JWT
    Guard->>Verify: Xác minh chữ ký, hạn, issuer, audience, sub
    alt JWT hợp lệ
        Verify-->>Guard: Payload đã xác minh
        Guard->>API: Gắn userId, không truy vấn PostgreSQL
        API-->>Client: Kết quả
    else Thiếu, sai chữ ký hoặc hết hạn
        Verify-->>Guard: Unauthorized
        Guard-->>Client: HTTP 401
    end
```

### Triển khai, phạm vi và hệ quả

- Xóa `sid` khỏi access JWT và bỏ `AuthSessionService.isSessionActive` cùng
  truy vấn `AuthRepository.isSessionActive` khỏi guard. Refresh session vẫn dùng
  `sessionId` nội bộ để rotation/revoke; không thay đổi schema refresh token.
- Login, xác minh đăng ký và refresh vẫn phát access JWT mới. Access JWT chỉ cần
  `sub` cộng các claim chuẩn do JWT service ký.
- Reset dùng token opaque AES-GCM, OTP/TOTP và Redis tiêu thụ `jti`/fingerprint
  secret bằng TTL như verify email; token bị replay sẽ bị từ chối. Không thêm
  cột schema. Login và reset cùng khóa row user; khi tạo session, repository so
  password hash đã được login xác minh với hash hiện tại để chặn race mật khẩu cũ.
- Đổi lại, logout hoặc reset mật khẩu không thu hồi access JWT đã phát hành ngay
  lập tức; JWT cũ còn dùng được đến khi hết hạn theo `JWT_EXPIRES_IN_SECONDS`
  (mặc định 900 giây). Sau đó client không lấy được access JWT mới nếu refresh
  token đã bị revoke.
- File dự kiến: `auth.guard.ts`, `auth-session.service.ts`,
  `auth.repository.ts`, JWT DTO/signing service, kiểu request auth ở controller,
  test auth tương ứng và README này. Không thay đổi frontend API contract hoặc
  thêm dependency/ENV.
- Kiểm thử: JWT có chữ ký/claim hợp lệ qua guard mà không gọi DB; chữ ký sai,
  token hết hạn hoặc claim sai bị từ chối; logout/reset không cấp refresh mới;
  access JWT cũ được chấp nhận đến hạn hết token. Chạy typecheck, test, lint,
  format check và build backend.

### Hoàn thiện reset mật khẩu

Luồng reset gồm `request`, `send-code` và `confirm` dùng Redis chống replay có
TTL theo hạn token giống verify email; không cần migration database. OTP đúng
một lần mới cho phép cập nhật password hash và thu hồi refresh session.

## Reset mật khẩu — đã triển khai 2026-12-14

Phạm vi gồm API backend và giao diện reset hiện có. Không thêm dependency hoặc
ENV mới. Frontend giữ verification token trong bộ nhớ tab; backend mã hóa token
AES-GCM hiện có, gửi OTP TOTP qua EmailService/Resend và chỉ giữ cooldown, số
lần thử cùng dấu chống replay trong Redis.

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant Web as Frontend
    participant API as Auth API
    participant Auth as AuthService
    participant DB as PostgreSQL
    participant Redis
    participant Mail as EmailService/Resend
    User->>Web: Nhập email
    Web->>API: POST /auth/password-reset/request
    API->>Auth: Tạo phiên reset
    Auth->>DB: Tìm user
    Auth->>Auth: Mã hóa token reset có TTL
    Auth-->>Web: Token opaque và thời hạn, phản hồi chung
    Web->>Web: Lưu token trong bộ nhớ, mở màn hình reset
    Web->>API: POST /auth/password-reset/send-code
    API->>Auth: Gửi hoặc thử gửi OTP
    Auth->>Redis: Kiểm tra cooldown theo email và jti
    Auth->>Mail: Gửi OTP nếu tài khoản hợp lệ
    API-->>Web: Kết quả chung, không tiết lộ tài khoản
    User->>Web: Nhập OTP và mật khẩu mới
    Web->>API: POST /auth/password-reset/confirm
    Auth->>Auth: Kiểm tra purpose, TTL, số lần thử và TOTP
    Auth->>Redis: Tiêu thụ jti và fingerprint secret bằng NX/PX
    Auth->>DB: Conditional update mật khẩu/version, thu hồi mọi phiên
    alt DB commit thành công
        API-->>Web: HTTP 204
        Web-->>User: Báo thành công, yêu cầu đăng nhập lại
    else Token cũ, replay hoặc lỗi dữ liệu
        API-->>Web: Lỗi an toàn; không cấp session
    end
```

### Contract và phạm vi file

- `POST /auth/password-reset/request` nhận email, trả `verificationToken` và
  `expiresIn` cùng schema cho email có/không có user. Email không tồn tại dùng
  user ID ngẫu nhiên nằm trong token mã hóa; không thể cập nhật user thật.
- `POST /auth/password-reset/send-code` nhận đúng verification token. Cooldown
  30 giây theo fingerprint email nên token mới không vượt cooldown. API trả
  `204` chung; gửi Resend chạy nền có theo dõi đến lúc kết thúc/ứng dụng dừng,
  provider error không phân biệt email có tài khoản hay không và xóa cooldown.
  Frontend gọi sau khi mở trang reset và có nút gửi lại sau cooldown.
- `POST /auth/password-reset/confirm` nhận token, OTP và mật khẩu mới. Không
  nhận email/userId/secret từ client; khi thành công trả `204`, không tự đăng
  nhập.
- Reset không đổi schema `users`; repository cập nhật password hash và revoke
  toàn bộ refresh session trong cùng transaction. Theo cơ chế stateless hiện tại,
  access JWT đã phát hành vẫn dùng được đến khi hết hạn; refresh bị thu hồi nên
  không thể cấp access JWT mới.
- Redis đếm OTP sai bằng Lua `INCR` nguyên tử, gắn TTL theo hạn token; sau 5 lần
  sai, token bị khóa đến khi hết hạn. Cooldown resend là 30 giây. Đây là policy
  nội bộ, không thêm ENV.
- Backend: DTO reset mới, AuthService/Controller/Repository, RedisService,
  user schema/migration, tests và README auth. Frontend: service/controller,
  reset screen (gửi tự động khi vào trang, trạng thái gửi/lỗi, nút gửi lại với
  đếm ngược), copy trung tính và tests/README auth.

### Kiểm chứng và tiêu chí hoàn thành

Chạy backend `npm run typecheck`, `npm test`, `npm run lint`,
`npm run format:check`, `npm run build`; frontend `npm run typecheck`,
`npm test`, `npm run lint`, `npm run build`. Test kiểm tra email có/không có
tài khoản không bị phân biệt qua response, OTP sai/hết hạn/đủ 5 lần, gửi lại,
replay đồng thời, Redis lỗi, token credential version cũ, cập nhật mật khẩu và
thu hồi mọi phiên cùng transaction. Tạo migration nhưng chỉ chạy migration khi
được yêu cầu riêng.

## HTTP contract tests — added 2026-12-12

`test/src/module/auth/auth.integration.spec.ts` covers the live controller routes
with fake auth/session services: registration, async code-send response, OTP verify,
login, refresh cookie and Origin checks. `auth-logout.spec.ts` covers logout cookie
clearing and error paths. Service tests separately exercise OTP/replay/TTL and refresh
rotation rules; PostgreSQL/Redis race behavior still requires isolated disposable
services and is not proven by the mock suite.

## Bổ sung logout thực tế — yêu cầu trực tiếp 2026-12-08

Triển khai POST /auth/logout, không body/JWT bắt buộc; dùng cookie refresh và
Origin allowlist giống refresh. Controller kiểm tra Origin, gọi SessionService,
xóa cookie đúng Path=/auth trong finally và trả 204 sau thành công; lỗi hạ tầng
vẫn chuyển global filter, không giả thành công. Service validate token opaque,
hash rồi gọi repository thu hồi toàn bộ family kể cả token cũ đã rotation.
Cookie thiếu/hỏng/không tồn tại là idempotent 204. Origin sai trả 403 FORBIDDEN
và không clear cookie. Logout chỉ phiên hiện tại, không mọi thiết bị.

File sửa: auth.controller.ts, auth-session.service.ts, auth.repository.ts;
test mới đối xứng test/src/module/auth/auth-logout.spec.ts. Repository logout và
rotation cùng lấy advisory transaction lock theo sessionId trước update/insert,
ngăn token kế nhiệm lọt qua khi refresh chạy đồng thời. Không migration/dependency.
Kiểm chứng typecheck/test/lint/format/build, test service/controller và DB thật
về token cũ, thiết bị khác, race rotation, lỗi DB và cookie/Origin.

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant UI as Giao diện học
    participant C as AuthController
    participant S as AuthSessionService
    participant R as AuthRepository
    participant DB as PostgreSQL
    U->>UI: Nhấn Đăng xuất
    UI->>UI: Xóa access và hồ sơ cục bộ
    UI->>C: POST /auth/logout bằng cookie
    C->>C: Kiểm tra Origin
    C->>S: Thu hồi refresh cookie nếu có
    S->>R: Thu hồi family theo hash
    R->>DB: Transaction lock family và revoke các token
    alt Thành công hoặc không có phiên
        DB-->>R: Hoàn tất
        C-->>UI: 204, xóa cookie, no-store
        UI-->>U: Trang đăng nhập
    else Lỗi hạ tầng
        DB-->>R: Lỗi
        C-->>UI: Lỗi an toàn, vẫn xóa cookie
        UI-->>U: Báo chưa xác nhận thu hồi và cho thử lại
    end
```

## Trạng thái và cách đọc

Ngày 2026-11-27: nền tảng Argon2id, verification token, Redis, đăng ký/xác minh email, login, JWT access và refresh rotation đã được triển khai. Access JWT chỉ được trả cho client để lưu localStorage; backend không lưu JWT. Hash refresh token lưu trong bảng `refresh_tokens` hiện có. Migration mở rộng bảng này và thêm trạng thái xác minh email được tạo nhưng chưa áp dụng database.

AI phải đọc lại README này trước mỗi task auth, cùng [hướng dẫn backend](../../../AGENTS.md), [tài liệu backend](../../../../docs/backend/README.md) và [quy tắc AI chung](../../../../docs/ai-rules/README.md).

Transport hiện tại là Resend SDK; đã thay Resend theo yêu cầu ngày 2026-12-12 và giữ nguyên contract EmailService, thư mục và các template. Auth gọi EmailService; đăng ký chỉ tạo phiên và trả token nhanh. Màn hình xác minh gọi `POST /auth/register/send-code` riêng để gửi OTP, không chặn chuyển trang. Không gửi email thật trong test.

## Thiết kế đã duyệt — gửi OTP nền sau khi chuyển màn hình

`POST /auth/register` kiểm tra email, hash mật khẩu, sinh secret TOTP và mã hóa thông tin vào verification token; không gọi Resend. Frontend lưu token trong bộ nhớ rồi chuyển ngay đến màn hình xác minh. Màn hình đó tự gọi `POST /auth/register/send-code` với token; API xác thực token/purpose, áp dụng cooldown Redis theo jti, sinh OTP tại thời điểm gửi và gọi EmailService. Lỗi gửi hiển thị ở màn hình xác minh cùng nút thử lại; form nhập OTP vẫn dùng được.

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant F as Frontend
    participant A as Backend Auth
    participant R as Redis
    participant M as EmailService
    U->>F: Gửi đăng ký
    F->>A: POST /auth/register
    A->>A: Kiểm tra email, hash mật khẩu, tạo secret và token
    A-->>F: Token xác minh và thời hạn
    F-->>U: Chuyển ngay đến màn hình xác minh
    F->>A: POST /auth/register/send-code ở nền
    A->>A: Xác thực token đăng ký
    A->>R: Đặt cooldown gửi theo jti
    A->>A: Sinh OTP tại thời điểm gửi
    A->>M: Gửi email OTP
    alt Gửi thành công
        M-->>A: Đã nhận yêu cầu gửi
        A-->>F: HTTP 204
    else Gửi lỗi hoặc timeout
        M-->>A: Lỗi gửi
        A->>R: Xóa cooldown theo jti
        A-->>F: HTTP 503 để hiện nút thử lại
    end
    U->>F: Nhập OTP
    F->>A: POST /auth/register/verify
    A->>A: Verify TOTP trong cửa sổ còn hạn token
    A->>R: Tiêu thụ jti với TTL còn lại
    A-->>F: Access JWT và cookie refresh
```

OTP được tạo lúc yêu cầu gửi bắt đầu, thay vì lúc đăng ký, để độ trễ Resend API không làm mã hết hạn trước khi đến. Xác minh cho phép mã từ thời điểm phát hành token trở về sau, tối đa trong TTL token, không chấp nhận mã tương lai. `send-code` chỉ nhận token opaque; cooldown Redis giảm gửi lặp và được xóa khi EmailService báo lỗi để có thể thử gửi lại. Khi OTP đúng, backend lần lượt đặt `auth:otp:used:<jti>` và `auth:otp:verified-secret:<sha256(secret)>` bằng `SET NX PX`, với TTL hiệu lực còn lại; secret thô không được lưu trong Redis.

## Bổ sung policy đăng ký và đánh dấu secret OTP đã xác minh

Mật khẩu đăng ký mới phải dài ít nhất 8 ký tự Unicode và không quá 1024 byte UTF-8; không trim hoặc normalize mật khẩu. Đăng nhập vẫn cho phép mật khẩu ngắn hơn để không khóa tài khoản cũ.

Nếu `EmailService` báo gửi OTP thất bại, xóa cooldown `auth:otp:send:<jti>` để người học thử lại ngay. Nếu trạng thái gửi không chắc chắn, lần gửi lặp có thể nhận email trùng; email provider phải chịu trách nhiệm xử lý kết quả gửi của nó.

Khi OTP hợp lệ, backend ghi dấu đã dùng cho `jti`, sau đó fingerprint SHA-256 của TOTP secret vào Redis. Mỗi key dùng `SET NX PX` atomic với TTL bằng thời gian còn lại của verification token; secret thô không được lưu. Nếu một trong hai dấu đã tồn tại, từ chối xác minh lại. Redis lỗi thì fail closed, không tạo tài khoản; nếu bước ghi thứ hai lỗi, token đã bị tiêu thụ và người dùng cần bắt đầu phiên xác minh mới.

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant Client as Frontend
    participant API as AuthController
    participant Auth as AuthService
    participant Redis as Redis
    participant DB as PostgreSQL
    User->>Client: Gửi mật khẩu dài tối thiểu 8 ký tự
    Client->>API: POST /auth/register
    API->>Auth: Validate và hash mật khẩu
    Auth-->>Client: Verification token
    Client->>API: POST /auth/register/send-code
    API->>Auth: Gửi OTP qua EmailService
    alt Email gửi thành công
        Auth->>Redis: Giữ cooldown theo jti
    else Email provider báo lỗi
        Auth->>Redis: Xóa cooldown theo jti
        Auth-->>Client: Lỗi gửi, cho phép thử lại
    end
    User->>Client: Nhập OTP
    Client->>API: POST /auth/register/verify
    API->>Auth: Kiểm tra OTP và TTL token
    Auth->>Redis: SET NX PX dấu jti
    alt jti mới
        Auth->>Redis: SET NX PX fingerprint secret
        alt Fingerprint mới
            Auth->>DB: Tạo user và session
            API-->>Client: Xác minh thành công
        else Secret đã được xác minh
            Auth-->>Client: Từ chối xác minh lại
        end
    else jti đã dùng hoặc Redis lỗi
        Auth-->>Client: Từ chối, không tạo user
    end
```

## Kế hoạch triển khai — chờ duyệt từng task

1. Nền tảng mật khẩu Argon2id và verification token mã hóa.
2. Redis chống replay, giới hạn thử/gửi lại và policy TOTP gửi email (được gộp vào task đăng ký/xác minh đã duyệt).
3. Schema/repository credential version, session và refresh token rotation; chỉ tạo migration sau khi được duyệt, không chạy trên database thật.
4. Đăng ký/xác minh email, gửi mã qua EmailService/Resend, login và cấp JWT đã triển khai ngày 2026-11-27; refresh rotation nằm trong task kế tiếp.
5. Refresh/logout, cookie, Origin/CSRF và CORS; access JWT stateless đã được cập nhật.
6. Reset mật khẩu, thu hồi mọi phiên và credential version — đã triển khai 2026-12-14; module user đổi mật khẩu vẫn là interface riêng.

Mỗi task có test và tài liệu riêng, chỉ triển khai task cụ thể sau phê duyệt.

### Task 1 — đã duyệt, triển khai và kiểm chứng

- Mục tiêu: hash/verify Argon2id và mã hóa/giải mã verification token bằng AES-256-GCM của Node.js crypto. Xác thực tag, version, key ID, purpose, cấu trúc payload và hạn do server đặt trước khi dùng dữ liệu.
- Dependency mới duy nhất: `argon2@0.45.2`, cài bằng `npm install --save-exact argon2@0.45.2` trong backend. Metadata hỗ trợ Node >=16.17, phù hợp Node 24; native addon cần kiểm tra cài đặt trên Windows và CI Linux. Các dependency hiện có chưa cung cấp Argon2id.
- Tạo `src/module/auth/auth.module.ts`, `auth-password.service.ts`, `auth-verification-token.service.ts` và `dto/verification-token.dto.ts`; module export các service nội bộ để task tiếp theo dùng, chưa nối route hoặc import vào AppModule.
- Test mới đối xứng tại `test/src/module/auth/auth-password.service.spec.ts`, `auth-verification-token.service.spec.ts`; kiểm tra config bổ sung tại `test/src/config/auth.config.spec.ts`.
- Sửa `src/config/env.config.ts`, `src/config/README.md`, `.env.example`, `package.json`, lockfile và README auth. Dùng khóa AUTH_EMAIL_VERIFICATION_KEY đã có, thêm key ID và TTL token (đề xuất 300 giây), không đọc/sửa env thật. Chưa đổi period/tolerance của common TOTP trong task này.
- Test hash/verify thật, không trim mật khẩu, token round-trip, ciphertext/tag/nonce bị sửa, sai purpose/key/version, payload không hợp lệ, hết hạn và lỗi không lộ dữ liệu. Argon2id đề xuất memoryCost 65536 KiB, timeCost 3, parallelism 1, salt ngẫu nhiên cho mỗi hash.
- Kiểm chứng: `npm audit`, `npm run typecheck`, `npm test`, `npm run lint`, `npm run format:check`, `npm run build`. Hoàn thành khi các service được kiểm thử và tất cả check đạt; chưa tuyên bố có API auth hoạt động.

Contract đã triển khai:

- `AuthPasswordService.hashPassword(password)` yêu cầu tối thiểu 8 ký tự Unicode và tối đa 1024 byte UTF-8, không trim/normalize, rồi trả Argon2id PHC hash với salt riêng. `verifyPassword(hash, password)` vẫn cho phép kiểm tra credential cũ ngắn hơn để không khóa tài khoản đã tồn tại. Hash hỏng/lỗi native trả lỗi nội bộ an toàn, không coi là mật khẩu sai và không đính kèm raw cause.
- `AuthVerificationTokenService.issueToken({ purpose, user, secret })` trả `{ verificationToken, expiresIn }`. Service tự tạo version 1, UUID jti, iat và exp (giây), không nhận thời gian/jti từ caller. Register user chỉ chứa email đã chuẩn hóa/passwordHash; reset user chỉ chứa userId/email. Không nhận raw password hoặc field thừa.
- `readToken(token, expectedPurpose)` trả VerificationTokenDto nội bộ sau xác thực GCM và validate. Secret dùng validation Base32 hiện có trong common, không thay đổi common TOTP. Token chỉ mang phiên xác minh; AuthService vẫn phải xác minh OTP và tiêu thụ jti trong Redis trước nghiệp vụ.
- Envelope `v1.<keyId>.<nonce>.<ciphertext>.<tag>` dùng base64url canonical, nonce 12 byte, tag 16 byte; AAD gắn namespace/version/key ID. Giới hạn token 8192 ký tự/ciphertext 4096 byte. Chỉ parse plaintext sau GCM final thành công. Sai token trả `401 INVALID_TOKEN`, token hết hạn trả `410 TOKEN_EXPIRED`, không đưa payload/credential vào lỗi.
- Cấu hình chỉ chấp nhận key ID hiện tại; thay key/key ID sẽ vô hiệu token cũ, chưa có keyring nhiều khóa. Không có fallback sang khóa JWT. Khóa được phép trống khi module chưa tích hợp; khởi tạo AuthVerificationTokenService thiếu khóa sẽ thất bại an toàn.

Kiểm chứng ngày 2026-11-25 trên Node.js 24/Windows: 68 test mới, toàn backend 337 test/28 file đạt; typecheck, lint, format:check và build đạt; npm audit gồm dev dependency báo 0 lỗ hổng. Native Argon2 hash/verify đã chạy thật; cấu hình và email được mock, không đọc env local hoặc gửi Resend API. Chưa xác minh native addon trên CI Linux, chưa có API, Redis hoặc database integration cho auth. Các README backend/config/email và test/setup.ts được đồng bộ với config mới.

```mermaid
sequenceDiagram
    participant A as Auth caller
    participant P as Password service
    participant V as Verification token service
    participant C as Node crypto
    A->>P: Hash hoặc verify mật khẩu
    P-->>A: Hash Argon2id hoặc kết quả verify
    A->>V: Mã hóa payload do server tạo
    V->>C: AES-256-GCM với nonce mới
    C-->>V: Ciphertext và authentication tag
    V-->>A: Verification token opaque
    A->>V: Giải mã token và kiểm tra purpose
    V->>C: Xác thực tag và giải mã
    alt Tag, payload, purpose và thời hạn hợp lệ
        V-->>A: Payload nội bộ đã validate
    else Token sai hoặc hết hạn
        V-->>A: Lỗi an toàn, không trả payload
    end
```

## Yêu cầu đã chốt

- Mật khẩu lưu dưới dạng Argon2id hash. Login dùng `verify(hash, password)`, không hash mới rồi so sánh chuỗi.
- TOTP hiện có gửi qua Resend Resend API dùng cho đăng ký và quên mật khẩu; không phải bước Authenticator thứ hai khi login.
- **Không lưu TOTP secret hoặc phiên OTP trong database.** Backend mã hóa secret cùng thông tin user thành `verificationToken`, gửi frontend; frontend giữ token như chuỗi opaque rồi gửi lại cùng OTP.
- Backend giải mã có xác thực để lấy secret và danh tính bên trong token. Không chọn user từ `userId`, email, secret hoặc payload định danh gửi riêng ở bước verify.
- Khi OTP đúng, đánh dấu token đã dùng trong Redis với TTL bằng thời gian hiệu lực còn lại; chỉ request giành quyền tiêu thụ token atomic thành công mới được tiếp tục ghi database hoặc cấp JWT.
- Tái sử dụng TOTP/JWT trong `common/verifications`. Xác minh đăng ký thành công tạo user rồi cấp JWT; login đúng cấp JWT. Reset xong yêu cầu đăng nhập lại.
- Khi đăng ký được xác minh hoặc login thành công, cấp cặp access JWT và refresh token. Mỗi lần refresh hợp lệ thay refresh token cũ bằng token mới; nghiệp vụ phiên thuộc auth, không đưa vào common JWT.
- Access JWT do client lưu trong `localStorage` và gửi qua `Authorization: Bearer <accessToken>`. Backend chỉ ký/trả access JWT, không ghi JWT vào PostgreSQL. Refresh token chỉ truyền bằng cookie `HttpOnly`; database chỉ lưu hash của refresh token trong bảng `refresh_tokens` hiện có.
- Logout thu hồi family ở backend, xóa cookie refresh token và xóa access JWT/cache riêng tư ở frontend.

## 1. Hiện trạng

- `users` có `id`, `email`, `passwordHash`, `emailVerifiedAt`, timestamp và unique index trên `lower(email)`; reset mật khẩu không thêm cột.
- `TotpGenerateService.generateCode(secret)` sinh mã 6 chữ số, SHA-1, chu kỳ 30 giây.
- `TotpVerifyService.verifyCode(otp, secret)` dùng thời gian server, chu kỳ 30 giây, tolerance 30 giây và trả boolean.
- `JwtSignService` ký access JWT với `sub`; backend trả JWT cho client và không lưu JWT vào database.
- Schema `refresh_tokens` có session/family, `absoluteExpiresAt`, `consumedAt` và `replacedById`; refresh token thô chỉ tồn tại trong cookie HttpOnly, PostgreSQL chỉ lưu hash.
- Đã tích hợp Argon2id, verification token mã hóa, Redis chống dùng lại verification, email OTP, đăng ký/xác minh, login, refresh rotation, cookie persistent, reset password, logout route, `/users/me` và AuthGuard.
- CSRF và kiểm thử HTTP qua browser thật vẫn cần hoàn thiện/xác minh trước production.

## 2. Tổ chức module và contract API

```text
src/module/auth/
├── README.md
├── auth.module.ts
├── auth.controller.ts
├── auth.service.ts
├── auth-session.service.ts
├── auth.repository.ts
├── dto/
│   ├── refresh-token.dto.ts
│   └── token-response.dto.ts
└── interfaces/
    ├── auth-service.interface.ts
    ├── auth-session-service.interface.ts
    └── auth-repository.interface.ts
```

Controller nhận DTO và gọi interface; session service quyết định policy; một repository giữ transaction. Chỉ tách `auth-session.repository.ts` khi truy vấn phiên đủ phức tạp để có trách nhiệm riêng. `common/verifications` chỉ ký/verify JWT, không quản lý family hoặc tự đọc database. Redis OTP blacklist độc lập với rotation refresh token trong PostgreSQL.

- Giữ `src/module/auth/`: controller, service, repository, `dto/`, `interfaces/` và README; chỉ tạo file có nhu cầu thực tế.
- Auth service sở hữu phát hành/giải mã token, chọn user từ token, policy thử/gửi lại và tiêu thụ qua interface Redis. Không tự ghép SQL.
- `auth-session.service.ts` sở hữu cấp cặp token, rotation, logout và phát hiện refresh token dùng lại; `auth.service.ts` gọi interface này sau khi xác thực user. Giữ trong cùng module auth, không tạo module JWT/session riêng khi chưa có nhu cầu.
- Repository truy vấn user, tạo user, quản lý phiên refresh và cập nhật mật khẩu/thu hồi phiên. Không có bảng phiên OTP, không lưu secret. Hash mật khẩu và gọi Resend API nằm ngoài transaction DB.
- Common sở hữu TOTP/JWT và tiện ích mật mã trung lập nếu cần tái sử dụng. Không sao chép thuật toán TOTP vào auth.
- Tái sử dụng EmailModule/EmailService, ResendEmailSender và template HBS ở `src/infrastructure/email/`; Redis ở `src/infrastructure/redis/`, export interface rõ ràng. Các adapter không chứa nghiệp vụ auth.

| Method và route đề xuất | Input | Output dự kiến |
| --- | --- | --- |
| `POST /auth/register` | email, password | verificationToken, thời hạn |
| `POST /auth/register/send-code` | verificationToken | HTTP 204; gửi OTP riêng, cooldown Redis 30 giây, lỗi Resend API là `503 AUTH_PROVIDER_UNAVAILABLE` |
| `POST /auth/register/verify` | verificationToken, otp | JSON access JWT, cookie refresh token sau khi tạo user/phiên thành công |
| `POST /auth/login` | email, password | JSON access JWT, cookie refresh token sau khi xác thực/lưu phiên thành công |
| `POST /auth/refresh` | Cookie refresh token, kiểm tra CSRF | JSON access JWT mới, thay cookie refresh token, token cũ bị tiêu thụ |
| `POST /auth/logout` | Cookie refresh token, kiểm tra CSRF | Thu hồi family, xóa cookie, `204` không body |
| `POST /auth/password-reset/request` | email | HTTP 202; verificationToken và thời hạn, cùng schema cho mọi email |
| `POST /auth/password-reset/send-code` | verificationToken | HTTP 204; gửi email nền, không tiết lộ user tồn tại |
| `POST /auth/password-reset/confirm` | verificationToken, otp, newPassword | HTTP 204; đổi mật khẩu và thu hồi mọi phiên |

`newPassword` là dữ liệu thay đổi cần thiết, không phải danh tính để chọn user; danh tính reset chỉ lấy từ token giải mã. DTO confirm không nhận `userId`, email, secret, exp hoặc purpose rời để ghi đè dữ liệu token. Field thừa bị từ chối. Reset thành công không cấp session mới; người dùng đăng nhập lại.

Lỗi theo `{ code, message, details, requestId }`, dùng `ErrorCode`; Swagger tiếng Anh ngắn gọn. Nếu dùng `@Public()`, phải có Guard hỗ trợ. Không log request body, OTP, token mã hóa, secret, password hoặc passwordHash.

## 3. Lưu và truyền token

| Thành phần | Nơi lưu | Cách gửi |
| --- | --- | --- |
| Access JWT | `localStorage` phía client; xóa khi logout hoặc refresh thất bại do phiên hết hạn/thu hồi | Header `Authorization: Bearer <accessToken>` khi gọi API được bảo vệ |
| Refresh token | Cookie `refreshToken` do backend đặt qua `Set-Cookie`; frontend JavaScript không đọc | Client tự gửi cookie tới refresh/logout; không gửi trong body, query hoặc Authorization |
| Hash refresh token | PostgreSQL, gắn với session/family | Chỉ dùng nội bộ để tra cứu/rotation; không trả client |
| verificationToken OTP | Bộ nhớ tạm trong luồng đăng ký/reset | Body cùng OTP; không dùng làm access/refresh token |

`Authorization` là nơi truyền access JWT; client giữ access JWT trong `localStorage`. Backend không lưu JWT ở database. Response login, verify đăng ký và refresh trả `accessToken`, `tokenType: 'Bearer'`, `expiresIn` trong JSON; refresh token chỉ nằm trong `Set-Cookie`, còn database lưu hash trong bảng `refresh_tokens`. Response chứa credential đặt `Cache-Control: no-store`.

### Cookie, credentials và CSRF

- Cookie refresh dùng `HttpOnly`, `Secure`, `SameSite=Lax` cho triển khai same-site; mặc định host-only, không khai báo `Domain` dùng chung toàn bộ subdomain.
- `Path` giới hạn tới nhóm route auth thực tế, ví dụ `/auth` hoặc `/api/v1/auth` khi prefix đã được triển khai. Dùng cùng cấu hình Path/Domain khi cấp, rotation và xóa cookie; không lấy path ví dụ làm bằng chứng prefix đã tồn tại.
- `Max-Age`/`Expires` theo thời gian refresh token còn hiệu lực và không vượt hạn tuyệt đối của family. Mỗi rotation ghi đè cookie cùng tên/phạm vi bằng token mới.
- Browser gọi login/verify/refresh/logout với credentials phù hợp, ví dụ `credentials: 'include'` khi khác origin. Backend CORS cho phép credentials với origin cụ thể, không dùng wildcard origin.
- Các endpoint thay đổi cookie/phiên phải kiểm tra origin được phép và cơ chế CSRF đã xác minh. Chốt token/header CSRF và cách cấp trước khi code; không coi `HttpOnly`, CORS hoặc `SameSite` đơn lẻ là đủ cho mọi deployment.
- Nếu frontend và API thực sự cross-site, cần duyệt cấu hình `SameSite=None; Secure`, CSRF và khả năng browser chặn third-party cookie; không tự đổi vì khác origin đồng nghĩa khác site.
- App native phải có cookie jar hỗ trợ nhận, gửi, thay và xóa cookie đúng trên từng nền tảng. Khảo sát và kiểm thử trong task mobile; không tự chuyển refresh token sang body/secure storage để tạo contract song song, không suy ra semantics browser của `HttpOnly` áp dụng giống native.
- Khi khởi động, client dùng access JWT từ `localStorage` nếu còn hạn; nếu thiếu/hết hạn thì gọi refresh một lần bằng cookie persistent để nhận JWT mới và cập nhật `localStorage`. Refresh thất bại do token hết hạn/thu hồi thì xóa access JWT/cache và yêu cầu login; không lặp refresh vô hạn.

### Cách thêm cookie trong NestJS/Express

Thực hiện trong task code được duyệt, theo thứ tự:

1. Thêm cấu hình cookie/CORS vào `src/config/env.config.ts` và `.env.example`: tên cookie, Path theo prefix thực tế, Secure, SameSite và danh sách origin. Validate khi khởi động; không nhận các giá trị này từ request client.
2. Khi cần parse cookie, đề xuất và duyệt `cookie-parser` cùng kiểu TypeScript tương ứng, rồi đăng ký `app.use(cookieParser())` trong bootstrap trước route. **Đặt cookie bằng `res.cookie()` không cần cookie-parser**; middleware này dùng để đọc cookie từ request.
3. Cấu hình CORS `credentials: true` và allowlist origin qua `envConfig`. Triển khai kiểm tra origin/CSRF trước refresh/logout; middleware parse cookie không tự xác thực token hoặc chống CSRF.
4. Controller dùng `@Res({ passthrough: true }) res: Response` để đặt header/cookie rồi vẫn return DTO cho Nest serialize. Service trả kết quả nghiệp vụ, không nhận Express response. Logic cookie có thể đặt trong `auth-cookie.ts` cạnh controller để dùng chung, không đặt trong repository.
5. Login, verify đăng ký và refresh: chỉ đặt cookie sau khi lưu/rotation phiên thành công. Đọc `request.cookies.refreshToken` ở refresh/logout sau khi middleware được đăng ký; coi giá trị này là `unknown`, validate kiểu/độ dài trước khi gọi service. Không fallback sang body hoặc Authorization.
6. Logout/reset và lỗi refresh xác định token không còn hợp lệ: xóa cookie theo cùng scope. Lỗi DB/network tạm thời khi refresh không tự coi token đã hết hiệu lực; xử lý theo policy lỗi, không vô tình xóa phiên còn dùng được.

Ví dụ transport sau đây **chỉ là mẫu**, chưa phải file đã triển khai. `scope` được tạo từ cấu hình server đã validate, có `httpOnly: true`, `secure: true`, `sameSite` và `path` phù hợp; không chứa `maxAge`/`expires` cố định. Ví dụ dùng Express `maxAge` theo **millisecond**, trong khi header `Max-Age` dùng giây.

```typescript
import type { CookieOptions, Response } from 'express';

type CookieScope = Omit<CookieOptions, 'maxAge' | 'expires'>;

export function setRefreshCookie(
  res: Response,
  name: string,
  token: string,
  expiresAt: Date,
  scope: CookieScope,
): void {
  const remainingMs = expiresAt.getTime() - Date.now();
  if (!Number.isFinite(remainingMs) || remainingMs <= 0) {
    throw new RangeError('Refresh token has expired');
  }
  res.cookie(name, token, { ...scope, maxAge: remainingMs });
}

export function clearRefreshCookie(
  res: Response,
  name: string,
  scope: CookieScope,
): void {
  res.clearCookie(name, scope);
}
```

`res.clearCookie()` tạo cookie hết hạn; không truyền lại `maxAge`/`expires` còn hạn khi clear. Scope phải giữ đúng tên/Path/Domain đã cấp. Trong Express, mẫu clear này dùng expiry quá khứ thay cho việc tự viết header `Max-Age=0`; cả hai đều nhằm xóa cùng cookie.

Ví dụ phần thân handler login/refresh, sau khi service đã commit thành công và các dependency/config tương ứng được triển khai:

```typescript
setRefreshCookie(
  res,
  cookieName,
  result.refreshToken,
  result.refreshExpiresAt,
  cookieScope,
);
res.setHeader('Cache-Control', 'no-store');
return {
  accessToken: result.accessToken,
  tokenType: 'Bearer',
  expiresIn: result.expiresIn,
};
```

Không `return result` nếu object nội bộ chứa refreshToken. Logout gọi `clearRefreshCookie()` sau khi xử lý thu hồi phiên, đặt `@HttpCode(204)` và không return body; nhánh lỗi hạ tầng cũng cần xử lý clear theo phần logout, không giả vờ thu hồi thành công.

Frontend gọi login/verify/refresh/logout với `credentials: 'include'` khi cần credentials cross-origin. Browser nhận `Set-Cookie` và quản lý cookie, JavaScript không đọc header này hoặc giá trị HttpOnly. Những API khác nhận access JWT trong `Authorization`. Ví dụ này chưa triển khai CSRF: trước khi chạy cần hoàn thiện cơ chế cấp/kiểm tra CSRF theo deployment đã duyệt.

Kiểm thử tối thiểu: dùng HTTP agent giữ cookie qua login → refresh → logout; kiểm tra `Set-Cookie`, scope/TTL, JSON không có refreshToken, cookie mới thay token cũ và logout khiến token cũ không refresh được. Test browser/native riêng để xác nhận cookie thực sự được lưu/gửi/xóa; mock HTTP agent không chứng minh đầy đủ behavior của browser.

## 4. Token xác minh OTP

Hash một chiều không giải mã được. Secret phải được **mã hóa có xác thực**, dự kiến AES-256-GCM với nonce mới cho mỗi token. Base64 hoặc JWT chỉ ký không bảo mật nội dung secret. Frontend không có khóa giải mã.

| Dữ liệu bên trong token | Ý nghĩa |
| --- | --- |
| `jti` | ID ngẫu nhiên duy nhất do server tạo, dùng làm khóa chống dùng lại |
| `purpose` | `register` hoặc `password-reset`, kiểm tra đúng endpoint |
| `user` | Đăng ký: email đã chuẩn hóa và passwordHash do server tạo; reset: userId, email và phiên bản thông tin xác thực do server đọc từ database |
| `secret` | TOTP secret ngẫu nhiên riêng cho token, không công khai |
| `iat`, `exp` | Thời điểm phát hành/hết hạn do server xác định, thống nhất đơn vị giây |
| `version` | Phiên bản contract token để validate sau giải mã |

Thông tin user, secret, mục đích và thời hạn phải nằm trong cùng phần được mã hóa và xác thực. Envelope có thể có key ID để chọn khóa rotation, nonce, ciphertext và authentication tag; giới hạn kích thước và kiểm tra chặt định dạng, phiên bản, tag, thời gian và kiểu dữ liệu. Không sử dụng nội dung đã giải mã trước khi kiểm tra tag thành công.

Với đăng ký, passwordHash nằm trong token được mã hóa để khi verify không phải nhận lại email/mật khẩu ngoài token và không cần lưu phiên tạm vào database. Không nhét mật khẩu thô vào token. Với reset, đối chiếu phiên bản thông tin xác thực với database để token cũ không thay mật khẩu sau một lần đổi/reset khác.

## 5. Đăng ký và xác minh email

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant Client as Frontend/Mobile
    participant Auth as Backend Auth
    participant Common as Common TOTP/JWT
    participant Mail as EmailService / Resend
    participant Redis as Redis blacklist
    participant DB as Database
    User->>Client: Nhập email và mật khẩu
    Client->>Auth: Yêu cầu đăng ký
    Auth->>Auth: Validate, giới hạn gửi và hash Argon2id
    Auth->>Common: Sinh secret riêng và OTP theo thời gian server
    Common-->>Auth: Secret và OTP dùng nội bộ
    Auth->>Auth: Mã hóa user, secret, purpose, jti, iat và exp
    Auth->>Mail: Thử gửi OTP đến email trong user đã mã hóa
    alt Resend API chấp nhận yêu cầu gửi
        Mail-->>User: Chấp nhận email OTP để giao
    else Resend API báo lỗi hoặc timeout
        Mail-->>Auth: Báo lỗi gửi
        Note over Auth: Bỏ qua lỗi gửi để tiếp tục luồng đăng ký
    end
    Auth-->>Client: Trả verificationToken và thời hạn
    Client-->>User: Mở màn hình xác minh
    User->>Client: Nhập OTP
    Client->>Auth: Gửi verificationToken và OTP
    Auth->>Auth: Giải mã, xác thực tag, purpose, user và hạn dùng
    Auth->>Redis: Kiểm tra blacklist và giới hạn thử
    Redis-->>Auth: Trạng thái token
    Auth->>Common: Verify OTP với secret lấy từ token
    Common-->>Auth: Kết quả OTP
    alt Token hợp lệ và OTP đúng
        Auth->>Redis: SET khóa jti với NX và PX bằng TTL còn lại
        Redis-->>Auth: Giành quyền tiêu thụ hoặc token đã dùng
        alt Giành quyền tiêu thụ thành công
            Auth->>Auth: Chuẩn bị refresh token ngẫu nhiên và hash
            Auth->>DB: Tạo user và phiên refresh trong cùng transaction
            DB-->>Auth: User đã tạo hoặc lỗi constraint
            opt Tạo user thành công
                Auth->>Common: Ký JWT với userId vừa tạo
                Common-->>Auth: JWT
                Auth-->>Client: JSON access JWT và Set-Cookie refresh token
                Client-->>User: Đăng ký thành công
            end
        else Token đã dùng hoặc Redis lỗi
            Auth-->>Client: Từ chối, không tạo user hoặc cấp JWT
        end
    else Token sai, hết hạn hoặc OTP sai
        Auth-->>Client: Trả lỗi an toàn, không cấp JWT
    end
```

Không ghi secret vào database ở bất kỳ bước nào. Kết quả gửi email không làm thay đổi response đăng ký; Resend API chấp nhận gửi cũng không bảo đảm email đến hộp thư. Nếu Resend API lỗi, frontend vẫn chuyển đến màn hình xác minh nhưng người dùng có thể không nhận được OTP. Sau khi token đã bị tiêu thụ, nếu tạo user hoặc ký JWT thất bại thì giữ blacklist; người dùng yêu cầu token mới hoặc đăng nhập nếu user đã tạo. Lỗi unique email xử lý theo contract, không cấp JWT từ một lần insert thất bại.

## 6. Đăng nhập

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant Client as Frontend/Mobile
    participant Auth as Backend Auth
    participant DB as Database
    participant Common as Common JWT
    User->>Client: Nhập email và mật khẩu
    Client->>Auth: Yêu cầu đăng nhập
    Auth->>Auth: Validate và giới hạn lần thử
    Auth->>DB: Tìm user theo email, chọn id và passwordHash
    DB-->>Auth: User hoặc không tìm thấy
    Auth->>Auth: Argon2 verify với hash đã lưu hoặc dummy hash
    alt Email và mật khẩu hợp lệ
        Auth->>Auth: Chuẩn bị refresh token ngẫu nhiên và hash
        Auth->>DB: Lưu phiên và hash refresh token, kiểm tra lại phiên bản mật khẩu
        DB-->>Auth: Commit nếu thông tin xác thực chưa thay đổi
        Auth->>Common: Ký JWT với userId từ database
        Common-->>Auth: JWT
        Auth-->>Client: JSON access JWT và Set-Cookie refresh token sau commit
        Client-->>User: Đăng nhập thành công
    else Thông tin không hợp lệ
        Auth-->>Client: Trả cùng lỗi INVALID_CREDENTIALS
        Client-->>User: Hiển thị đăng nhập thất bại
    end
```

Không trim/đổi nội dung mật khẩu; không trả hash hoặc secret công khai. Dummy hash chỉ giảm khác biệt xử lý khi không có tài khoản, không cho phép đăng nhập.

## 7. Quên và đặt lại mật khẩu

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant Client as Frontend/Mobile
    participant Auth as Backend Auth
    participant DB as Database
    participant Common as Common TOTP
    participant Mail as EmailService / Resend
    participant Redis as Redis blacklist
    User->>Client: Nhập email cần reset
    Client->>Auth: POST password-reset/request
    Auth->>DB: Tìm user và phiên bản thông tin xác thực
    DB-->>Auth: Kết quả nội bộ
    Auth->>Auth: Tạo token mã hóa có cùng dạng phản hồi cho mọi email
    Auth-->>Client: HTTP 202, token opaque và thời hạn
    Client-->>User: Chuyển sang màn hình reset
    Client->>Auth: POST password-reset/send-code
    Auth->>Redis: Cooldown email và kiểm tra jti
    opt User tồn tại, version còn đúng và hết cooldown
        Auth->>Common: Sinh secret riêng và OTP
        Common-->>Auth: Secret và OTP dùng nội bộ
        Auth->>Mail: Gửi OTP nền qua Resend
        Mail-->>Auth: Kết quả nội bộ; lỗi không lộ trạng thái tài khoản
    end
    Auth-->>Client: HTTP 204 chung
    User->>Client: Nhập OTP và mật khẩu mới hoặc chọn gửi lại
    Client->>Auth: POST password-reset/confirm
    Auth->>Auth: Giải mã và kiểm tra token reset, lấy user từ bên trong
    Auth->>Redis: Kiểm tra blacklist và giới hạn thử
    Redis-->>Auth: Trạng thái token
    Auth->>Common: Verify OTP với secret trong token
    Common-->>Auth: Kết quả OTP
    alt Token hợp lệ và OTP đúng
        Auth->>Auth: Hash mật khẩu mới bằng Argon2id
        Auth->>Redis: SET NX PX jti và fingerprint secret với TTL còn lại
        Redis-->>Auth: Giành quyền tiêu thụ hoặc từ chối
        alt Giành quyền tiêu thụ thành công
            Auth->>DB: Conditional update đúng user và phiên bản, thu hồi refresh token trong transaction
            DB-->>Auth: Commit hoặc rollback khi điều kiện không còn đúng
            Auth-->>Client: Thành công chỉ khi DB commit, còn lại trả lỗi an toàn
            Client-->>User: Đăng nhập lại khi đổi mật khẩu thành công
        else Token đã dùng hoặc Redis lỗi
            Auth-->>Client: Từ chối, không đổi mật khẩu
        end
    else Token sai, hết hạn hoặc OTP sai
        Auth-->>Client: Trả lỗi an toàn, không đổi mật khẩu
    end
```

Email không tồn tại vẫn nhận cùng schema request và `204` send-code; token dùng UUID ngẫu nhiên không gắn với user nào. Resend được gửi trong tác vụ nền có theo dõi; lỗi provider không đổi HTTP response và cooldown được xóa để cho phép gửi lại. Mỗi phiên bị giới hạn 5 OTP sai; cooldown gửi lại là 30 giây. Sau reset, credential version tăng và mọi refresh session bị revoke trong cùng transaction. Migration credential version đã tạo nhưng chưa chạy.

## 8. Redis blacklist và chống verify lần hai

1. Sau giải mã, từ chối token hết hạn, sai mục đích, sai user hoặc có `jti` trong blacklist. OTP sai không được đánh dấu thành công; tăng bộ đếm lần thử có TTL theo chính sách.
2. Khi OTP đúng và dữ liệu hợp lệ, tính lại `ttlMs = exp * 1000 - serverNowMs`. Nếu `ttlMs <= 0`, từ chối ngay. Tính lại sau các thao tác tốn thời gian như Argon2.
3. Đặt khóa `auth:otp:used:<jti>` bằng **một lệnh atomic** `SET key 1 NX PX ttlMs`. Chỉ kết quả thành công mới cho phép tiếp tục. Không dùng `GET` rồi `SET` làm cơ chế tiêu thụ vì hai request có thể cùng vượt qua.
4. Đặt blacklist sau khi OTP đã verify đúng nhưng **trước** thao tác thay đổi user/cấp JWT. Nếu đợi đến sau DB/JWT mới thêm blacklist thì request đồng thời có thể cùng thực hiện nghiệp vụ.
5. Redis chỉ lưu ID/token fingerprint đã dùng và metadata chống lạm dụng cần thiết, không lưu secret hoặc token thô. TTL theo hạn của token chứa secret, không theo access JWT và không tự kéo dài bởi tolerance TOTP.
6. Redis lỗi hoặc mất trạng thái chống dùng lại thì từ chối verify, không fallback sang bộ nhớ process. Cần chốt persistence, replication và chính sách tránh eviction trước production; mất blacklist có thể làm token còn hạn dùng lại được.
7. Redis và PostgreSQL không có transaction chung. Nếu đánh dấu thành công nhưng DB lỗi, giữ blacklist và yêu cầu phát hành token mới; không xóa khóa để thử lại một cách tự động. Không tuyên bố hai hệ thống có tính atomic chung.

Mỗi token dùng secret và jti mới. Khi gửi lại, phải blacklist token cũ bằng jti đã xác thực hoặc lưu phiên bản phát hành mới nhất theo user/mục đích trong Redis, không lưu secret. Cần chốt lựa chọn khi triển khai; blacklist token đã verify tự nó không vô hiệu hóa những token khác chưa dùng.

## 9. JWT và refresh token rotation

Đây là rotation refresh token, không phải xoay khóa ký JWT. Access token là JWT ngắn hạn; refresh token là chuỗi opaque sinh ngẫu nhiên mật mã, tối thiểu 32 byte entropy. Database chỉ lưu SHA-256 hash của refresh token để tra cứu; Argon2id dành cho mật khẩu. Không lưu token thô, không dùng access JWT hoặc verificationToken OTP để refresh.

### Dữ liệu phiên đã triển khai

- Mỗi lần login hoặc đăng ký thành công tạo một session/family riêng; refresh kế tiếp giữ nguyên session ID. Không coi mọi thiết bị của một user là cùng family.
- Mỗi refresh token trong bảng `refresh_tokens` mang `session_id` làm family ID ổn định, cùng hạn tuyệt đối, trạng thái đã dùng và liên kết token kế nhiệm. Không tạo bảng session riêng.
- Schema hiện dùng `sessionId`, `consumedAt`, `replacedById` và index family trên bảng `refresh_tokens` hiện có.
- Giữ hash và quan hệ token đã dùng để phát hiện replay đến khi cả family hết hiệu lực; không xóa ngay token cũ sau rotation. Cleanup có giới hạn, không quét/xóa toàn bảng trong request.
- Access JWT chỉ cần `sub` lấy từ user đã xác thực; verifier kiểm tra chữ ký, algorithm, issuer, audience và hạn dùng. AuthGuard không truy vấn database.
- Hạn access JWT ngắn, refresh có hạn không hoạt động và hạn tuyệt đối của family; rotation không được kéo dài quá hạn tuyệt đối. Chốt giá trị qua `envConfig`, chưa cố định TTL trong tài liệu này.

### Sơ đồ refresh và phát hiện replay

```mermaid
sequenceDiagram
    participant Client as Frontend/Mobile
    participant Auth as Backend Auth
    participant Session as Auth Session Service
    participant Common as Common JWT
    participant DB as Database
    Client->>Auth: POST refresh kèm cookie refreshToken và bằng chứng CSRF
    Auth->>Auth: Kiểm tra origin và CSRF theo contract
    Auth->>Session: Refresh qua interface, không nhận userId bên ngoài
    Session->>Session: Validate và hash refresh token để tra cứu
    Session->>DB: Đọc metadata token để chuẩn bị cặp token mới
    DB-->>Session: User, session và hạn nội bộ hoặc không tìm thấy
    Session->>Session: Sinh refresh token kế nhiệm và hash
    Session->>Common: Chuẩn bị access JWT với sub đã xác minh
    Common-->>Session: JWT chưa được trả ra ngoài
    Session->>DB: Bắt đầu transaction, khóa session và kiểm tra lại token/trạng thái/hạn
    alt Token còn hiệu lực và chưa dùng
        Session->>DB: Tiêu thụ token cũ, lưu hash token mới và liên kết kế nhiệm
        Session->>DB: Cập nhật hạn không hoạt động trong giới hạn tuyệt đối
        DB-->>Session: Commit rotation
        Session-->>Auth: Cặp token mới chỉ sau commit
        Auth-->>Client: JSON access JWT mới và Set-Cookie refresh token mới
    else Token đã tiêu thụ bị dùng lại
        Session->>DB: Thu hồi family và mọi refresh token còn hiệu lực của family
        DB-->>Session: Commit thu hồi family
        Session-->>Auth: Kết quả replay sau commit
        Auth-->>Client: Xóa cookie, từ chối refresh và yêu cầu login
    else Không tìm thấy, hết hạn hoặc family đã bị thu hồi
        DB-->>Session: Kết thúc không phát hành token
        Session-->>Auth: Kết quả từ chối an toàn
        Auth-->>Client: Xóa cookie không hợp lệ, trả lỗi token
    end
```

Tra cứu metadata và chuẩn bị JWT bên ngoài transaction chỉ là bước chuẩn bị, không phải quyết định cho phép refresh. Nếu không tìm thấy token hoặc token rõ ràng không hợp lệ, dừng sớm; không tạo phiên/token cho user do client chỉ định. Trong transaction phải kiểm tra lại mọi điều kiện; JWT chuẩn bị sẵn không được trả nếu rotation thất bại.

### Atomic, đồng thời và token bị dùng lại

- Repository khóa hàng session ổn định rồi đọc/khóa token và kiểm tra lại điều kiện; rotation, logout và reset phải dùng cùng quy ước thứ tự khóa. Khi reset nhiều phiên, khóa theo thứ tự ID nhất quán; phối hợp khóa user/credential version với login để reset không bỏ sót phiên vừa tạo.
- Tiêu thụ token cũ và insert token mới trong một transaction; lỗi insert phải rollback cả việc tiêu thụ. Không chỉ SELECT kiểm tra rồi UPDATE vô điều kiện ở hai bước rời.
- Khi phát hiện token cũ đã dùng, thu hồi toàn family, gồm token kế nhiệm đang hoạt động. Chỉ thu hồi family tương ứng; reset mật khẩu thu hồi tất cả family của user.
- Phải commit việc thu hồi do replay trước khi ném HTTP exception. Không ném exception ngay trong transaction khiến thao tác thu hồi bị rollback.
- Với hai request dùng cùng refresh token, chỉ một request được rotation. Theo policy nghiêm ngặt này, request còn lại bị coi là replay và thu hồi family, nên token mới của request thắng cũng không dùng refresh tiếp được. Không tuyên bố request thắng có phiên còn hiệu lực sau khi replay được xử lý.
- Client cần single-flight refresh cho mỗi phiên và phối hợp giữa tab/process khi có. Không tự retry refresh token cũ sau timeout; server có thể đã commit nhưng response bị mất. Mặc định đăng nhập lại, không có grace period hoặc cấp lại token cũ. Nếu cần retry idempotent, phải thiết kế và duyệt riêng.
- Không dùng Redis OTP blacklist làm nguồn dữ liệu quyết định rotation; PostgreSQL sở hữu trạng thái phiên. Không log token thô, hash token hay nội dung credential.

### Reset và access JWT còn hạn

- Reset thay passwordHash/credential version và thu hồi mọi refresh session trong cùng transaction. Access JWT cũ còn hiệu lực đến khi hết hạn; guard chỉ xác minh JWT và không truy vấn session.
- Login khóa user row và kiểm tra lại credential version khi lưu phiên. Reset cũng khóa user trước khi khóa session theo ID ổn định; login/refresh đang chạy không thể tạo refresh session còn hiệu lực sau reset.
- Cookie refresh cũ có thể vẫn còn trong browser nhưng hash tương ứng đã revoke; lần refresh tiếp theo bị từ chối và controller xóa cookie. Frontend xóa access JWT/flow khi reset thành công rồi yêu cầu login lại.

## 10. Logout và xóa refresh token

`POST /auth/logout` không yêu cầu access JWT còn hạn; cookie refresh xác định family cần thu hồi. Kiểm tra origin/CSRF vẫn bắt buộc theo contract. Không nhận userId bên ngoài để chọn phiên.

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant Client as Frontend/Mobile
    participant Auth as Backend Auth
    participant Session as Auth Session Service
    participant DB as Database
    User->>Client: Chọn đăng xuất
    Client->>Client: Chặn refresh mới và hủy request còn chờ của phiên
    Client->>Auth: POST logout kèm cookie refreshToken và bằng chứng CSRF
    Auth->>Auth: Kiểm tra origin và CSRF
    Auth->>Session: Thu hồi phiên xác định từ hash cookie
    Session->>DB: Lookup token, khóa family và thu hồi trong transaction
    alt Family tìm thấy và commit thành công
        DB-->>Session: Family và mọi refresh token đã vô hiệu hóa
        Session-->>Auth: Logout thành công
        Auth-->>Client: 204 và Set-Cookie xóa refreshToken
        Client->>Client: Cookie jar xóa cookie, xóa access JWT và cache riêng tư
        Client-->>User: Hiển thị màn đăng nhập
    else Cookie thiếu, không hợp lệ hoặc phiên đã thu hồi
        Session-->>Auth: Không có phiên còn hiệu lực cần thu hồi
        Auth-->>Client: 204 và Set-Cookie xóa refreshToken
        Client->>Client: Xóa access JWT và cache riêng tư
        Client-->>User: Hiển thị màn đăng nhập
    else Database lỗi, chưa xác nhận thu hồi
        DB-->>Session: Lỗi hạ tầng
        Session-->>Auth: Không xác nhận logout phía server
        Auth-->>Client: Lỗi an toàn và Set-Cookie xóa refreshToken
        Client->>Client: Xóa credential cục bộ, giữ trạng thái phiên cũ đã kết thúc
        Client-->>User: Báo chưa xác nhận thu hồi phía server
    end
```

- Sau CSRF/origin hợp lệ, backend xóa cookie bằng `Set-Cookie` cùng tên, Path, Domain đã cấp, giá trị rỗng và `Max-Age=0` hoặc `Expires` trong quá khứ; với Express dùng `res.clearCookie()` như ví dụ ở phần cookie. Giữ chính sách `HttpOnly`, `Secure`, `SameSite` đồng bộ. Frontend không dùng `document.cookie` để xóa cookie HttpOnly.
- Backend vô hiệu hóa toàn family, gồm token kế nhiệm; token cũ còn lookup được cũng phải dẫn đến family đó. Không chỉ xóa cookie rồi coi phiên server đã bị thu hồi.
- Refresh token thô bị xóa khỏi cookie và không còn token hiệu lực ở backend. Hash/quan hệ token đã dùng có thể giữ đến hết thời hạn family để nhận diện replay; không bắt buộc DELETE vật lý toàn bộ lịch sử trong logout.
- Logout lặp lại hoặc cookie thiếu/không hợp lệ trả `204` không body, không tiết lộ phiên có tồn tại. Lỗi DB thật phải trả lỗi hạ tầng an toàn, không giả `204` xác nhận thu hồi. Nếu request bị chặn origin/CSRF thì không thực hiện logout.
- Frontend xóa access JWT, user state, query cache riêng tư, draft gắn tài khoản khi cần và thông báo các tab liên quan. Dùng session generation để response login/refresh đến muộn không khôi phục state sau logout.
- Logout và refresh khóa cùng family. Token/cookie mới có thể đến muộn do response đang bay; family đã revoke vẫn khiến token đó vô dụng. Frontend không nhận lại access JWT từ response của thế hệ phiên cũ. Kiểm thử race trên browser/cookie jar thực tế.
- Mặc định logout chỉ phiên hiện tại. Logout mọi thiết bị cần endpoint/use case riêng được duyệt; reset mật khẩu thu hồi mọi phiên theo policy đã mô tả.

## 11. Lỗi trả về người gọi API

Đây là **contract dự kiến của auth**, chưa phải các endpoint đã triển khai. HTTP status và `code` dùng để xử lý bằng chương trình; frontend map `code` sang thông báo tiếng Việt, không so sánh chuỗi `message`.

### Cấu trúc chung

```json
{
  "code": "INVALID_CREDENTIALS",
  "message": "Invalid email or password",
  "details": [],
  "requestId": "00000000-0000-4000-8000-000000000001"
}
```

- Body chỉ có `code`, `message` dạng chuỗi, `details` và `requestId`; status ở HTTP response. `details` là `string[]` theo exception filter hiện tại, chỉ chứa lỗi validation an toàn, không có input thật, password, token hoặc dữ liệu nội bộ.
- `message` trong bảng dưới là thông điệp API tiếng Anh; frontend hiển thị bản dịch theo mã lỗi. Request ID dùng để hỗ trợ tra cứu, không phải thông tin xác thực.
- Global filter hiện giữ mã lỗi được khai báo trong `ErrorCode`; mã chưa có sẽ bị đổi thành mã fallback theo status. Mã đánh dấu **mới** bên dưới phải được thêm vào enum và test trong task code trước khi dùng, không hardcode chuỗi ở service.
- Với mọi lỗi `5xx`, filter hiện thay message thành HTTP reason phrase và `details: []`. Bảng dùng đúng hành vi này; không yêu cầu trả nguyên lỗi Resend API/Redis/DB hoặc message nội bộ.

### Danh mục lỗi

| HTTP | `code` | Khi nào trả | `message` API dự kiến | Frontend hiển thị/xử lý |
| --- | --- | --- | --- | --- |
| 400 | `BAD_REQUEST` | JSON/body/cookie sai định dạng, thiếu field, field thừa hoặc mật khẩu không đạt contract | `Bad Request` | Kiểm tra dữ liệu nhập; lỗi field an toàn nằm trong `details` |
| 401 | `INVALID_CREDENTIALS` | Login sai email hoặc mật khẩu; cùng response cho cả hai | `Invalid email or password` | Email hoặc mật khẩu không đúng; không tự refresh từ lỗi login |
| 401 | `INVALID_TOKEN` | Token xác minh bị sửa, giải mã/tag thất bại, sai purpose/version/user; refresh cookie thiếu, hỏng hoặc không tìm thấy; access JWT không hợp lệ | `Invalid token` | Bắt đầu lại luồng xác minh hoặc đăng nhập tùy endpoint; không chỉ ra field mật mã sai |
| 410 | `TOKEN_EXPIRED` | verificationToken đăng ký/reset hết hạn | `Verification has expired` | Mã xác minh đã hết hạn, yêu cầu gửi lại; không gọi refresh JWT |
| 400 | `INVALID_OTP` **mới** | OTP đúng định dạng nhưng common verify không khớp; token vẫn hợp lệ | `Invalid verification code` | Mã xác minh không đúng; cho nhập lại trong giới hạn |
| 409 | `VERIFICATION_TOKEN_USED` **mới** | Token xác minh có trong blacklist hoặc thua lệnh consume Redis atomic | `Verification has already been used` | Phiên xác minh đã dùng; không tự gửi lại cùng token |
| 429 | `OTP_ATTEMPTS_EXCEEDED` **mới** | Vượt giới hạn lần thử OTP của phiên | `Too many verification attempts` | Dừng thử phiên đó; chỉ yêu cầu phiên mới theo cooldown |
| 429 | `TOO_MANY_REQUESTS` | Vượt rate limit login, gửi OTP, gửi lại, refresh hoặc reset | `Too many requests` | Chờ thời gian `Retry-After` nếu có; không retry vòng lặp |
| 409 | `EMAIL_ALREADY_EXISTS` | Tạo user bị unique conflict sau khi người gọi đã chứng minh quyền kiểm soát email qua OTP | `Email is already registered` | Email đã đăng ký; chuyển login/quên mật khẩu |
| 401 | `TOKEN_EXPIRED` | Access JWT hoặc refresh token/session hết hạn | `Token expired` | Access hết hạn: thử refresh single-flight; refresh hết hạn: xóa state và login |
| 401 | `REFRESH_TOKEN_REUSED` **mới** | Refresh token đã tiêu thụ bị gửi lại; phải commit thu hồi family trước trả lỗi | `Session is no longer valid` | Xóa state, yêu cầu login; cookie refresh bị xóa, không retry token cũ |
| 401 | `INVALID_TOKEN` | Family bị logout/reset/revoke hoặc credential version không còn hợp lệ | `Invalid token` | Refresh/reset bị từ chối; bắt đầu lại đúng luồng, không tiết lộ user/phiên tồn tại |
| 403 | `FORBIDDEN` | Origin/CSRF không hợp lệ ở endpoint cần kiểm tra | `Request is not allowed` | Từ chối thao tác; không tự refresh JWT hoặc lặp lại logout |
| 503 | `AUTH_PROVIDER_UNAVAILABLE` | Redis không thể đánh dấu token OTP đã tiêu thụ trong bước xác minh | `Service Unavailable` | Chưa thể xác minh an toàn; thử lại sau |
| 503 | `SERVICE_UNAVAILABLE` | Redis chống replay/giới hạn thử không khả dụng hoặc chưa đảm bảo trạng thái nhất quán | `Service Unavailable` | Tạm thời không xác minh được; không bypass Redis |
| 503 | `DATABASE_UNAVAILABLE` | Lỗi kết nối DB đã được nhận diện ở login, lưu phiên, rotation, reset hoặc logout | `Service Unavailable` | Dịch vụ tạm gián đoạn; không giả đăng nhập/logout thành công |
| 500 | `INTERNAL_SERVER_ERROR` | Lỗi ngoài dự kiến, ký/mã hóa thất bại hoặc lỗi DB chưa được nhận diện | `Internal Server Error` | Có lỗi hệ thống; cung cấp requestId để hỗ trợ, không hiển thị stack/SQL |

Không dùng `USER_NOT_FOUND`/404 ở login hoặc request reset để phân biệt email không tồn tại. Giới hạn độ dài/độ mạnh mật khẩu, thời hạn và rate limit phải được chốt trong DTO/policy trước code; bảng không tự tạo các điều kiện validation chưa triển khai.

### Lỗi áp dụng theo endpoint

| Endpoint | Lỗi nghiệp vụ dự kiến ngoài validation, rate limit và lỗi hạ tầng chung |
| --- | --- |
| `POST /auth/register` | Chỉ kiểm tra email và tạo phiên xác minh, không chờ Resend API. Email trùng trả `409 EMAIL_ALREADY_EXISTS` |
| `POST /auth/register/send-code` | `401 INVALID_TOKEN`, `410 TOKEN_EXPIRED`, `429 TOO_MANY_REQUESTS`, `503 AUTH_PROVIDER_UNAVAILABLE` |
| `POST /auth/register/verify` | `401 INVALID_TOKEN`, `410 TOKEN_EXPIRED`, `400 INVALID_OTP`, `409 VERIFICATION_TOKEN_USED`, `429 OTP_ATTEMPTS_EXCEEDED`, `409 EMAIL_ALREADY_EXISTS` sau bằng chứng OTP |
| `POST /auth/login` | `401 INVALID_CREDENTIALS`; lỗi tạo phiên không trả access JWT/cookie mới |
| `POST /auth/refresh` | `401 INVALID_TOKEN`, `401 TOKEN_EXPIRED`, `401 REFRESH_TOKEN_REUSED`, `403 FORBIDDEN`; không yêu cầu access JWT còn hạn |
| `POST /auth/logout` | `403 FORBIDDEN` hoặc lỗi hạ tầng; cookie thiếu/hỏng/phiên đã revoke vẫn `204` sau kiểm tra origin/CSRF, không phải `401` |
| `POST /auth/password-reset/request` | `400 BAD_REQUEST` nếu email/body sai; email hợp lệ có/không tồn tại trả cùng schema `202` |
| `POST /auth/password-reset/send-code` | `401 INVALID_TOKEN`, `410 TOKEN_EXPIRED`, `409 VERIFICATION_TOKEN_USED`, `429 TOO_MANY_REQUESTS`; email delivery không trả lỗi theo tình trạng tài khoản |
| `POST /auth/password-reset/confirm` | `400 BAD_REQUEST`, `401 INVALID_TOKEN`/`INVALID_OTP`, `410 TOKEN_EXPIRED`, `409 VERIFICATION_TOKEN_USED`, `429 OTP_ATTEMPTS_EXCEEDED`; credential version cũ không được reset |

### Cookie, retry và bảo mật khi lỗi

- Refresh thiếu/hết hạn/bị revoke/replay: clear cookie và trả `401`. Refresh gặp lỗi hạ tầng tạm thời không mặc nhiên clear cookie hoặc tự retry token cũ: kết quả commit có thể chưa xác định, áp dụng policy rotation nghiêm ngặt đã mô tả.
- Logout lỗi DB vẫn clear cookie sau kiểm tra origin/CSRF, trả `503` khi xác định DB unavailable hoặc `500` với lỗi chưa nhận diện. Frontend xóa credential cục bộ nhưng không khẳng định backend đã thu hồi thành công. Lỗi origin/CSRF không thực hiện logout hoặc clear cookie.
- OTP sai không tiêu thụ token thành công, nhưng tăng bộ đếm thử; khi vượt giới hạn thì khóa phiên đến hết hạn theo policy. Token đã consume nhưng DB lỗi giữ nguyên blacklist, yêu cầu luồng mới; không tự mở lại token.
- `Retry-After` chỉ phản ánh policy giới hạn công khai, không tiết lộ số lần thử, user tồn tại hoặc thông tin phiên nội bộ. Rate limit request reset phải có hành vi nhất quán cho email tồn tại/không tồn tại.
- Với reset request, không trả lỗi Resend API hoặc trạng thái phụ thuộc vào việc tìm thấy user; lỗi hạ tầng chung chỉ được trả khi hành vi giống nhau cho mọi email. Không dùng khác biệt status, cookie, thời hạn token hoặc body làm kênh dò tài khoản.
- Mọi response auth chứa credential hoặc lỗi nhạy cảm đặt `Cache-Control: no-store`. Không trả token mới từ nhánh thất bại; không đưa thông tin cá nhân, secret hoặc token vào `details`.

### Yêu cầu test và Swagger cho lỗi

Mỗi endpoint phải có integration test kiểm tra status, code, message, kiểu `details`, requestId và trạng thái cookie trong các nhánh liên quan. Test cả lỗi concurrency/replay, rollback và lỗi hạ tầng; không chỉ mock kết quả thành công. OpenAPI khai báo đúng các status/DTO lỗi thực sự triển khai; một status có nhiều code cần mô tả các trường hợp tương ứng bằng ví dụ dữ liệu giả.

## Interface đổi mật khẩu cho module user

[Module user](../user/README.md) sở hữu API đổi mật khẩu khi đã đăng nhập, gọi interface công khai `auth.changePassword(userId, currentPassword, newPassword)`. UserId phải đến từ access JWT đã verify; không nhận userId từ body để chọn tài khoản.

Auth sở hữu đọc hash/credential version hiện tại, Argon2 verify mật khẩu cũ, từ chối mật khẩu mới trùng và tạo hash mới. Một phương thức repository auth conditional update credential và thu hồi mọi family trong cùng transaction, cùng thứ tự khóa với reset/login/refresh; không để user import repository auth hoặc tự thu hồi phiên ở transaction khác.

Sau commit, API user trả `204`, xóa refresh cookie qua transport công khai của auth; frontend xóa access JWT/cache và yêu cầu login lại. Auth service không thao tác Express response, không tự cấp JWT mới cho luồng này. Password hash không đặt trong JWT; chỉ dùng userId đã xác thực để tìm credential trong database. Đây là interface dự kiến, chưa có implementation/export.

## 12. Cấu hình và quyết định còn mở

- Đã cài Argon2 0.45.2 cho task 1. Tái sử dụng Resend đã có, không cài AWS email SDK. Thư viện Redis và phiên bản phải khảo sát/duyệt riêng; không coi backend đã có Redis.
- Cấu hình qua `envConfig`: EMAIL_ENABLED, RESEND_API_KEY, EMAIL_FROM và RESEND_TIMEOUT_MS; Redis URL/TLS; khóa mã hóa token và key ID. `.env.example` chỉ dùng giá trị mẫu.
- Khóa mã hóa tách biệt khóa JWT, quản lý rotation với key ID; nonce AES-GCM không lặp dưới cùng khóa. Client chỉ giữ token trong thời gian luồng xác minh, không đưa vào URL/log/analytics.
- Chốt TOTP period/tolerance/TTL phù hợp thời gian giao email; mặc định common hiện là 30 giây. Hạn token là giới hạn cứng, không nhận thời gian client để nới hạn. Đổi common phải giữ tương thích và có test.
- Policy reset hiện dùng 5 OTP sai theo jti, cooldown 30 giây theo fingerprint email, credential version và blacklist Redis. Không thêm ENV cho các giới hạn này.
- Refresh, session/family, logout và reset route đã triển khai. Migration credential version chưa áp dụng; CSRF và triển khai browser thật vẫn cần kiểm chứng. Các task thiết kế cũ phía dưới không mô tả hiện trạng hiện tại.

## 13. Kiểm thử khi triển khai

- Argon2: hash/verify thật, mật khẩu sai, tài khoản không tồn tại, chỉ ký JWT khi đủ điều kiện.
- Token: giải mã đúng, sửa ciphertext/tag/nonce/user/purpose/thời hạn bị từ chối; không nhận userId/email ngoài token; không lộ secret/passwordHash.
- TOTP: đồng hồ kiểm soát, đúng/sai, biên time-step, hết hạn và sai mục đích.
- Redis integration: TTL còn lại đúng; token dùng lần hai bị chặn; hai request đồng thời chỉ một giành quyền; Redis lỗi phải từ chối; DB lỗi sau consume không mở lại token.
- DB integration: unique email không phân biệt hoa thường; reset conditional update và thu hồi refresh token atomic; token reset cũ sau lần đổi mật khẩu khác bị từ chối. Không có thao tác lưu secret vào DB.
- HTTP/OpenAPI: validation, field lạ, schema/status/auth/contract lỗi, chống dò tài khoản, gửi lại và giới hạn thử. Resend API mock thành công/lỗi/timeout, không gửi thật trong test mặc định.
- Rotation integration: token mới dùng được, token cũ bị từ chối và thu hồi family; commit thu hồi không bị rollback bởi exception; hai request đồng thời theo đúng policy nghiêm ngặt; insert thất bại rollback, không trả token trước commit.
- Session: hết hạn không hoạt động/tuyệt đối, logout bằng token cũ, logout lặp lại, nhiều thiết bị độc lập, reset thu hồi mọi family và race login/reset; bảo đảm không chấp nhận access JWT hoặc OTP token ở endpoint refresh.
- HTTP/cookie: login/verify/refresh đặt cookie HttpOnly/Secure/SameSite đúng phạm vi, TTL và no-store; JSON không chứa refreshToken; refresh/logout không nhận token từ body/query/Authorization; Origin/CSRF và CORS credentials theo deployment.
- Logout: xóa cookie đúng tên/Path/Domain, `204` không body, DB thật sự revoke family/token kế nhiệm; request lặp, cookie thiếu/hỏng, access JWT hết hạn, lỗi DB không giả thành công; response refresh đến muộn không khôi phục phiên. Test cookie jar browser/native theo nền tảng thực tế.
- Response mất sau rotation commit không làm refresh token cũ dùng lại được. Access JWT stateless được xác minh theo chữ ký và hạn, không có claim `sid`.
- Chạy tại `backend/`: `npm run typecheck`, `npm test`, `npm run lint`, `npm run format:check`, `npm run build`. Tài liệu này chưa phải bằng chứng test hoặc kết nối Resend API/Redis đã thành công.

## Tham khảo

- [Node.js crypto: mã hóa và xác thực](https://nodejs.org/docs/latest-v24.x/api/crypto.html).
- [Redis SET: NX và TTL](https://redis.io/docs/latest/commands/set/).
- [Argon2 hash và verify](https://github.com/ranisalt/node-argon2).
- [otplib tạo secret](https://otplib.yeojz.dev/api/otplib/functional/functions/generateSecret.html).
- [Email infrastructure và template HBS](../../infrastructure/email/README.md).
- [Adapter Resend trong cấu trúc email hiện có](../../infrastructure/email/Resend adapter/README.md).
- [RFC 9700, mục 4.14: rotation và phát hiện refresh token replay](https://www.rfc-editor.org/rfc/rfc9700.html#section-4.14).
- [MDN: Set-Cookie, thuộc tính và phạm vi cookie](https://developer.mozilla.org/en-US/docs/Web/HTTP/Reference/Headers/Set-Cookie).
- [NestJS: đọc và đặt cookie với Express](https://docs.nestjs.com/techniques/cookies).
- [Express: response API cho cookie và clearCookie](https://expressjs.com/en/5x/api/response/).


## Task đăng ký và xác minh email — được duyệt 2026-11-27

### Mục tiêu và phạm vi

Đã triển khai `POST /auth/register`, `POST /auth/register/send-code` và `POST /auth/register/verify`. Đăng ký chuẩn hóa email, từ chối email đã có tài khoản, hash mật khẩu bằng Argon2id và tạo TOTP secret/token mã hóa, rồi trả ngay để frontend chuyển trang. Màn hình verify gọi send-code riêng; Resend API chậm/lỗi không chặn chuyển trang. OTP được sinh khi bắt đầu gửi và có thể xác minh trong khoảng từ phát hành token đến hiện tại, không quá TTL token. Cooldown Redis chặn gửi lặp trong 30 giây. Khi xác minh, giải mã token, kiểm tra OTP, atomic consume `jti` trong Redis với TTL còn lại, rồi mới insert user. Redis lỗi hoặc token đã dùng thì không tạo tài khoản.

### Sơ đồ

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant Client as Trang đăng ký/xác minh
    participant API as AuthController
    participant Auth as AuthService
    participant DB as PostgreSQL
    participant Redis as Redis
    participant Mail as EmailService
    User->>Client: Nhập email và mật khẩu
    Client->>API: POST /auth/register
    API->>Auth: Validate, chuẩn hóa email và hash mật khẩu
    Auth->>DB: Tìm email đã tồn tại
    alt Email đã đăng ký
        DB-->>Auth: Tài khoản tồn tại
        Auth-->>Client: Báo email đã tồn tại
    else Email chưa đăng ký
        Auth->>Auth: Tạo secret TOTP và token mã hóa
        Auth->>Mail: Thử gửi mã xác minh
        alt Resend API chấp nhận
            Mail-->>Auth: Email được chấp nhận để giao
        else Resend API lỗi hoặc timeout
            Mail-->>Auth: Báo lỗi, Auth bỏ qua kết quả
        end
    Auth-->>Client: Trả token và hạn dùng
    Client-->>User: Chuyển tới màn hình verify
    User->>Client: Nhập mã từ Gmail
    Client->>API: POST /auth/register/verify
    API->>Auth: Xác minh token và OTP
    Auth->>Redis: SET jti NX PX với TTL còn lại
    alt jti mới và OTP đúng
        Auth->>DB: Insert tài khoản
        DB-->>Auth: Tài khoản đã tạo
        Auth-->>Client: Xác minh thành công
    else OTP sai, token đã dùng hoặc lỗi hạ tầng
        Auth-->>Client: Lỗi an toàn, không tạo tài khoản
    end
```

### Triển khai và kiểm chứng

Dùng schema users hiện có, unique index email không phân biệt hoa thường là bảo vệ race; không cần migration vì tài khoản chỉ được insert sau verify. Thêm atomic `consumeOnce` vào RedisService; AuthService/Repository/DTO/Controller trong `src/module/auth`; import AuthModule vào AppModule; bổ sung Swagger và test đối xứng trong `test/src/module/auth`. Không thêm dependency hoặc gửi email thật trong test. Kiểm tra typecheck, test, lint, format check và build. Hoàn thành khi duplicate email, OTP sai/hết hạn, replay đồng thời, Redis/DB lỗi đều không tạo user sai; lỗi gửi Resend API vẫn trả verification token; verify thành công chỉ insert một user.

## Task đăng nhập và refresh token rotation — được duyệt 2026-11-27

### Phạm vi

Thêm `POST /auth/login` và `POST /auth/refresh`, access JWT ngắn hạn có `sub`, refresh token opaque chỉ qua cookie HttpOnly, hash refresh token lưu PostgreSQL, session/family riêng mỗi login và rotation nguyên tử có phát hiện replay. Đăng nhập chỉ cho tài khoản đã xác minh; email/mật khẩu sai trả cùng lỗi. Cấu hình TTL qua env; cookie Secure theo môi trường, SameSite=Lax, Path=/auth; refresh chỉ nhận cookie và kiểm tra Origin theo allowlist. Access JWT stateless không tra session trên mỗi request. Migration chỉ tạo và review, không tự chạy trên DB.

### Luồng

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant Client as Ứng dụng
    participant API as AuthController
    participant Auth as AuthService
    participant DB as PostgreSQL
    participant JWT as JwtSignService
    User->>Client: Gửi email và mật khẩu
    Client->>API: POST /auth/login
    API->>Auth: Xác thực thông tin
    Auth->>DB: Tìm tài khoản đã xác minh
    Auth->>Auth: Kiểm tra mật khẩu Argon2id
    Auth->>DB: Tạo session và refresh token hash
    Auth->>JWT: Ký access JWT chứa sub
    API-->>Client: Access JWT và cookie refresh HttpOnly
    Client->>API: POST /auth/refresh kèm cookie
    API->>Auth: Xoay refresh token
    Auth->>DB: Khóa family, kiểm tra và thay token cũ
    alt Token hợp lệ chưa dùng
        Auth->>JWT: Ký access JWT mới
        API-->>Client: Access JWT và cookie refresh mới
    else Hết hạn, revoke hoặc replay
        API-->>Client: Từ chối an toàn và xóa cookie khi phù hợp
    end
```

### Files và kiểm chứng

Auth README, config/env example, `auth-session.service.ts`, repository/schema/migration, JWT DTO/sign/verify, cookie/Origin bootstrap và controller/module; tests đối xứng cho login, refresh, replay, concurrency, cookie, lỗi DB và JWT. Không thêm dependency. Chạy typecheck, test, lint, format check, build. Migration tạo để review, chưa áp dụng vào database.

Lưu ý vận hành đã chốt ngày 2026-11-27: đóng trình duyệt không đăng xuất. Refresh cookie phải là cookie persistent có Max-Age. Khi mở lại, client lấy access JWT từ localStorage và tải hồ sơ; nếu access JWT hết hạn, request sẽ kích hoạt refresh bằng cookie. Backend hash refresh token cookie, tìm row trong bảng `refresh_tokens` hiện có và kiểm tra trạng thái, family, thời hạn nhàn rỗi cùng hạn tuyệt đối trước khi xoay. Không cấp JWT nếu chưa xác thực refresh token. Token sai/hết hạn/replay không được cấp token mới; replay đã xác định sẽ thu hồi family.

## Trạng thái triển khai — 2026-11-27

Đã có `POST /auth/register`, `POST /auth/register/verify`, `POST /auth/login`, `POST /auth/refresh`; user chỉ được tạo sau verify. Verify và login trả access JWT có `sub` trong JSON, đồng thời đặt refresh token trong cookie HttpOnly `refreshToken`. JWT không được ghi vào database; PostgreSQL chỉ giữ hash refresh token trong bảng `refresh_tokens` hiện có. AuthGuard xác minh JWT stateless; database chỉ được truy vấn khi tạo/rotate/revoke refresh session.

Refresh cookie persistent, HttpOnly, SameSite=Lax, Path=/auth; đóng trình duyệt không xóa phiên. Khi mở ứng dụng, client dùng access JWT trong localStorage để tải hồ sơ; nếu JWT hết hạn, interceptor gọi `POST /auth/refresh` bằng credentials/cookie rồi lưu JWT mới. Backend chỉ cấp JWT sau khi hash cookie token và đối chiếu với row chưa dùng trong PostgreSQL. Rotation thay token trong transaction; replay thu hồi cả family. Refresh không đọc token từ body.

Migration được tạo tại `drizzle/20261127012549_wonderful_vulcan/migration.sql` và chưa chạy. Migration thêm các cột family/rotation vào `refresh_tokens` hiện có, backfill mỗi refresh token cũ thành family riêng với hạn tuyệt đối hiện tại; tài khoản đã tồn tại được đánh dấu verified theo `created_at` để tiếp tục đăng nhập. Cần áp dụng migration trước khi dùng login/refresh trên database.

### Cập nhật verify và cổng local — 2026-11-27

Sau khi OTP hợp lệ và tạo user thành công, backend tạo refresh session theo cùng cơ chế với login. `POST /auth/register/verify` trả access JWT trong JSON và refresh token qua cookie HttpOnly `refreshToken`; database chỉ lưu hash refresh token. Backend API dùng cổng 3000. Frontend dev dùng cổng 3001 để tránh tranh cổng; CORS cho phép `http://localhost:3001`.

Đã kiểm chứng typecheck, test, lint, format check và build. Chưa kiểm thử Resend API thật, HTTP qua browser thật hoặc áp dụng migration trên database.


### Kết quả logout 2026-12-08

Đã triển khai endpoint; các phần thiết kế cũ gọi logout là dự kiến được thay thế
bởi mục Bổ sung logout thực tế ở đầu README. Typecheck, lint, format check của
file thay đổi và build đạt; toàn backend 429/429 tests đạt. Browser/API/DB thật:
Origin sai 403, cookie thiếu/lặp 204, logout bằng token cũ revoke cả token kế nhiệm,
access JWT bị guard từ chối ngay, thiết bị khác vẫn active; 4 lần race refresh và
logout không còn token active. Browser xóa cookie/access và reload không khôi
phục phiên. Chỉ tạo tài khoản test tạm, đã xóa; không migration hoặc dữ liệu giả
trong ứng dụng.

## Cập nhật xác minh OTP — 2026-12-12

Đăng ký từ chối mật khẩu dưới 8 ký tự Unicode; mật khẩu cũ ngắn hơn vẫn có thể đăng nhập. Nếu gửi email OTP thất bại, Auth xóa cooldown theo `jti` để frontend thử lại ngay. Khi OTP hợp lệ, Redis đặt atomic dấu `jti` đã dùng và fingerprint SHA-256 của secret, cả hai có TTL bằng thời gian còn lại của verification token; không lưu secret thô. Không cần ENV hoặc migration mới.
