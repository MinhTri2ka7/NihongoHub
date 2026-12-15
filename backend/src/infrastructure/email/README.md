# Email infrastructure

## Thay transport sang Resend — được duyệt 2026-12-12

Giữ nguyên cấu trúc thư mục, `EmailService`, các hàm `sendCode`,
`sendVerifyEmailCode`, `sendStudyReminder`, DTO và ba template. Thay Nodemailer
SMTP adapter bằng Resend SDK trong adapter hiện có; cấu hình bằng
`EMAIL_ENABLED`, `RESEND_API_KEY`, `EMAIL_FROM` và `RESEND_TIMEOUT_MS`. API key
chỉ nằm trong `backend/.env.local` (được Git ignore), không ghi vào source,
`.env.example`, tài liệu hay log. Không gửi email thật trong kiểm tra.

```mermaid
sequenceDiagram
    participant A as AuthService
    participant E as EmailService
    participant T as Template HBS
    participant R as Resend adapter
    participant API as Resend Email API
    A->>E: Gửi OTP xác minh
    E->>T: Validate dữ liệu và render HTML/text
    T-->>E: Nội dung email đã render
    E->>R: Gửi message qua EMAIL_SENDER
    R->>API: HTTPS request dùng RESEND_API_KEY
    alt Resend chấp nhận yêu cầu
        API-->>R: Email ID
        R-->>E: messageId
        E-->>A: Xác nhận tiếp nhận
    else API lỗi hoặc timeout
        API-->>R: Lỗi upstream
        R-->>E: EMAIL_UNAVAILABLE an toàn
        E-->>A: Báo gửi thất bại
    end
```

Dependency: thay `nodemailer` bằng `resend@6.44.0` (SDK chính thức, Node.js >=20,
tương thích runtime Node 24). Tiêu chí hoàn thành: gửi giữ nguyên contract/HTML/text,
Resend error/timeout được chuẩn hóa, env validate mà không lộ key, dependency và
tài liệu không còn mô tả SMTP là transport đang hoạt động.

## Hiện trạng và phạm vi đã duyệt

Resend thay Nodemailer ngày 2026-12-12; ba template HBS và contract `EmailService` được giữ nguyên. Auth dùng `sendVerifyEmailCode` cho OTP đăng ký và `sendCode` cho mã khôi phục mật khẩu; mã khôi phục dùng template chung, không tạo endpoint gửi thư tự do. Không có scheduler nhắc học. Đọc [AGENTS backend](../../../AGENTS.md), [README backend](../../../README.md) và [tài liệu backend](../../../../docs/backend/README.md).

## Trách nhiệm

- `email.module.ts`: import ResendEmailModule và export EmailService cho module nghiệp vụ.
- `email.service.ts`: nhận input, gọi DTO validate, render rồi gửi qua interface EmailSender.
- `dto/send-template-email.dto.ts`: validate một mailbox, template, payload và HTTPS study URL. Không nhận đường dẫn template tùy ý.
- `email-template.service.ts`: allowlist ba template, đọc HBS cạnh file source/compiled, render với strict và HTML escaping mặc định, tạo subject/text tĩnh theo loại.
- `interfaces/email.interface.ts`: EMAIL_SENDER DI token, EmailSender, các input và result.
- `nodemailer/`: giữ nguyên đường dẫn adapter hiện có theo yêu cầu; các file bên trong dùng Resend SDK, xem [README adapter](nodemailer/README.md).
- `templates/`: send-code.hbs, study-reminder.hbs, verify-email-code.hbs. Template là asset copy qua Nest CLI sang dist cùng đường dẫn tương đối; dùng parser HTML khi format HBS để giữ DOCTYPE.

## Public contract

Module gọi import EmailModule rồi inject EmailService. Ba method trả `Promise<{ messageId: string }>`:

| Method | Input |
| --- | --- |
| sendCode | to, code, expiresInMinutes |
| sendVerifyEmailCode | to, code, expiresInMinutes |
| sendStudyReminder | to, name, lessonTitle, studyUrl |

