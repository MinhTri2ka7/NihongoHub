# src/components

## Thiết kế đã duyệt

Button, FormField, PasswordInput, FormMessage, Brand và LearningHeader là thành phần dùng chung; không import feature. AuthLayout thuộc riêng `features/auth/components/`. CSS trắng/than đậm, điểm nhấn đỏ cam, góc 3px, font hệ thống, chữ form lớn và focus rõ.

Trạng thái: đã triển khai; kết quả kiểm chứng tại Frontend README. Đọc [Frontend README](../../README.md) và hướng dẫn gần nhất.

## Kiểm chứng

Thiết kế cập nhật theo yêu cầu người dùng: hiện đại hơn, giảm chữ nhỏ/mô tả. Brand bỏ tagline; AuthLayout dùng mảng than đậm và minh họa thẻ kana bằng CSS, bỏ đoạn giới thiệu dài. Form và link chính 16px, tiêu đề lớn, góc bo 3px. Giữ props và hành vi tương tác hiện tại; không thêm dependency.

AuthLayout (nay thuộc feature Auth) phủ toàn viewport, không có khung giới hạn 1200px hoặc viền ngoài. Header/footer nằm trên hai cột màu ở desktop, về luồng trang bình thường ở mobile. Theo phản hồi form còn nhỏ, form tăng tối đa 560px, tiêu đề 42–56px, input/nút 68px trên desktop và 60px trên mobile. Props và nghiệp vụ không thay đổi.

| Component | Props chính | Hành vi |
| --- | --- | --- |
| Button | ButtonHTMLAttributes, pending | Disabled khi pending, aria-busy, không tự gọi API |
| FormField | id, label, error, hint, children | htmlFor/ID, mô tả lỗi/hint cho input |
| PasswordInput | InputHTMLAttributes | Toggle text/password, aria-pressed và aria-controls, không lưu mật khẩu vào state |
| FormMessage | message, success | role alert cho lỗi, status cho thành công; không render HTML API |
| Brand | Không có | Link về trang chủ, nhãn truy cập đầy đủ |
| LearningHeader | active | Menu điều hướng dùng chung giữa dashboard và các trang học; tab Quiz mở `/quiz`; đánh dấu tab hiện hành, không giữ state nghiệp vụ |

Component shared không có state nghiệp vụ. Form gắn aria-invalid/describedby và focus field lỗi; keyboard focus rõ, reduced-motion, input 16px trên mobile.

Chỉ component dùng giữa nhiều feature hoặc toàn ứng dụng đặt tại đây. Component chỉ dùng lại trong một feature nằm trong `src/features/<feature>/components/`.

Tại frontend: npm run typecheck, npm run lint, npm test, npm run build. Kiểm tra form sai/đúng, loading, thông báo lỗi, OTP hết hạn/thiếu phiên, refresh đồng thời và logout. Backend auth hiện chưa có implementation; test dùng adapter giả, không chứng minh gửi email hoặc kết nối API thật.
