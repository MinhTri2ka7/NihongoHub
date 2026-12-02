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