- to: một email hợp lệ, tối đa 254 ký tự, không CR/LF hoặc danh sách người nhận.
- code: chuỗi đúng 6 chữ số, giữ số 0 đầu; expiresInMinutes: số nguyên 1–60. Caller/auth sở hữu TTL thật, sinh mã, chống replay và giới hạn gửi; email chỉ trình bày nội dung.
- name: 1–120, lessonTitle: 1–200 ký tự sau trim; studyUrl: HTTPS, tối đa 2048, không credentials/CR/LF. Không tải tài nguyên từ URL này.
- Payload từ chối field ngoài contract. Nội dung người dùng được escape qua HBS, không triple-stash.
- Cả HTML và text đều có nội dung cần thiết. Branding mẫu theo sender được yêu cầu: Đâu Nè!

Ví dụ sử dụng khi caller đã có nghiệp vụ hợp lệ (không phải endpoint gửi tự do):

```ts
await email.sendVerifyEmailCode({
  to: 'learner@example.com',
  code: '012345',
  expiresInMinutes: 5,
});
await email.sendStudyReminder({
  to: 'learner@example.com',
  name: 'An',
  lessonTitle: 'Hiragana cơ bản',
  studyUrl: 'https://example.com/learn',
});
```

## Cấu hình

Tất cả source đọc qua envConfig tại [config](../../config/README.md). `EMAIL_ENABLED` mặc định false. `RESEND_API_KEY` được lưu trong `.env.local` bị Git ignore; `.env.example` chỉ có khóa trống.

| Biến | Contract |
| --- | --- |
| EMAIL_ENABLED | true/false, mặc định false |
| RESEND_API_KEY | API key bắt buộc khi bật; không log hoặc trả ra ngoài |
| EMAIL_FROM | Một mailbox hoặc Tên hiển thị <email> |
| RESEND_TIMEOUT_MS | Deadline request 1–120000 ms, mặc định 15000 |
| AUTH_EMAIL_VERIFICATION_KEY | Tùy chọn đến khi auth được tích hợp; khi có là 64 ký tự hex/32 byte; envConfig.auth.emailVerificationKey |

Khóa xác minh tách biệt JWT secret; AuthVerificationTokenService trong module auth dùng để mã hóa/phát hành verification token. Khóa này không dùng cho Resend. Xem [README auth](../../module/auth/README.md) để biết luồng OTP hiện tại.

## Luồng

```mermaid
sequenceDiagram
    participant F as Module nghiệp vụ
    participant E as EmailService
    participant D as DTO và template HBS
    participant N as Resend SDK
    participant S as Resend Email API
    F->>E: Gửi loại email, người nhận và dữ liệu
    E->>D: Validate và render template trong allowlist
    alt Đầu vào hợp lệ và template có sẵn
        D-->>E: HTML và text đã render
        E->>N: Gửi nội dung qua EmailSender
        N->>S: HTTPS request với API key và deadline
        alt API chấp nhận yêu cầu
            S-->>N: Email ID
            N-->>E: MessageId
            E-->>F: Kết quả tiếp nhận
        else API từ chối, timeout hoặc lỗi mạng
            N-->>E: Exception EMAIL_UNAVAILABLE an toàn
            E-->>F: Báo gửi thất bại
        end
    else Đầu vào không hợp lệ hoặc template lỗi
        E-->>F: BAD_REQUEST hoặc EMAIL_UNAVAILABLE
    end
```

## Lỗi và kiểm chứng

Input sai: BadRequestException/BAD_REQUEST. Tắt email, Resend trả lỗi, timeout, thiếu email ID hoặc template không đọc/render được: ServiceUnavailableException/EMAIL_UNAVAILABLE. Không log payload, người nhận, mã, raw cause hoặc credentials; chỉ trả messageId.

Resend chấp nhận API request không bảo đảm thư vào inbox. Không retry tự động để tránh gửi trùng khi kết quả mạng chưa rõ. SDK không gọi mạng lúc startup; request gửi dùng AbortSignal timeout.

Dependency khóa: resend 6.44.0, handlebars 4.7.10; Node 24, Nest 12, TypeScript strict ESM. SDK chính thức Resend hỗ trợ Node.js từ 20 và request AbortSignal.

Kiểm chứng: cập nhật test adapter và config để mock Resend, kiểm tra validation, escaping, lỗi không lộ dữ liệu, deadline và DI. Không gửi email thật; cấu hình/key hợp lệ không chứng minh domain sender đã xác minh hoặc email đến inbox.

Các file adapter hiện ở thư mục `nodemailer/` để giữ nguyên cấu trúc đã yêu cầu; không còn dependency hoặc kết nối Nodemailer/SMTP. File giữ tên hiện có: `sendmail.service.ts`, `email.module.ts`, `email.tokens.ts`.
