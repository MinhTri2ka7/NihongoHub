# Feature Grammar

## Thiết kế đã duyệt

Feature học ngữ pháp tách khỏi Quiz và Vocabulary. Cấu trúc nội dung là chủ đề → chặng → mẫu ngữ pháp/câu hỏi. Bốn loại câu ban đầu: `CHOOSE_PATTERN`, `REORDER_SENTENCE`, `DIALOGUE_GAP`, `REWRITE_SENTENCE`. API trả bộ câu hỏi và đáp án theo chặng; frontend chọn renderer theo `typeKey`, áp dụng lõi điểm mastery/retry dùng chung của feature learning. Mastery vẫn giữ trong state phiên; khi hoàn tất, Progress API chỉ lưu thống kê tổng hợp.

## Màn luyện tập — đã triển khai 2026-12-08

## Số câu ở tổng quan chặng — yêu cầu 2026-12-08

`GET /grammar/topics/:slug` trả tổng số câu published và số câu theo từng `typeKey` cho mỗi chặng. Màn `/grammar/[slug]` hiển thị breakdown trực tiếp từ response; không ước lượng số lượng ở frontend. Màn luyện tập tiếp tục dùng danh sách đầy đủ từ endpoint questions.

Route `/grammar/[slug]/stages/[stageId]` nối từ từng thẻ chặng. Màn lấy metadata qua `GET /grammar/topics/:slug` và câu hỏi qua `GET /grammar/topics/:slug/stages/:stageId/questions`, kèm Bearer JWT qua protected API client. Service kiểm tra shape Zod, số lượng/ID câu hỏi và dữ liệu subtype trước khi giao cho màn hình.

`screens/grammar-practice.tsx` điều phối loading/error/empty/finished, tiến độ và cảnh chặng. `components/grammar-question.tsx` hiển thị bốn dạng: chọn cấu trúc, sắp xếp câu, điền hội thoại và viết lại câu; câu sai hiện đáp án/giải thích và được lên lịch ôn. `hooks/use-grammar-practice.ts` sở hữu state phiên, tải/hủy request, chấm câu, điểm và hàng ôn. `screens/grammar-practice.module.css` chứa layout responsive. Thẻ chặng trong `screens/grammar.tsx` mở route này.

Lõi chấm tái dùng `applyWordAnswer`, `retryCount` và `learningPolicy` từ feature learning. Câu mới bắt đầu ở `ngưỡng - 15` điểm (65 khi ngưỡng là 80), vì vậy trả lời đúng một lần sẽ đạt ngưỡng; trả lời sai bị trừ 20 điểm, sai liên tiếp trừ 25, và vẫn phải tiếp tục ôn tới khi đạt. Ngưỡng lấy từ `NEXT_PUBLIC_LEARNING_MASTERY_THRESHOLD`. Hết lượt ban đầu, mọi câu còn `LEARNING` được xếp ôn (ít nhất hai lượt), câu sai tăng nợ ôn và câu đã `MASTERED` bị loại. Hàng ôn trộn các câu khi có câu khác để tránh lặp liền nhau. Không giới hạn số vòng; chỉ kết thúc khi toàn bộ câu trong chặng đạt ngưỡng. Không lưu tiến độ hoặc kết quả vào localStorage/Database; tải lại hoặc rời màn sẽ bắt đầu phiên mới.

```mermaid
sequenceDiagram
    actor User as Người học
    participant UI as Màn luyện Grammar
    participant Hook as Hook phiên học
    participant API as Grammar API
    participant DB as PostgreSQL
    User->>UI: Mở chặng luyện tập
    UI->>Hook: Tải topic và câu hỏi theo slug/stageId
    Hook->>API: GET metadata và câu hỏi kèm Bearer JWT
    API->>DB: Đọc chặng và câu hỏi published theo thứ tự
    DB-->>API: Câu hỏi cùng lựa chọn/đáp án subtype
    API-->>Hook: Trả danh sách câu của chặng
    Hook-->>UI: Câu hiện tại và trạng thái phiên
    User->>UI: Trả lời câu hỏi
    UI->>Hook: Chấm bằng lõi điểm, cập nhật mastery
    alt Còn câu LEARNING
        Hook-->>UI: Lên lịch ôn vòng tiếp theo
    else Tất cả câu MASTERED
        Hook-->>UI: Kết thúc phiên chặng
    end
```

