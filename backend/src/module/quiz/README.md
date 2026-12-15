# Quiz API

## HTTP contract tests — added 2026-12-12

Cover bearer authentication, authenticated-user scoping, cursor/search forwarding,
invalid quiz IDs, inaccessible quiz behavior, ordered A–D choices, correct-answer
contract, and OpenAPI metadata through an isolated Nest application. Repository and
service tests use fakes; no PostgreSQL connection is used. Concurrency and query-plan
checks require a separate disposable database and are not part of this mock suite.

## Phạm vi đã duyệt

Module này cấp nội dung cho quiz tự soạn dạng A–D. Backend truy vấn quiz public/published hoặc quiz thuộc user và trả nguyên bộ câu hỏi, gồm đáp án đúng; không nhận từng câu trả lời, tính điểm, lưu mastery hay quản lý hàng ôn. Frontend giữ toàn bộ mastery/retry state tạm như luồng quiz từ vựng; Progress API chỉ nhận thống kê tổng hợp phiên đã hoàn tất.

## API

| Method | Route                                        | Response                                                                                                                                    |
| ------ | -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET`  | `/quizzes?search=&cursor=`                   | `{ items, limit: 30, hasMore, nextCursor }`; search title/description/category trước cursor; quiz `custom` public/published hoặc thuộc user |
| `GET`  | `/vocabulary/quizzes?search=&level=&cursor=` | `{ items, limit: 30, hasMore, nextCursor }`; search title/description/category và lọc level phía server                                     |
| `GET`  | `/quizzes/:quizId/questions`                 | `{ quizId, items: [{ id, prompt, options: [{ id, text }], correctAnswer, explanation }] }` theo `question_order, id`                        |

Các route yêu cầu Bearer JWT. Danh sách dùng cursor theo `created_at, id`, tối đa 30 quiz/request, không dùng offset; cursor được ràng buộc với search và level filter. ID sai định dạng trả 400; quiz không tồn tại, không được phép đọc hoặc không phải loại tương ứng trả 404. Danh sách và câu hỏi có thể rỗng; cần migration `user_vocabulary_quiz_upload` cho owner/visibility; không thêm dependency.

Search tên/mô tả/category dùng `ILIKE` substring. Migration `20261211083105_pg_trgm_search_indexes` đã thêm GIN trigram indexes cho ba cột này trong `quizzes`, dùng chung cho custom quiz và vocabulary quiz.

## Luồng

```mermaid
sequenceDiagram
    actor User as Người học
    participant UI as Frontend Quiz
    participant API as Quiz API
    participant DB as Database
    User->>UI: Mở danh sách quiz
    UI->>API: GET /quizzes kèm JWT
    API->>DB: Đọc quiz custom đã publish và số câu
    DB-->>API: Metadata quiz
    API-->>UI: Danh sách quiz
    User->>UI: Chọn quiz
    UI->>API: GET /quizzes/{quizId}/questions kèm JWT
    API->>DB: Đọc toàn bộ câu theo question_order, id
    DB-->>API: Câu hỏi, lựa chọn và đáp án đúng
    API-->>UI: Nguyên bộ câu hỏi
    UI->>UI: Chấm đáp án, cập nhật mastery và lịch ôn tạm
    UI-->>User: Hiển thị câu kế tiếp hoặc câu ôn
```

## Kiểm chứng

Đọc API/schema code tương ứng. Chạy `npm run typecheck`, `npm run lint`, `npm run build` trong `backend/`. Không chạy migration.

## Quyền sở hữu và import từ vựng

Code đã bổ sung owner/visibility và điều kiện đọc: chủ sở hữu đọc được cả draft;
người khác chỉ đọc public/published. Điều kiện được lặp lại trong query lấy nội dung
để không dựa riêng vào lần kiểm tra metadata. User lấy từ JWT, không nhận owner từ client.
Xem [thiết kế và API upload CSV](../vocabulary/README.md#upload-từ-vựng-cá-nhân--thiết-kế-được-duyệt-ngày-2026-12-07).
Migration `20261207054259_user_vocabulary_quiz_upload` đã áp dụng ngày 2026-12-07 trên database local.

### Sửa lỗi không tải được Quiz — 2026-12-07

Migration `20261207054259_user_vocabulary_quiz_upload` đã được áp dụng riêng trong
transaction trên PostgreSQL local sau khi xác nhận môi trường không phải production
và catalogue có 0 quiz/0 từ. Giữ nguyên số bản ghi và kiểm chứng liên kết trước commit.
Không chạy hoặc sửa lịch sử các migration cũ: checksum lịch sử có chênh lệch với file
hiện tại, cần rà riêng trước lần chạy toàn bộ migration tiếp theo.

Kiểm tra PostgreSQL thật đã đạt: hai query list, tạo/import quiz riêng, chặn user khác
đọc/ghi, batch lỗi không để lại dữ liệu dở, một từ thuộc nhiều quiz, constraint khi xóa,
quyền public/private của custom quiz. Toàn bộ dữ liệu thử được rollback; catalogue
vẫn rỗng. Backend health trả 200. Không cần đổi source hay build lại cho sửa lỗi schema này.

## Admin nội dung học tập — 2026-12-15

Đã triển khai Quiz + Từ vựng + Ngữ pháp trong một đợt: frontend form/xem trước,
API admin kiểm tra role JWT, phân trang SELECT ID trước JOIN, transaction và
expectedUpdatedAt. Xem [báo cáo triển khai và review](../../../../docs/testing/ADMIN_LEARNING_REPORT.md).
Hai migration learning 20261214175736_absent_phil_sheldon và
20261214180602_tired_reptil mới được kiểm chứng trên PostgreSQL riêng, chưa áp
dụng database ứng dụng; cần migration và restart build mới trước khi sử dụng.
