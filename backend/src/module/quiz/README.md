# Quiz API

## Phạm vi đã duyệt

Module này cấp nội dung cho quiz tự soạn dạng A–D. Backend chỉ truy vấn quiz/câu hỏi đã publish và trả nguyên bộ câu hỏi, gồm đáp án đúng; không nhận câu trả lời, tính điểm, lưu tiến độ hay quản lý hàng ôn. Frontend giữ toàn bộ mastery/retry state tạm như luồng quiz từ vựng.

## API

| Method | Route | Response |
| --- | --- | --- |
| `GET` | `/quizzes` | `{ items: [{ id, title, description, category, questionCount }] }` cho quiz `custom` đã `published` |
| `GET` | `/quizzes/:quizId/questions` | `{ quizId, items: [{ id, prompt, options: [{ id, text }], correctAnswer, explanation }] }` theo `question_order, id` |

Cả hai route yêu cầu Bearer JWT. ID sai định dạng trả 400; quiz không tồn tại, chưa publish hoặc không phải loại `custom` trả 404. Danh sách và câu hỏi có thể rỗng; không thêm schema/migration/dependency.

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
