# src/stores

## Admin role — 2026-12-14

setUser giữ role user/admin trong whitelist profile khi có; không tự gán admin khi
thiếu role. Không thay token, auth queue hoặc persist. Role client chỉ điều khiển UI.

## Thiết kế đã duyệt

Người dùng duyệt triển khai auth, gọi API trực tiếp và thiết kế giao diện ngày 2026-11-25. Auth Store global dùng Zustand: user, status, setUser, clearSession; không token, OTP, password, persist/devtools. Store client không dùng làm bằng chứng phân quyền server.

Sau sửa lỗi review: status có checking, profile-pending, authenticated, unauthenticated. Action setProfilePending xóa user cũ và đánh dấu credential đã được chấp nhận nhưng hồ sơ chưa tải xong. Token vẫn ở closure của feature auth, không nằm trong store. Thành phần dùng store phải chỉ coi authenticated là đã có User, và có thể dùng use-auth.retryProfile ở trạng thái profile-pending.

Trạng thái: đã triển khai; kết quả kiểm chứng tại Frontend README. Đọc [Frontend README](../../README.md) và hướng dẫn gần nhất.

## Kiểm chứng

Tại frontend: npm run typecheck, npm run lint, npm test, npm run build. Kiểm tra form sai/đúng, loading, thông báo lỗi, OTP hết hạn/thiếu phiên, refresh đồng thời và logout. Backend auth hiện chưa có implementation; test dùng adapter giả, không chứng minh gửi email hoặc kết nối API thật.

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
