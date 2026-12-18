# Resend adapter (giữ đường dẫn hiện có)

Đã thay transport sang Resend theo yêu cầu ngày 2026-12-12. Giữ nguyên thư mục và các hàm email hiện có. Đọc [email README](../README.md) và [backend AGENTS](../../../../AGENTS.md).

- ResendEmailModule tạo SDK client qua RESEND_CLIENT, đăng ký ResendEmailSender cho EMAIL_SENDER. Interface nằm trong email/interfaces/email.interface.ts.
- Mặc định tắt. Khi bật dùng `envConfig.email`; module không đọc env trực tiếp. Không gọi API lúc startup.
- Mỗi request gửi HTML/text đã render, một người nhận, `EMAIL_FROM` và `AbortSignal.timeout(RESEND_TIMEOUT_MS)`. Không hỗ trợ attachment hoặc URL nội dung tùy ý.
- Chỉ trả messageId nếu Resend trả email ID. Lỗi API/timeout trả EMAIL_UNAVAILABLE; không chuyển raw lỗi upstream hoặc API key ra ngoài/log.
- Không retry tự động: timeout có thể xảy ra sau khi Resend đã nhận request.

Test mock Resend SDK, không gọi dịch vụ thật. API key chỉ nằm trong env local bị Git bỏ qua; không kiểm tra bằng cách gửi thư thật.
