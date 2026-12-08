# Shared components

## `BrandLoadingState`

Loading state dùng chung ở route, dashboard guard và Vocabulary API. Component hiển thị logo NihongoHub nhấp nháy mờ, thông báo loading và nút `Tải lại trang`.

- File: `brand-loading-state.tsx`.
- Props: `label` là thông báo được đọc qua vùng `role="status"`; `variant` tùy chọn (`route`, `topics`, `topic`) chọn cách trình bày.
- Nút tải lại gọi `window.location.reload()` để tải lại tài liệu hiện tại.
- Không có hook, state nội bộ, request hoặc dependency mới.
- Animation tự tắt theo `prefers-reduced-motion`; logo và nút vẫn có focus outline.

## Redesign xanh biển sáng — 2026-12-07

Thiết kế được người dùng yêu cầu: sky-blue sáng, rounded/tactile controls, sidebar desktop và tab mobile; linh vật chó original trong public/images/mascot-dog.png. Auth có lại mô tả tự nhiên, các trang trong giữ ít chữ và đầy đủ dữ liệu/trạng thái. Phạm vi/sơ đồ/kiểm chứng ở mục Redesign của Frontend README. Thay quy ước trắng/than/đỏ cam cũ bằng styles/learning-theme.css và CSS module tương ứng; không đổi API, DB, scoring, request hoặc auth. Mascot (Next Image) và LearningIcon (SVG) là UI thuần qua props, không có hook/side effect mới.

## Nâng cấp chiều sâu giao diện — 2026-12-08

Tiếp tục yêu cầu trực tiếp của người dùng: thẻ chủ đề hai cột, màu phụ theo tile,
đường chặng uốn nhẹ (mobile thẳng), preview icon 5 trò, cảnh chó xanh/cloud/bệ
đảo bằng LearningScene dùng Mascot hiện có. Shared component chỉ nhận compact và
preload, aria-hidden, không hook/state/dependency hoặc API mới. Auth giữ copy tự
nhiên, navigation và màn chơi dùng cùng bề mặt/nút nổi. Trạng thái và dữ liệu
hiện có giữ nguyên; thiết kế và kiểm chứng ở Frontend README, mục Nâng cấp chiều sâu.
