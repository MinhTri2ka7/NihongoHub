# Progress API — thống kê phiên học

## HTTP and service tests — added 2026-12-12

Cover bearer authentication, DTO bounds/extra-field rejection, user identity from
JWT, idempotency response forwarding, invalid time zones, correct-count bounds,
overview aggregation and local-week/streak behavior using a fake repository. No live
database is used; cross-request uniqueness races require a disposable PostgreSQL DB.

## Mục đích và phạm vi

Module ghi tóm tắt phiên học đã hoàn tất và tổng hợp dữ liệu cho Dashboard. Mỗi
phiên chỉ lưu loại hoạt động, thời lượng, số lượt trả lời, số đúng và thời điểm
hoàn tất. Không lưu từng câu trả lời, điểm mastery, hàng ôn hoặc trạng thái mở
chặng. Các con số do client gửi lên, được validate và chỉ dùng thống kê cá nhân;
không dùng làm kết quả thi, điều kiện mở khóa hoặc bằng chứng thành thạo.

## API

| Method | Route | Quyền | Mục đích |
| --- | --- | --- | --- |
| `POST` | `/progress/sessions` | Bearer JWT | Ghi nhận một phiên hoàn tất, idempotent theo `clientSessionId` của user |
| `GET` | `/progress/overview?timeZone=` | Bearer JWT | Tổng thời gian hôm nay/tuần, phân bố 7 ngày, chuỗi ngày học và 5 phiên gần nhất |

`POST` nhận `clientSessionId` (UUID), `activityType` (`vocabulary_games`,
`vocabulary_quiz`, `custom_quiz`, `grammar_stage`), `durationSeconds`,
`answeredCount` và `correctCount`. `userId` luôn lấy từ JWT. Server đặt
`completedAt`; `timeZone` được kiểm tra và chỉ dùng để nhóm ngày trong response.
Gửi lại cùng `clientSessionId` không tạo bản ghi trùng.

## Luồng

```mermaid
sequenceDiagram
    actor U as Người học
    participant F as Frontend
    participant C as Progress Controller
    participant S as Progress Service
    participant R as Progress Repository
    participant DB as PostgreSQL
    U->>F: Hoàn tất phiên học
    F->>C: POST phiên cùng JWT và thống kê tổng hợp
    C->>S: Truyền userId đã xác thực và DTO hợp lệ
    S->>R: Ghi phiên theo khóa idempotency
    R->>DB: INSERT theo userId và clientSessionId
    DB-->>R: Bản ghi mới hoặc bản ghi đã có
    R-->>S: Kết quả idempotent
    S-->>C: Kết quả ghi nhận
    C-->>F: Phản hồi an toàn
    U->>F: Mở Dashboard
    F->>C: GET thống kê với múi giờ
    C->>S: Tổng hợp phạm vi user hiện tại
    S->>R: Đọc hoạt động hôm nay, tuần và gần nhất
    R->>DB: Aggregate theo ngày địa phương
    DB-->>R: Các tổng hợp
    R-->>S: Thống kê và phiên gần nhất
    S-->>C: Response DTO
    C-->>F: Tiến độ tổng quan
    F-->>U: Hiển thị thời gian và hoạt động học
```

## Tích hợp frontend

Các màn hoàn tất của game từ vựng, quiz từ vựng, quiz A–D và bài tập ngữ pháp
gửi đúng một summary cho mỗi phiên. Session ID giữ ổn định khi retry POST; thao
tác luyện lại tạo ID mới. Dashboard hiển thị tổng hợp từ API; lỗi tải thống kê
được tách khỏi lỗi tải danh sách bài/quiz.

## Database và kiểm chứng

Bảng `learning_activity_sessions` thuộc user, có unique `(user_id,
client_session_id)`, index `(user_id, completed_at)` và CHECK giới hạn loại hoạt
động/thời lượng/số liệu. Migration cần được generate và rà SQL; không chạy lên DB
trong task này. Kiểm tra typecheck, lint và build backend/frontend; không dùng dữ
liệu thống kê để thay đổi thuật toán mastery hiện tại.
