# Quiz API

## Phạm vi đã duyệt

Module này cấp nội dung cho quiz tự soạn dạng A–D. Backend truy vấn quiz public/published hoặc quiz thuộc user và trả nguyên bộ câu hỏi, gồm đáp án đúng; không nhận câu trả lời, tính điểm, lưu tiến độ hay quản lý hàng ôn. Frontend giữ toàn bộ mastery/retry state tạm như luồng quiz từ vựng.

## API

| Method | Route | Response |
| --- | --- | --- |
| `GET` | `/quizzes` | `{ items: [{ id, title, description, category, questionCount }] }` cho quiz `custom` public/published hoặc thuộc user |
| `GET` | `/quizzes/:quizId/questions` | `{ quizId, items: [{ id, prompt, options: [{ id, text }], correctAnswer, explanation }] }` theo `question_order, id` |

Cả hai route yêu cầu Bearer JWT. ID sai định dạng trả 400; quiz không tồn tại, không được phép đọc hoặc không phải loại `custom` trả 404. Danh sách và câu hỏi có thể rỗng; cần migration `user_vocabulary_quiz_upload` cho owner/visibility; không thêm dependency.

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