Không thêm hook dùng chung, component dùng chung hoặc dependency. Xem schema/migration và seed local tại [README Grammar backend](../../../../backend/src/module/grammar/README.md) và [database README](../../../../backend/src/infrastructure/database/README.md).

## Danh sách và bài lý thuyết ngữ pháp — đã triển khai 2026-12-10

Mở rộng feature hiện có bằng danh sách chủ đề/chặng đã nối API, danh sách mẫu ngữ pháp theo chặng và trang đọc từng mẫu. Dùng tông xanh biển của NihongoHub, bố cục bài đọc gọn, mục lục phần, ví dụ Nhật-Việt và nút điều hướng. Danh sách mẫu giữ các thông tin chính (tên và cấu trúc), bỏ mô tả lặp và dòng đếm phụ để dễ quét nhanh. Không thêm thư viện giao diện.

- `/grammar` dùng `GET /grammar/topics?category=...&level=...&search=...&cursor=...`, lọc phía server theo danh mục, trình độ JLPT và từ khóa; tải 30 chủ đề mỗi trang, scroll tới khoảng mục thứ 20 gọi trang tiếp theo bằng cursor. Cursor ràng buộc với bộ lọc hiện tại. `/grammar/:slug` dùng `GET /grammar/topics/:slug`. Phần tiêu đề chủ đề ẩn mô tả và tổng số chặng; các thẻ chặng vẫn giữ mô tả, số bài học, số câu và action học/luyện.
- `/grammar/:slug` dùng `GET /grammar/topics/:slug`. Phần tiêu đề chủ đề ẩn mô tả và tổng số chặng; các thẻ chặng giữ mô tả, số bài học, số câu và action học/luyện.
- `/grammar/:slug/stages/:stageId/lessons` hiển thị mẫu lấy từ metadata `stages[].points` trong response topic.
- `/grammar/:slug/stages/:stageId/lessons/:pointId` tải nội dung từ `GET /grammar/topics/:slug/stages/:stageId/points/:pointId`; endpoint trả thông tin mẫu và các section JSONB đã sắp thứ tự. Câu hỏi vẫn dùng route luyện tập hiện có, không lặp đáp án trong bài đọc.
- Các trang client dùng protected API client, Zod parse response, trạng thái loading/error/empty và hủy request khi unmount. Không ghi tiến độ đọc vào database.

File sửa: `screens/grammar.tsx` và CSS để làm mới danh sách theo tông xanh, service để parse endpoint và point metadata, README này. File thêm: hai route pages cho danh sách mẫu và nội dung bài, hai màn hình feature và CSS riêng; backend thêm route/service/repository/DTO response. Không thêm custom hook hoặc component dùng chung; state tải thuộc từng màn. `LearningHeader`, `DashboardGuard` và `LogoutButton` tiếp tục được tái sử dụng từ layout/auth. Không thêm dependency.

```mermaid
sequenceDiagram
    actor User as Người học
    participant UI as Trang Grammar
    participant API as Grammar API
    participant DB as PostgreSQL
    User->>UI: Mở danh sách chủ đề
    UI->>API: GET /grammar/topics kèm JWT
    API->>DB: Đọc chủ đề đã xuất bản
    DB-->>API: Chủ đề và metadata
    API-->>UI: Danh sách chủ đề
    User->>UI: Chọn chặng và mẫu ngữ pháp
    UI->>API: GET topic detail hoặc point sections kèm JWT
    API->>DB: Kiểm tra topic/chặng/mẫu thuộc cùng đường dẫn
    DB-->>API: Chặng, mẫu và các section JSONB theo thứ tự
    API-->>UI: Dữ liệu bài đọc
    UI-->>User: Hiển thị mục lục, lý thuyết và ví dụ
```

Kiểm chứng: frontend typecheck/lint/build và backend typecheck/lint/build đạt. Chưa chạy test tự động hoặc HTTP có JWT. Backend chưa mở cổng local do Windows không kết nối được Redis đang chạy trong WSL qua `localhost:6379`; vì vậy chưa thể kiểm tra UI qua API runtime. Không thay migration hoặc seed trong task này; khi mẫu chưa có section, trang đọc giải thích rõ trạng thái nội dung đang cập nhật và vẫn hiển thị pattern/explanation từ database.
