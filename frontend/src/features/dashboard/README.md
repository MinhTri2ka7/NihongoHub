# Feature Dashboard

## Mục đích và phạm vi

Dashboard hiển thị tổng quan học tập tại route `/`. Route và guard đăng nhập vẫn do `src/app/page.tsx` sở hữu; feature sở hữu giao diện dashboard. Các danh sách Bài học và Quiz lấy dữ liệu thật từ API. Chưa có API mục tiêu/tiến độ học hoặc lịch sử học nên những phần đó vẫn hiển thị trạng thái rỗng, không tạo số liệu giả.

## Cấu trúc

```text
src/features/dashboard/
├── README.md
├── components/
│   ├── dashboard-catalogs.tsx
│   ├── dashboard-catalogs.module.css
│   └── weekly-progress.tsx
├── hooks/
│   └── use-dashboard-catalogs.ts
├── services/
│   └── dashboard.service.ts
└── screens/
    └── dashboard.tsx
```

- `screens/dashboard.tsx`: ghép menu dùng chung, mục tiêu và hoạt động gần đây; nhúng danh sách bài học/quiz.
- `services/dashboard.service.ts`: gọi `GET /grammar/topics`, `GET /vocabulary/quizzes`, `GET /quizzes`; chuyển response metadata thành model hiển thị, giữ phần quiz endpoint thành công nếu nguồn còn lại lỗi và xen kẽ quiz từ vựng/quiz A–D. Không tạo dữ liệu tiến độ.
- `hooks/use-dashboard-catalogs.ts`: tải độc lập danh sách bài học/quiz, quản lý loading/error/retry riêng, hủy request khi component unmount.
- `components/dashboard-catalogs.tsx`: hiển thị tối đa ba chủ đề Ngữ pháp và ba quiz; liên kết tới route học, trang đầy đủ, trạng thái loading/error/empty.
- `components/dashboard-catalogs.module.css`: thẻ responsive, focus rõ; hover gạch chân tiêu đề.
- `components/weekly-progress.tsx`: khung tiến độ tuần; hiện trạng thái rỗng tới khi có API dữ liệu thật.
- `src/components/layout/learning-header.tsx`: menu dùng chung dashboard và trang học.
- `src/app/dashboard-guard.tsx`: bảo vệ route và kiểm tra trạng thái đăng nhập; nếu phiên đã xác thực nhưng hồ sơ còn chờ, giữ loading 5 giây trước khi hiện nút thử tải lại/đăng xuất trong khung than đậm, màu nhấn đỏ cam.

## State, hook và component

Custom hook: `useDashboardCatalogs()` không nhận tham số; trả dữ liệu bài học/quiz, state tải/lỗi độc lập, và callback thử lại cho mỗi danh sách. Hai effect gửi GET qua protected API client, truyền `AbortSignal` và hủy request khi rời màn. Component dùng riêng của Dashboard; không thêm component dùng chung.

Danh sách Chủ đề Ngữ pháp dùng `GET /grammar/topics`; danh sách Quiz gộp quiz từ vựng (`GET /vocabulary/quizzes`) và trắc nghiệm tự soạn (`GET /quizzes`). Các API đều cần phiên xác thực. Lỗi ở một danh sách không làm mất dữ liệu danh sách còn lại; hai API quiz được xử lý độc lập, nếu một nguồn lỗi thì hiện dữ liệu nguồn còn lại cùng thông báo thử lại. Quiz từ vựng và A–D được xen kẽ để một loại không chiếm hết ba thẻ đầu. Metadata quiz hỗ trợ đếm câu/từ và type; không tải chi tiết toàn bộ câu hỏi trên trang chủ.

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

Kiểm chứng bằng `npm run typecheck` và `npm run lint`; kiểm tra route `/` vẫn đi qua guard, menu shared vẫn xuất hiện, API chỉ gọi sau khi dashboard được render trong phiên đã xác thực. Tiến độ/hoạt động vẫn chờ API backend riêng. Không đổi xác thực, DB hay dữ liệu nghiệp vụ.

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
