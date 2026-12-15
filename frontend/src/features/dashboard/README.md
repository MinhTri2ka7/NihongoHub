# Feature Dashboard

## Trang chủ gọn — đã cập nhật 2026-12-15

Route `/` giữ dashboard Tổng quan, phần chào mừng, mục tiêu, tuần học, tiếp tục học
và danh sách chủ đề/quiz. Chỉ bỏ tab Bài học và Tiến độ khỏi LearningHeader. Widget
thời gian học hôm nay từng báo lỗi được tháo khỏi trang; dashboard không gọi
`GET /progress/overview`. Các màn học vẫn tiếp tục gửi thống kê phiên qua Progress
API. `components/dashboard-progress.tsx` và CSS được giữ lại nhưng không mount.

## Mục đích và phạm vi

Dashboard tại route `/` hiển thị lời chào, phần tiếp tục học, mục tiêu, tuần học và danh sách chủ đề Ngữ pháp/Quiz từ API. Route và guard đăng nhập vẫn do `src/app/page.tsx` sở hữu; feature sở hữu giao diện. Progress API vẫn lưu phiên học, nhưng Dashboard không tải thống kê overview.

## Cấu trúc

```text
src/features/dashboard/
├── README.md
├── components/
│   ├── dashboard-catalogs.tsx
│   ├── dashboard-catalogs.module.css
│   ├── dashboard-progress.tsx
│   └── dashboard-progress.module.css
├── hooks/
│   └── use-dashboard-catalogs.ts
├── services/
│   └── dashboard.service.ts
└── screens/
    └── dashboard.tsx
```

- `screens/dashboard.tsx`: ghép menu dùng chung, các khu vực Tổng quan và danh sách chủ đề Ngữ pháp/quiz.
- `services/dashboard.service.ts`: gọi `GET /grammar/topics`, `GET /vocabulary/quizzes`, `GET /quizzes`; chuyển response metadata thành model hiển thị, giữ phần quiz endpoint thành công nếu nguồn còn lại lỗi và xen kẽ quiz từ vựng/quiz A–D. Không tạo dữ liệu tiến độ.
- `hooks/use-dashboard-catalogs.ts`: tải độc lập danh sách bài học/quiz, quản lý loading/error/retry riêng, hủy request khi component unmount.
- `components/dashboard-catalogs.tsx`: hiển thị tối đa ba chủ đề Ngữ pháp và ba quiz; liên kết tới route học, trang đầy đủ, trạng thái loading/error/empty.
- `components/dashboard-catalogs.module.css`: thẻ responsive, focus rõ; hover gạch chân tiêu đề.
- `components/weekly-progress.tsx`: vùng tuần học với empty state khi chưa có dữ liệu; không gọi API.
- `components/dashboard-progress.tsx` và CSS: widget thời gian học/biểu đồ gần đây chưa mount do API overview đang lỗi.
- `src/components/layout/learning-header.tsx`: menu dùng chung dashboard và trang học.
- `src/app/dashboard-guard.tsx`: bảo vệ route và kiểm tra trạng thái đăng nhập; nếu phiên đã xác thực nhưng hồ sơ còn chờ, giữ loading 5 giây trước khi hiện nút thử tải lại/đăng xuất trong khung than đậm, màu nhấn đỏ cam.

## State, hook và component

Custom hook: `useDashboardCatalogs()` không nhận tham số; trả dữ liệu bài học/quiz, state tải/lỗi độc lập, và callback thử lại cho mỗi danh sách. Hai effect gửi GET qua protected API client, truyền `AbortSignal` và hủy request khi rời màn. Component dùng riêng của Dashboard; không thêm component dùng chung.

Danh sách Chủ đề Ngữ pháp dùng `GET /grammar/topics`; danh sách Quiz gộp quiz từ vựng (`GET /vocabulary/quizzes`) và trắc nghiệm tự soạn (`GET /quizzes`). Các màn bài tập vẫn gửi `POST /progress/sessions`; riêng trang chủ không gọi overview. Các API danh sách cần phiên xác thực. Lỗi ở một danh sách không làm mất dữ liệu danh sách còn lại. Quiz từ vựng và A–D được xen kẽ để một loại không chiếm hết ba thẻ đầu. Metadata quiz hỗ trợ đếm câu/từ và type; không tải chi tiết toàn bộ câu hỏi trên trang chủ.

## Luồng và kiểm chứng

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant Route as Route `/`
    participant Guard as Guard đăng nhập
    participant Screen as Dashboard screen
    participant Catalog as Dashboard catalogs
    participant API as Protected API
    User->>Route: Mở trang chủ
    Route->>Guard: Kiểm tra trạng thái phiên
    alt Đã đăng nhập
        Guard->>Screen: Render dashboard
        Screen->>Catalog: Tải hai danh sách độc lập
        par Chủ đề Ngữ pháp
            Catalog->>API: GET /grammar/topics
            API-->>Catalog: Danh sách chủ đề
        and Quiz luyện tập
            Catalog->>API: GET /vocabulary/quizzes và GET /quizzes
            API-->>Catalog: Metadata hai dạng quiz
        end
        Catalog-->>User: Hiện danh sách, loading, empty hoặc lỗi riêng
    else Chưa xác thực
        Guard-->>User: Chuyển về `/login`
    end
```

Dashboard chỉ hiển thị thống kê server trả về. Ghi session được kích hoạt từ màn hình hoàn tất các luồng học; nếu gửi lỗi, người học có thể retry cùng idempotency key. Thời lượng/số đúng là số tổng hợp client báo nên không dùng để mở khóa hoặc xác thực mastery.

## Tối giản nội dung UI — 2026-12-07

Đã duyệt chỉnh trực tiếp nội dung hiển thị theo yêu cầu người dùng. Phạm vi và sơ đồ tại [Frontend README](../../../README.md): bỏ chữ trang trí/mô tả lặp, giữ dữ liệu thật, hướng dẫn cần thiết, trạng thái/lỗi và hành động; không đổi logic, API, DB, hook hoặc dependency. Kiểm chứng typecheck/lint/test/build và browser desktop/mobile trong cùng task.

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
