# Shared components

## `BrandLoadingState`

Loading state dùng chung ở route, dashboard guard và Vocabulary API. Component hiển thị logo NihongoHub nhấp nháy mờ, thông báo loading và nút `Tải lại trang`.

- File: `brand-loading-state.tsx`.
- Props: `label` là thông báo được đọc qua vùng `role="status"`; `variant` tùy chọn (`route`, `topics`, `topic`) chọn cách trình bày.
- Nút tải lại gọi `window.location.reload()` để tải lại tài liệu hiện tại.
- Không có hook, state nội bộ, request hoặc dependency mới.
- Animation tự tắt theo `prefers-reduced-motion`; logo và nút vẫn có focus outline.
