# Feature Dashboard

## Mục đích và phạm vi

Dashboard hiển thị tổng quan học tập tại route `/`. Route và guard đăng nhập vẫn do `src/app/page.tsx` sở hữu; feature sở hữu giao diện dashboard. Chưa có API tiến độ nên màn hình hiển thị trạng thái rỗng, không tạo số liệu hoặc bài học giả.

## Cấu trúc

```text
src/features/dashboard/
├── README.md
├── components/
│   └── weekly-progress.tsx
└── screens/
    └── dashboard.tsx
```

- `screens/dashboard.tsx`: ghép menu dùng chung, mục tiêu, hoạt động gần đây, bài học và quiz; khi chưa có dữ liệu hiện thông báo rỗng và liên kết sang Vocabulary/Quiz.
- `components/weekly-progress.tsx`: khung tiến độ tuần; hiện trạng thái rỗng tới khi có API dữ liệu thật.
- `src/components/layout/learning-header.tsx`: menu dùng chung dashboard và trang học.
- `src/app/dashboard-guard.tsx`: bảo vệ route và kiểm tra trạng thái đăng nhập; nếu phiên đã xác thực nhưng hồ sơ còn chờ, giữ loading 5 giây trước khi hiện nút thử tải lại/đăng xuất trong khung than đậm, màu nhấn đỏ cam.

## State, hook và component

Dashboard hiện không có state tương tác hoặc custom hook; không chứa dữ liệu học tập giả và chưa gọi API tiến độ. Khi backend có contract tổng quan, service/query và state sẽ được bổ sung theo contract đó.

## Luồng và kiểm chứng

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant Route as Route `/`
    participant Guard as Guard đăng nhập
    participant Screen as Dashboard screen
    User->>Route: Mở trang chủ
    Route->>Guard: Kiểm tra trạng thái phiên
    alt Đã đăng nhập
        Guard->>Screen: Render dashboard
        Screen-->>User: Hiển thị dữ liệu API hoặc trạng thái rỗng
    else Chưa xác thực
        Guard-->>User: Chuyển về `/login`
    end
```

Kiểm chứng bằng `npm run typecheck` và `npm run lint`; kiểm tra route `/` vẫn đi qua guard và menu shared vẫn xuất hiện. Không đổi xác thực hay dữ liệu nghiệp vụ.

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
