# Admin quiz

## Thiết kế đã duyệt — 2026-12-15

Người dùng duyệt triển khai cả Quiz, Từ vựng và Ngữ pháp trong một đợt, override
việc chờ duyệt riêng từng task của plan trước. Có review cuối sau code.

Quản trị quiz công khai do hệ thống sở hữu (ownerId NULL), gồm custom A–D và vocabulary gắn từ chung. Không sửa quiz cá nhân. Tạo draft, xem trước, cập nhật metadata/nội dung nguyên bộ trong transaction theo expectedUpdatedAt. Không đổi quizType sau khi tạo. Publish yêu cầu ít nhất một câu/từ hợp lệ; câu A–D đủ bốn lựa chọn và đáp án. Giữ ID câu cũ khi sửa, remove chỉ câu đã bỏ trong cùng quiz; không hard delete quiz. Vocabulary quiz liên kết trực tiếp quiz_words, không sao chép kho cá nhân.

Controller → Service → Repository; AuthGuard → RolesGuard và @Roles('admin').
GET list có page/pageSize (1..100)/search/status/level; mọi filter áp dụng trong
subquery SELECT ID với order ổn định trước JOIN. Response page/total; không N+1.
DTO whitelist và Swagger; exception service từ ErrorCode, không lộ lỗi SQL.
PUT cần expectedUpdatedAt; khóa row và tăng updatedAt tối thiểu 1ms. Thao tác
nested còn kiểm tra parent ID. Import/quan hệ/câu hỏi lỗi rollback toàn bộ.

```mermaid
sequenceDiagram
    actor A as Admin
    participant UI as Giao diện quản trị
    participant C as Controller và Guard
    participant S as Service
    participant R as Repository
    participant DB as PostgreSQL
    A->>UI: Soạn nội dung và lưu hoặc xuất bản
    UI->>C: Gửi JWT, DTO và updatedAt
    C->>C: Verify JWT role admin và validate input
    C->>S: Gọi use case
    S->>R: Kiểm tra quan hệ và lưu transaction
    R->>DB: Khóa row, kiểm tra version và ghi dữ liệu
    alt Hợp lệ
        DB-->>R: Commit dữ liệu và liên kết
        S-->>UI: Nội dung đã lưu
    else Sai quan hệ hoặc xung đột
        DB-->>R: Không ghi hoặc rollback
        S-->>UI: 400, 404 hoặc 409 an toàn
    end
```

## File, dependency và kiểm chứng

Thêm admin-quiz.controller.ts, .service.ts, .repository.ts, dto/ và test đối
xứng; sửa module wiring, README và schema liên quan. Không thêm dependency.
Migration chỉ chứa status/version/index đã nêu; sinh và kiểm tra trên PostgreSQL
tạm trước, không tự áp dụng database ứng dụng khi chưa được yêu cầu.
Frontend trong feature admin thêm screens/components/hooks/schema/service riêng;
route mỏng. Tái sử dụng useAdminList, Drawer/Pagination/ListState/Button.
Hook editor giữ values/dirty/pending/error, AbortController cleanup; warning khi
đóng chưa lưu. Loading/error/empty/retry, keyboard và responsive desktop/mobile.

Backend/frontend typecheck, lint, test, build; HTTP 401/403/admin/DTO/OpenAPI,
PostgreSQL phân trang/rollback/concurrency/quan hệ và reader không lộ draft;
browser soạn/lưu/preview/import/4 dạng bài, rồi review lại. Không sửa file ngoài
phạm vi, không refactor/format hàng loạt, giữ working tree của người dùng.

## Kết quả

Đã triển khai; xem [kiểm chứng và review](../../../../../docs/testing/ADMIN_LEARNING_REPORT.md). Hai migration learning chưa áp dụng database ứng dụng.
