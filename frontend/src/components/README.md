# src/components

## Chợ Nihongo — 2026-12-14

LearningHeader thêm tab `market` trỏ `/market`. LearningIcon bổ sung market/cart/search/check,
vẫn thuần props và không import feature. Giao diện dùng riêng của chợ nằm trong
`features/market/components`; chi tiết tại [Market README](../features/market/README.md).

LearningHeader giữ tab Tổng quan, Từ vựng, Ngữ pháp, Quiz và Chợ Nihongo. Chỉ bỏ
hai tab Bài học và Tiến độ; trang `/` vẫn mở dashboard và đánh dấu Tổng quan.
Nút đăng xuất luôn nằm cạnh avatar; avatar admin mở menu chỉ có liên kết Quản trị.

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
| LearningHeader | active? | Menu điều hướng dùng chung cho dashboard và các trang học; không giữ state nghiệp vụ |

Component shared không có state nghiệp vụ. Form gắn aria-invalid/describedby và focus field lỗi; keyboard focus rõ, reduced-motion, input 16px trên mobile.

Chỉ component dùng giữa nhiều feature hoặc toàn ứng dụng đặt tại đây. Component chỉ dùng lại trong một feature nằm trong `src/features/<feature>/components/`.

Tại frontend: npm run typecheck, npm run lint, npm test, npm run build. Kiểm tra form sai/đúng, loading, thông báo lỗi, OTP hết hạn/thiếu phiên, refresh đồng thời và logout. Backend auth hiện chưa có implementation; test dùng adapter giả, không chứng minh gửi email hoặc kết nối API thật.

## Redesign xanh biển sáng — 2026-12-07

Thiết kế được người dùng yêu cầu: sky-blue sáng, rounded/tactile controls, sidebar desktop và tab mobile; linh vật chó original trong public/images/mascot-dog.png. Auth có lại mô tả tự nhiên, các trang trong giữ ít chữ và đầy đủ dữ liệu/trạng thái. Phạm vi/sơ đồ/kiểm chứng ở mục Redesign của Frontend README. Thay quy ước trắng/than/đỏ cam cũ bằng styles/learning-theme.css và CSS module tương ứng; không đổi API, DB, scoring, request hoặc auth. Mascot (Next Image) và LearningIcon (SVG) là UI thuần qua props, không có hook/side effect mới.

## Nâng cấp chiều sâu giao diện — 2026-12-08

Tiếp tục yêu cầu trực tiếp của người dùng: thẻ chủ đề hai cột, màu phụ theo tile,
đường chặng uốn nhẹ (mobile thẳng), preview icon 5 trò, cảnh chó xanh/cloud/bệ
đảo bằng LearningScene dùng Mascot hiện có. Shared component chỉ nhận compact và
preload, aria-hidden, không hook/state/dependency hoặc API mới. Auth giữ copy tự
nhiên, navigation và màn chơi dùng cùng bề mặt/nút nổi. Trạng thái và dữ liệu
hiện có giữ nguyên; thiết kế và kiểm chứng ở Frontend README, mục Nâng cấp chiều sâu.

## Đăng xuất trên giao diện học — đã triển khai 2026-12-08

LearningHeader nhận accountAction qua props, không import feature. Các route
học và Dashboard truyền LogoutButton thuộc Auth. Nút ở cuối sidebar desktop,
cạnh tài khoản trên tablet và trên phải header mobile. LogoutButton dùng lại
useAuth/useAuthRequest; yêu cầu logout vẫn chạy sau khi guard unmount màn học.
Cờ logoutUnconfirmed trong store chỉ là trạng thái UI, không credential, không
persist; Login hiển thị LogoutFeedback/retry nếu server chưa xác nhận. Đăng nhập
thành công xóa cảnh báo. Không thêm dependency hoặc custom hook.
Kiểm chứng: typecheck/lint/build đạt, Node 39/40 (lỗi timeout register cũ);
browser mock kiểm tra 5 route ở desktop/mobile, lỗi/retry và token xóa đạt;
browser/API/DB thật xác nhận cookie xóa, access/refresh bị từ chối, reload vẫn
đăng xuất, phiên thiết bị khác giữ nguyên. Tài khoản kiểm thử tạm đã được xóa.
