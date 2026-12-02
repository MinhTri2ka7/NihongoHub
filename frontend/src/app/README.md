# src/app

## Thiết kế đã duyệt

Người dùng duyệt triển khai auth, gọi API trực tiếp và thiết kế giao diện ngày 2026-11-25. Route mỏng: trang chủ, layout, loading/error/404 và năm trang auth; không có API giả hoặc backend proxy.

Route `/` hiển thị dashboard tiếng Việt với trạng thái rỗng khi chưa có dữ liệu học tập; không dùng dữ liệu demo tĩnh. Dashboard chưa có API tiến độ riêng; các route auth giữ nguyên. Đọc [Frontend README](../../README.md) và hướng dẫn gần nhất.

Route `/` giữ guard đăng nhập và gọi `src/features/dashboard/screens/dashboard.tsx`; `/vocabulary` và `/vocabulary/[topicId]` gọi các screen của Vocabulary; `/quiz` gọi danh sách Quiz từ API, còn `/quiz/[quizId]` lấy quiz theo ID từ API rồi chọn screen tương ứng. Câu hỏi trong quiz từ vựng có thể là trắc nghiệm hoặc tự luận xen kẽ trong cùng lượt; quiz tự soạn chỉ có A–D. Cả hai route quiz giữ guard đăng nhập và menu `LearningHeader`. Năm auth routes là route mỏng, mỗi route gọi một file riêng trong `features/auth/screens/`. Auth layout và provider thuộc feature Auth. Menu học dùng chung nằm tại `src/components/layout/learning-header.tsx` và hiện trên dashboard, trang từ vựng và Quiz. `src/components/shared/brand-loading-state.tsx` dùng ở route, guard và Vocabulary; logo nhấp nháy mờ, nút tải lại tải lại tài liệu hiện tại. Dashboard hiện thông báo trạng thái rỗng; nội dung Quiz và Vocabulary lấy từ API.

### Bảo vệ dashboard sau đăng nhập — đã triển khai

Route `/` kiểm tra `status` trong Zustand trên client. `checking` hiện trạng thái chờ; `profile-pending` giữ trạng thái loading 5 giây rồi mới hiện thao tác thử tải hồ sơ/đăng xuất trong khung than đậm và đỏ cam; `authenticated` mới render dashboard; `unauthenticated` được chuyển đến `/login`. AuthProvider khởi động khôi phục phiên bằng refresh cookie và xác minh hồ sơ trước khi route quyết định. Đăng nhập chỉ điều hướng về `/` sau khi login và `GET /users/me` hoàn tất. Đây là điều hướng bảo vệ giao diện; không phải server-side authorization. Dashboard không giả lập tiến độ; dữ liệu riêng cần được backend kiểm tra quyền khi API được bổ sung.

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant Page as Route trang chủ
    participant Store as Zustand auth
    participant Auth as Auth provider
    participant API as Backend
    User->>Page: Truy cập trực tiếp `/`
    Page->>Store: Đọc trạng thái phiên
    Auth->>API: Khôi phục phiên và tải hồ sơ
    alt Hồ sơ hợp lệ
        API-->>Auth: Trả User
        Auth->>Store: Đặt authenticated
        Store-->>Page: Cho phép render dashboard
    else Không có phiên hợp lệ
        API-->>Auth: Từ chối refresh hoặc hồ sơ
        Auth->>Store: Đặt unauthenticated
        Store-->>Page: Chuyển đến `/login`
    else Hồ sơ lỗi tạm thời
        API-->>Auth: Lỗi tải hồ sơ
        Auth->>Store: Giữ profile-pending
        Store-->>Page: Hiện thử lại, chưa render dashboard
    end
```

## Kiểm chứng

Trang chủ hiển thị trạng thái rỗng thay cho số liệu, bài học và quiz giả. Route `/quiz` chỉ có quiz đã publish từ API, tìm kiếm/lọc và phân trang 5 mục/trang. Màn làm bài lấy từ hoặc câu hỏi từ backend; quiz từ vựng trộn câu trắc nghiệm/tự luận, quiz tự soạn chỉ có A–D. Giao diện responsive, font hệ thống thống nhất.

Tại frontend: `npm run typecheck`, `npm run lint`, `npm run build` là các lệnh kiểm tra chính. Tìm kiếm/lọc chủ đề và quiz dùng dữ liệu API; dashboard chưa có API tiến độ.
