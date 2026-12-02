# Vocabulary — bài/bộ và danh sách từ vựng

## Trạng thái và phạm vi

**Trạng thái hiện tại:** API đọc chủ đề/chặng và API đăng ký chủ đề đều yêu cầu JWT. Database lưu nội dung chung, enrollment theo user và tiến độ riêng từng user. Migration `20261129085749_vocabulary_topic_enrollment_and_stage_names` đã thêm enrollment và đổi tên thứ tự thành `stage_number`/`word_order`; chưa có seed từ/link từ-chặng.

### Quiz từ vựng — đã triển khai

Backend chỉ cung cấp danh sách quiz từ vựng đã publish và từ vựng gắn với quiz; không tính điểm, lưu tiến độ, trạng thái thành thạo hay hàng đợi ôn tập. API yêu cầu JWT nhưng chỉ trả nội dung quiz dùng chung. Thứ tự từ ổn định theo `created_at, id`; frontend chia chặng bằng ENV và giữ toàn bộ tiến độ trong state tạm thời.

```mermaid
sequenceDiagram
    actor User as Người học
    participant UI as Frontend Quiz
    participant API as Vocabulary API
    participant DB as Database
    User->>UI: Mở danh sách quiz
    UI->>API: GET /vocabulary/quizzes kèm JWT
    API->>DB: Lấy quiz vocabulary published và số từ
    DB-->>API: Metadata quiz
    API-->>UI: Danh sách quiz
    User->>UI: Mở quiz
    UI->>API: GET /vocabulary/quizzes/{quizId}/words kèm JWT
    API->>DB: Lấy từ theo quizId, theo created_at và id
    DB-->>API: Các từ và nghĩa
    API-->>UI: Danh sách từ, không kèm tiến độ
    UI->>UI: Chia chặng, tạo câu hỏi và quản lý tiến độ tạm
    UI-->>User: Hiển thị câu trắc nghiệm hoặc nhập nghĩa
```

Contract đọc nội dung:

| API | Response |
| --- | --- |
| `GET /vocabulary/quizzes` | `{ items: [{ id, title, description, category, levels, wordCount }] }`; `levels` chứa mọi level duy nhất trong quiz; chỉ quiz `vocabulary` đã `published` |
| `GET /vocabulary/quizzes/:quizId/words` | `{ quizId, items: [{ id, word, reading, meaning, example }] }`; thứ tự `created_at, id` |

Cả hai route yêu cầu JWT. `quizId` sai UUID trả 400; quiz không tồn tại, chưa publish hoặc không phải vocabulary trả 404. Các route không có câu trả lời người dùng, điểm, stage, mastery hay attempt. Không cần schema change hoặc migration. Chưa publish quiz/word thì API trả danh sách hoặc item rỗng tương ứng.

### Phân trang cursor cho chủ đề và chặng — đã triển khai

Mỗi request lấy tối đa 20 mục. `GET /vocabulary/topics?cursor=...` phân trang chủ đề theo `order_index, id`. `GET /vocabulary/topics/:slug?cursor=...` giữ thông tin chủ đề và trả một trang `stages`, sắp xếp theo `stage_number, id`; bỏ cursor để lấy trang đầu. Cả hai response trang có cấu trúc `{ items, limit, hasMore, nextCursor }`; repository lấy tối đa 21 row để xác định trang kế, response không quá 20.

Cursor là JSON phiên bản hóa được mã hóa base64url, chứa loại danh sách và khóa sắp xếp cuối trang. Cursor chặng kèm slug chủ đề và backend từ chối nếu dùng cho chủ đề khác; cursor topic và stage cũng không dùng thay nhau. Backend trả 400 khi cursor sai cấu trúc/phạm vi. Cursor chỉ định vị trang, JWT tiếp tục xác định user. Không thêm bảng, index, migration hay dependency.

Frontend nối từng trang theo `nextCursor`, tải tiếp khi sentinel gần cuối viewport; trong lúc tải hiện spinner nhỏ cuối danh sách và có nút tải thêm dự phòng. Lỗi trang sau giữ nội dung đã tải và cho thử lại cùng cursor. Search/filter của chủ đề áp dụng trên các mục đã tải; chúng không đổi cursor/backend query.

```mermaid
sequenceDiagram
    actor User as Người học
    participant UI as Danh sách chủ đề hoặc chặng
    participant Hook as Hook phân trang
    participant API as Vocabulary API
    participant DB as PostgreSQL
    User->>UI: Mở danh sách
    UI->>Hook: Yêu cầu trang đầu, tối đa 20 mục
    Hook->>API: GET với JWT, không cursor
    API->>DB: Lọc theo khóa sắp xếp và lấy tối đa 21
    DB-->>API: Các mục theo thứ tự ổn định
    API-->>Hook: 20 mục, hasMore và nextCursor
    Hook-->>UI: Hiển thị trang đầu
    opt Còn trang và sentinel gần viewport
        UI->>Hook: Tải trang kế
        Hook->>API: GET kèm nextCursor và JWT
        API->>DB: Đọc sau khóa cursor, lấy tối đa 21
        alt Request thành công
            DB-->>API: Trang kế có thứ tự ổn định
            API-->>Hook: items, hasMore và nextCursor mới
            Hook-->>UI: Nối mục và hiện loading khi chờ
        else Cursor sai hoặc lỗi dịch vụ
            API-->>Hook: Lỗi an toàn
            Hook-->>UI: Giữ mục cũ và hiện nút thử lại
        end
    end
```

Trước mỗi task đọc lại README này, [hướng dẫn backend](../../../AGENTS.md), [tài liệu backend](../../../../docs/backend/README.md) và [auth](../auth/README.md).

Luồng học: **chủ đề → danh sách bài học theo level → học các từ đã gán cho bài → lưu tiến độ bài và tiến độ nhớ từng từ**. Thư viện từ vựng độc lập với chủ đề/bài; `lesson_words` chọn từ và giữ thứ tự trong bài.

Schema, migration và dữ liệu chủ đề/bài mẫu đã có. Chưa có API luyện từ/lưu tiến độ hoặc seed thư viện từ và liên kết từ-chặng.

- Dữ liệu chủ đề, bài học và thư viện từ là nội dung dùng chung; tiến độ bài/từ luôn gắn `user_id` lấy từ JWT ở backend.
- Frontend không được tự gửi `user_id` để chọn chủ sở hữu tiến độ.
- Bất biến “level bài học phải trùng level từ” cần được service kiểm tra khi gán từ; bảng `lesson_words` giới hạn thứ tự từ 1 đến 10 và mỗi bài tối đa 10 từ.

## Schema database — thiết kế hiện hành

Các bảng PostgreSQL:

| Bảng                     | Trường chính                                                                  | Mục đích                                                                                                         |
| ------------------------ | ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `vocabulary_topics`      | `id`, `slug`, `name`, `description`, `order_index`, timestamps                | Chủ đề dùng chung; thứ tự hiển thị của chủ đề                                                                    |
| `vocabulary_lessons`     | `id`, `topic_id`, `title`, `description`, `level`, `stage_number`, timestamps | Chặng thuộc chủ đề; `level` là JLPT N1–N5, `stage_number` là thứ tự chặng trong chủ đề                           |
| `vocabulary_words`       | `id`, `word`, `reading`, `meaning`, `example`, `level`, `created_at`          | Thư viện từ độc lập, phân loại theo level                                                                        |
| `lesson_words`           | `lesson_id`, `word_id`, `level`, `word_order`                                 | Gán từ thư viện vào chặng; composite foreign keys ép level JLPT của chặng và từ trùng nhau; `word_order` từ 1–10 |
| `user_topic_enrollments` | `user_id`, `topic_id`, `enrolled_at`                                          | Một user đăng ký một chủ đề tối đa một lần; khóa chính ghép ngăn đăng ký trùng                                   |
| `user_lesson_progress`   | `user_id`, `lesson_id`, `status`, `started_at`, `completed_at`, `updated_at`  | Trạng thái chặng của user; enrollment mở chặng đầu tiên bằng trạng thái `in_progress`                            |
| `user_word_progress`     | `user_id`, `word_id`, `mastery_level`                                         | Mức nhớ 1–5 của user cho một từ; không lưu số lần ôn/đúng                                                        |

Ràng buộc: chặng tham chiếu chủ đề; `stage_number` dương và duy nhất trong chủ đề; `lesson_words` nối từ vào chặng và giữ thứ tự từ 1–10; mỗi từ phải cùng level JLPT với chặng. Xóa user dọn enrollment/tiến độ; xóa chủ đề dọn chặng/enrollment. Chặng hiện tại được suy ra là chặng đầu tiên chưa hoàn thành của chủ đề đã đăng ký, không lưu cột tiến độ trùng lặp.

Migration chương trình học ban đầu tạo thư viện chung, bài theo level, liên kết từ-chặng và tiến độ, đồng thời seed 5 chủ đề/10 chặng. Migration enrollment mới giữ dữ liệu cũ, đổi tên cột bằng `ALTER ... RENAME` và thêm bảng đăng ký. Các API mẫu ở các mục dưới được viết cho mô hình bộ riêng cũ và đã bị supersede; không dùng chúng làm contract hiện tại.

```mermaid
sequenceDiagram
    actor Dev as Người triển khai
    participant Schema as Drizzle schema
    participant Kit as Drizzle Kit
    participant DB as PostgreSQL
    Dev->>Schema: Khai báo chủ đề, bài, thư viện từ và tiến độ
    Dev->>Kit: Sinh migration schema và dữ liệu bài mẫu
    Kit-->>Dev: SQL bảng, khóa, check, index và seed
    Dev->>Dev: Rà SQL và migration đang chờ
    Dev->>DB: Chạy migration đã rà soát
    DB-->>Dev: Áp dụng schema và 10 bài mẫu
```

Migration `20261128121329_vocabulary_curriculum`, `20261128121822_enforce_lesson_word_level` và `20261129085749_vocabulary_topic_enrollment_and_stage_names` đã áp dụng. Database có 5 chủ đề, 10 chặng; chưa có từ, liên kết từ-chặng hoặc enrollment.

## Task 1 — API đọc theo màn hình (đã triển khai)

Mục tiêu là cấp dữ liệu thật cho hai màn hình frontend hiện có, không thêm seed từ, cột hay migration. Cả hai route yêu cầu Bearer JWT và dùng `userId` từ `AuthGuard`, vì phản hồi có số từ đã thuộc riêng của người học. Controller gọi Service, Service áp dụng quy tắc trạng thái chặng, Repository truy vấn Drizzle và chỉ trả các field công khai.

| Màn hình                            | API                                        | Dữ liệu trả về                                                                                            |
| ----------------------------------- | ------------------------------------------ | --------------------------------------------------------------------------------------------------------- |
| `/vocabulary` — danh sách chủ đề    | `GET /vocabulary/topics?cursor=...`         | Tối đa 20 chủ đề theo `order_index, id`; có `isEnrolled`, `currentStage` và metadata cursor              |
| `/vocabulary/:topicId` — chọn chặng | `GET /vocabulary/topics/:slug?cursor=...`  | Chủ đề và tối đa 20 chặng theo `stage_number, id`; `stages` là page envelope riêng                           |
| Nút đăng ký                         | `POST /vocabulary/topics/:slug/enrollment` | Idempotent; lưu enrollment và mở chặng đầu tiên; trả `isEnrolled` cùng `currentStage`                     |

Hai response danh sách dùng cấu trúc `{ items, limit, hasMore, nextCursor }`; `limit` cố định 20. Backend đọc row thứ 21 để xác định `hasMore`, chỉ trả 20; cursor tiếp theo mã hóa khóa cuối trang. Cursor topic thuộc riêng route topics; cursor stage thuộc riêng route slug. Cursor sai định dạng/loại trả `400 BAD_REQUEST`. `glyph` và `sample` không có cột trong schema; frontend chỉ dùng chữ đầu tên chủ đề làm hình minh họa. Level được trả thành `levels` vì schema gán JLPT level cho từng chặng, không phải chủ đề.

Ở route chi tiết, cursor chỉ phân trang `stages`; các trường metadata của chủ đề vẫn giữ nguyên giữa các trang. `practiceStageCount` là tổng chặng của chủ đề, không phải số item trong trang hiện tại.

Trước khi đăng ký, tất cả chặng bị khóa và `currentStage` là `null`. Sau đăng ký, chặng đầu tiên chưa hoàn thành là `active`; chặng sau bị khóa; chặng có `user_lesson_progress.status=completed` là `completed`. Tiến độ từ được tính là thuộc khi `mastery_level >= 4`; chặng chưa có từ liên kết trả 0. Enrollment lưu riêng, chặng hiện tại được suy ra.

```mermaid
sequenceDiagram
    actor User as Người học
    participant Client as Frontend
    participant API as Vocabulary Controller
    participant Guard as AuthGuard
    participant Service as Vocabulary Service
    participant Repo as Vocabulary Repository
    participant DB as PostgreSQL
    User->>Client: Mở danh sách chủ đề hoặc một chủ đề
    Client->>API: GET topics hoặc GET topics/slug kèm Bearer JWT
    API->>Guard: Xác thực token và session
    alt Token hợp lệ
        Guard-->>API: Trả userId đã xác thực
        API->>Service: Lấy chủ đề cùng tiến độ user
        Service->>Repo: Đọc chủ đề, chặng, số từ và tiến độ
        Repo->>DB: Truy vấn có giới hạn theo chủ đề và userId
        DB-->>Repo: Dữ liệu sắp xếp theo topic order và stage_number
        Repo-->>Service: Các trường đã chọn và số đếm
        Service->>Service: Tính trạng thái các chặng
        Service-->>API: DTO màn hình tương ứng
        API-->>Client: 200 dữ liệu chủ đề
    else Token thiếu, hết hạn hoặc session không hợp lệ
        Guard-->>API: 401 lỗi xác thực an toàn
        API-->>Client: 401 theo contract lỗi chung
    end
    opt Slug không tồn tại
        Service-->>API: Báo không tìm thấy chủ đề
        API-->>Client: 404 NOT_FOUND
    end
```

Files: `vocabulary.module.ts`, `vocabulary.controller.ts`, `vocabulary.service.ts`, `vocabulary.repository.ts`, `dto/vocabulary-topic.dto.ts`; schema/migration tại `infrastructure/database/`. `bootstrap/swagger.ts` khai báo bearer scheme mà các controller dùng. Unit/integration test nằm trong `backend/test/src/module/vocabulary/`. Không thêm dependency.

Ba route yêu cầu Bearer JWT; enrollment lấy user ID từ JWT, chạy trong transaction và chống tạo trùng; slug không tồn tại trả `404 NOT_FOUND`; OpenAPI mô tả auth, path và response. `npm run typecheck`, `npm test` (362 tests), `npm run lint` và migration đã chạy. Chưa xác minh enrollment qua tài khoản thật hoặc nối nút frontend.

### Đăng ký chủ đề và xác định chặng hiện tại

`POST /vocabulary/topics/:slug/enrollment` trả 200 và có thể gọi lặp lại. Lần đầu, transaction lưu một row trong `user_topic_enrollments` và tạo `user_lesson_progress=in_progress` cho chặng đầu (nếu chủ đề có chặng). Các lần sau không tạo bản ghi trùng. `GET topics` và `GET topic` trả `isEnrolled` cùng `currentStage` (`id`, `title`, `stageNumber`) hoặc `null`. Trước đăng ký, mọi chặng đều `locked`; sau đăng ký, chặng chưa hoàn thành đầu tiên là `active`.

```mermaid
sequenceDiagram
    actor User as Người học
    participant API as Vocabulary Controller
    participant Guard as AuthGuard
    participant Service as Vocabulary Service
    participant Repo as Vocabulary Repository
    participant DB as PostgreSQL
    User->>API: POST /vocabulary/topics/:slug/enrollment
    API->>Guard: Xác thực Bearer JWT
    Guard-->>API: userId đã xác thực
    API->>Service: enrollInTopic(slug, userId)
    Service->>Repo: enrollTopic(slug, userId)
    Repo->>DB: Transaction: insert enrollment ON CONFLICT DO NOTHING
    Repo->>DB: Nếu mới đăng ký, mở chặng đầu tiên
    DB-->>Repo: Commit enrollment và tiến độ chặng
    Repo-->>Service: Topic ID hoặc không tồn tại
    Service->>Repo: Đọc lại chủ đề và chặng hiện tại
    Repo-->>Service: isEnrolled và stageNumber hiện tại
    Service-->>API: Enrollment DTO
    API-->>User: 200 isEnrolled, currentStage
```

## Feature 1 — Tạo bài/bộ và API đọc

| API dự kiến                                 | Mục đích / kết quả                                                       |
| ------------------------------------------- | ------------------------------------------------------------------------ |
| `POST /vocabulary/sets`                     | Nhận name, description tùy chọn; tạo bài của user từ JWT, `201` DTO bài  |
| `POST /vocabulary/sets/:setId/words/bulk`   | Nhận words[], bulk insert vào bài của user, `201` insertedCount và items |
| `GET /vocabulary/sets`                      | List bài/bộ của user ở màn ngoài, cursor, tối đa 20 bài/lần              |
| `GET /vocabulary/sets/:setId`               | Chi tiết bài/bộ, `200` DTO                                               |
| `GET /vocabulary/sets/:setId/words`         | List tối đa 20 từ theo cursor, `200` DTO phân trang                      |
| `GET /vocabulary/sets/:setId/words/search`  | Search full-text trong bộ, tối đa 20 từ theo cursor                      |
| `GET /vocabulary/sets/:setId/words/:wordId` | Chi tiết từ, `200` DTO                                                   |

Contract response đề xuất: bộ có name/description; từ có word, reading, meaning, example. Kiểu/nullability theo database được cung cấp; response chỉ lấy field công khai cùng ID/timestamp cần thiết, không trả nguyên row. Đây là tên field nghiệp vụ để đọc, không phải yêu cầu tạo schema.

DTO validate params/query/cursor và từ chối field lạ; các API GET không nhận body thay đổi dữ liệu. Đăng ký route search trước route `:wordId` hoặc có ràng buộc tương ứng để chuỗi search không bị hiểu là ID từ.

### Tạo tên bài

```http
POST /vocabulary/sets
Authorization: Bearer <accessToken>
Content-Type: application/json
```

```json
{ "name": "Bài 1 — Từ vựng N5" }
```

DTO create riêng: name là chuỗi bắt buộc, trim và không được rỗng, độ dài theo contract đã chốt; description tùy chọn. Không nhận userId/ownerId/ID/timestamp từ client. Backend tạo bài gắn user đã xác thực, trả `201` gồm id, name, description và timestamp công khai; frontend cập nhật/refetch danh sách bài rồi có thể mở bài mới với list từ rỗng.

Name sai/field thừa trả `400 BAD_REQUEST`; tên xung đột chỉ trả `409 CONFLICT` nếu contract database có quy tắc này. Không SELECT kiểm tra tồn tại nhiều lần để thay constraint và không tự thêm ràng buộc/schema.

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant Client as Frontend/Mobile
    participant API as Vocabulary có JWT Guard
    participant DB as Database
    User->>Client: Nhập tên bài và xác nhận tạo
    Client->>API: POST sets với name và Bearer JWT
    API->>API: Verify JWT, lấy userId và validate create DTO
    API->>DB: Tạo bài thuộc user theo contract database
    alt Tạo thành công
        DB-->>API: ID và thông tin bài mới
        API-->>Client: 201 DTO bài
        Client-->>User: Hiển thị bài mới trong danh sách
    else Input hoặc constraint không hợp lệ
        API-->>Client: Lỗi an toàn phù hợp, không giả tạo thành công
    end
```

## Feature 2 — List bài/bộ và list từ

- Màn ngoài: `GET /vocabulary/sets?cursor=...`; list đúng user, tối đa 20 bài/lần theo createdAt DESC, id DESC. Backend lấy 21 để xác định hasMore, trả items/limit/hasMore/nextCursor như list từ. Không tải toàn bộ từ trong từng bộ hoặc chạy query N+1 cho từng bài.
- Màn trong: `GET /vocabulary/sets/:setId/words?cursor=...`; mỗi lần trả **tối đa 20 từ** thuộc bộ được chọn. Trang đầu không có cursor; trang sau dùng nextCursor server đã trả.
- Thứ tự list từ: createdAt DESC, id DESC. Cursor gồm đủ hai giá trị, version và phạm vi bộ/filter; không dựa vào ID đơn lẻ hoặc OFFSET. Đây là các từ kế tiếp trong danh sách, chưa bao gồm tracking đã học/chưa học.

### Query list bài

```sql
WITH page_ids AS MATERIALIZED (
  SELECT s.id, s.created_at
  FROM vocabulary_sets AS s
  WHERE s.user_id = $1::uuid
    AND ($2::timestamptz IS NULL
         OR (s.created_at, s.id) < ($2::timestamptz, $3::uuid))
  ORDER BY s.created_at DESC, s.id DESC
  LIMIT 21
)
SELECT s.id, s.name, s.description, s.created_at
FROM page_ids AS p
JOIN vocabulary_sets AS s ON s.id = p.id AND s.user_id = $1::uuid
ORDER BY p.created_at DESC, p.id DESC;
```

`$1` lấy từ JWT; `$2/$3` là createdAt/id từ cursor đã validate, trang đầu null. Lọc owner và lấy ID trang trước, sau đó lấy chi tiết bài. Query dùng bảng/cột đã khai báo trong schema hiện tại; API/repository chưa triển khai.

### Query list từ: lấy ID trang trước, lấy chi tiết sau

SQL là query mẫu, chưa có repository. Bảng/cột khớp schema hiện tại; mọi giá trị phải được parameter hóa khi triển khai.

```sql
WITH page_ids AS MATERIALIZED (
  SELECT v.id, v.created_at
  FROM vocabulary_words AS v
  WHERE v.set_id = $2::uuid
    AND EXISTS (
      SELECT 1 FROM vocabulary_sets AS s
      WHERE s.id = v.set_id AND s.user_id = $1::uuid
    )
    AND ($3::timestamptz IS NULL
         OR (v.created_at, v.id) < ($3::timestamptz, $4::uuid))
  ORDER BY v.created_at DESC, v.id DESC
  LIMIT 21
)
SELECT v.id, v.set_id, v.word, v.reading,
       v.meaning, v.example, v.created_at
FROM page_ids AS p
JOIN vocabulary_words AS v ON v.id = p.id AND v.set_id = $2::uuid
ORDER BY p.created_at DESC, p.id DESC;
```

`$1` là userId từ JWT, `$2` là setId; `$3/$4` là createdAt/id đã validate từ cursor, giữ đủ độ chính xác timestamp của DB. Trang đầu truyền null, trang sau phải đủ cặp. Bộ không tồn tại/khác owner trả 404 theo kiểm tra nghiệp vụ có giới hạn; bộ hợp lệ nhưng chưa có từ trả 200 items rỗng. Giữ điều kiện ownership trong SQL dù service đã kiểm tra bộ.

## Feature 3 — Vocabulary Search bằng full-text/GIN

`GET /vocabulary/sets/:setId/words/search?q=...&cursor=...` tìm trong **word, reading và meaning** của bộ đã chọn. Q bắt buộc, trim, từ 1–200 ký tự; cùng quy tắc phân trang **20 từ**. Không tự tìm xuyên bộ hoặc qua tài khoản khác.

GIN/search_vector do người dùng thiết kế. Query giả định vector đại diện các field trên, dùng cùng config `simple` với q; phải đối chiếu cấu hình/tokenizer thực tế trước tích hợp. Không tạo index/cột hoặc dùng `ILIKE '%q%'` thay cho full-text mặc định.

```sql
WITH search_query AS (
  SELECT websearch_to_tsquery('simple'::regconfig, $5::text) AS term
), page_ids AS MATERIALIZED (
  SELECT v.id, v.created_at
  FROM vocabulary_words AS v
  CROSS JOIN search_query AS q
  WHERE v.set_id = $2::uuid
    AND EXISTS (
      SELECT 1 FROM vocabulary_sets AS s
      WHERE s.id = v.set_id AND s.user_id = $1::uuid
    )
    AND numnode(q.term) > 0
    AND querytree(q.term) NOT IN ('', 'T')
    AND v.search_vector @@ q.term
    AND ($3::timestamptz IS NULL
         OR (v.created_at, v.id) < ($3::timestamptz, $4::uuid))
  ORDER BY v.created_at DESC, v.id DESC
  LIMIT 21
)
SELECT v.id, v.set_id, v.word, v.reading,
       v.meaning, v.example, v.created_at
FROM page_ids AS p
JOIN vocabulary_words AS v ON v.id = p.id AND v.set_id = $2::uuid
ORDER BY p.created_at DESC, p.id DESC;
```

Tham số giống list, thêm `$5` là q đã validate. Search match bằng @@, vẫn sort createdAt/id để dùng cùng cursor ổn định; chưa xếp theo relevance rank. Lọc query/owner/bộ trước LIMIT, rồi mới JOIN chi tiết. Query parse rỗng/không có phần indexable trả items rỗng, không biến thành list toàn bộ bộ từ.

Đổi q/bộ/filter phải bỏ cursor cũ và tải trang đầu. Không log từ khóa riêng tư; không nối q vào SQL. Full-text simple không mặc nhiên xử lý tách từ tiếng Nhật, chuyển kana/romaji hoặc bỏ dấu tiếng Việt: cần kiểm thử dữ liệu Nhật/Việt và chốt normalization/tokenizer tương ứng với database.

## Feature 4 — Cursor pagination, cuộn tải 20 từ

Backend lấy **21 row**, chỉ trả 20. Có row thứ 21 thì hasMore=true và nextCursor lấy từ **row thứ 20 đã trả**, không lấy từ row dư; nếu không còn trang thì hasMore=false, nextCursor=null.

```json
{
  "items": [],
  "limit": 20,
  "hasMore": false,
  "nextCursor": null
}
```

- Cursor opaque do server encode, validate cấu trúc/kiểu/version và ràng buộc đúng setId/query/filter/sort. Không dùng cursor để cấp quyền; userId vẫn từ JWT.
- Frontend gần cuối danh sách thì gọi trang tiếp với nextCursor. Một request tải thêm chạy tại một thời điểm cho mỗi bộ/query; lỗi thì giữ các từ đã có, cho retry cùng cursor, không tự tăng cursor khi request thất bại.
- Merge theo wordId để tránh append trùng khi retry; đổi bộ/search thì hủy hoặc bỏ response cũ và reset danh sách. Không gọi tiếp khi hasMore=false; không dùng số trang/offset cho luồng cuộn này.
- createdAt dùng làm sort key bất biến; nếu sửa được phải chốt policy pagination tương ứng. Từ mới chèn trước cursor không tự xuất hiện ở trang tiếp, refresh để thấy; không cam kết snapshot bất biến qua nhiều request.

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant Client as Frontend/Mobile
    participant API as Vocabulary có JWT Guard
    participant DB as Database
    User->>Client: Mở bài/bộ từ vựng
    Client->>API: List từ hoặc search, kèm JWT và cursor nếu có
    API->>API: Verify JWT, validate bộ/query/cursor
    API->>DB: Lọc đúng owner/bộ, lấy tối đa 21 ID theo cursor
    API->>DB: JOIN chi tiết các ID trong cùng câu query
    DB-->>API: Tối đa 21 từ theo sort ổn định
    API-->>Client: Tối đa 20 từ, hasMore và nextCursor
    User->>Client: Cuộn gần cuối danh sách
    opt Còn trang tiếp và chưa có request đang tải
        Client->>API: Gửi nextCursor cùng bộ/query
        API->>DB: Query tiếp sau sort key trong cursor
        alt Query thành công
            API-->>Client: Trang tiếp và cursor mới
            Client-->>User: Nối các từ mới vào danh sách
        else Mạng hoặc lỗi dịch vụ
            API-->>Client: Lỗi an toàn khi nhận được response
            Client-->>User: Giữ danh sách, cho thử lại cùng cursor
        end
    end
```

## Feature 5 — Sửa và xóa bài/bộ, từ vựng

| API dự kiến                                    | Input / kết quả                                                       |
| ---------------------------------------------- | --------------------------------------------------------------------- |
| `PATCH /vocabulary/sets/:setId`                | name/description được phép sửa; `200` DTO bộ sau cập nhật             |
| `DELETE /vocabulary/sets/:setId`               | Xóa bộ của user theo policy bên dưới; `204` không body                |
| `PATCH /vocabulary/sets/:setId/words/:wordId`  | word/reading/meaning/example được phép sửa; `200` DTO từ sau cập nhật |
| `DELETE /vocabulary/sets/:setId/words/:wordId` | Xóa từ đúng bộ và user; `204` không body                              |

- UserId chỉ lấy từ JWT đã verify. Query sửa/xóa phải lọc owner, setId và wordId liên quan; không dựa riêng vào kiểm tra quyền ở Controller rồi UPDATE/DELETE theo ID không có phạm vi.
- DTO sửa bộ/từ tách riêng. PATCH rỗng, field lạ, field bắt buộc rỗng hoặc vượt giới hạn đã chốt trả `400 BAD_REQUEST`. Chỉ sửa field được gửi; null chỉ xóa field nullable theo contract database. Không nhận ownerId/userId/setId để chuyển chủ hoặc chuyển bộ.
- Repository dùng conditional update/delete và returning rõ field. Không tìm thấy resource trong phạm vi user trả `404 NOT_FOUND`; chỉ chuyển constraint/xung đột đã nhận diện thành `409 CONFLICT`, không biến mọi lỗi DB thành conflict.
- Thiết kế ban đầu xóa bộ còn chứa từ trả `409 CONFLICT`; xóa từ trước rồi xóa bộ. Không tự thêm bulk/cascade delete; kiểm tra ràng buộc theo database người dùng cung cấp để xử lý cả request đồng thời.
- Nếu thao tác cần nhiều câu ghi dữ liệu atomic, giữ trong một phương thức repository/transaction ngắn. Không tạo bảng/index/migration từ yêu cầu này. Cơ chế cập nhật search_vector khi sửa word/reading/meaning cần khớp contract database để search không trả kết quả cũ.
- Frontend sau sửa/xóa invalidate/refetch list bộ, list từ và search liên quan; bỏ response cũ để không thêm lại từ đã xóa. Không đổi createdAt dùng làm cursor chỉ vì nội dung được sửa.

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant Client as Frontend/Mobile
    participant API as Vocabulary có JWT Guard
    participant DB as Database
    User->>Client: Sửa hoặc xác nhận xóa bộ/từ
    Client->>API: PATCH hoặc DELETE với Bearer JWT
    API->>API: Verify JWT, validate params và DTO khi sửa
    API->>DB: Sửa/xóa với điều kiện owner và bộ/từ
    alt Thao tác hợp lệ và thành công
        DB-->>API: Kết quả đã ghi
        API-->>Client: 200 DTO nếu sửa, 204 không body nếu xóa
        Client-->>User: Cập nhật danh sách và search liên quan
    else Resource không thuộc user hoặc không tồn tại
        API-->>Client: 404 NOT_FOUND
    else Bộ còn từ hoặc xung đột dữ liệu đã nhận diện
        API-->>Client: 409 CONFLICT
    end
```

## Feature 6 — Insert danh sách từ vào bài

```http
POST /vocabulary/sets/:setId/words/bulk
Authorization: Bearer <accessToken>
Content-Type: application/json
```

```json
{
  "words": [
    { "word": "猫", "reading": "ねこ", "meaning": "Con mèo" },
    {
      "word": "犬",
      "reading": "いぬ",
      "meaning": "Con chó",
      "example": "犬がいます。"
    }
  ]
}
```

- Nhận mảng không rỗng, có giới hạn batch cần chốt trước code. DTO validate toàn bộ phần tử: word/meaning là chuỗi không rỗng, reading/example theo nullability/giới hạn đã thống nhất; từ chối field lạ, ID, ownerId/userId/setId ngoài params đã validate.
- UserId lấy từ JWT đã verify; setId từ route. **Insert thẳng một batch bằng một câu SQL**, không SELECT kiểm tra từng từ rồi INSERT trong for/Promise.all, không tự đưa qua queue hoặc xử lý nền.
- Kết quả `201` có insertedCount và items DTO đã tạo; không mặc định items có thứ tự bằng input. Frontend invalidate/refetch list từ, search và thông tin bài liên quan; pagination đọc vẫn 20 từ/lần.

### Query bulk insert

Tên bảng/cột theo database người dùng cung cấp. `$1` là userId đã xác thực, `$2` là setId, `$3` là JSON array words đã validate và parameter hóa.

```sql
INSERT INTO vocabulary_words (set_id, word, reading, meaning, example)
SELECT s.id, w.word, w.reading, w.meaning, w.example
FROM vocabulary_sets AS s
CROSS JOIN jsonb_to_recordset($3::jsonb)
  AS w(word text, reading text, meaning text, example text)
WHERE s.id = $2::uuid
  AND s.user_id = $1::uuid
RETURNING id, set_id, word, reading, meaning, example, created_at;
```

Ownership được lọc ngay trong INSERT SELECT, không lấy owner từ mảng client. Bài không tồn tại/không thuộc user thì không insert row nào và trả `404 NOT_FOUND`. Một phần tử sai DTO thì từ chối toàn request trước SQL; lỗi constraint đã nhận diện trả `409 CONFLICT`, không tự ON CONFLICT DO NOTHING hoặc upsert để bỏ qua từ.

Batch phải cùng thành công hoặc rollback theo contract database; nếu có thêm thao tác ghi thì giữ trong một repository transaction. Không mở rộng schema ngoài phần đã duyệt nếu query/API yêu cầu thêm field hoặc `search_vector`; thiết kế full-text và tokenizer cần chốt trước.

```mermaid
sequenceDiagram
    participant Client as Frontend/Mobile
    participant API as Vocabulary có JWT Guard
    participant DB as Database
    Client->>API: Gửi words[] và setId kèm JWT
    API->>API: Lấy userId đã verify, validate toàn mảng
    API->>DB: Một INSERT SELECT lọc đúng bài của user
    alt Insert toàn batch thành công
        DB-->>API: Các từ đã tạo
        API-->>Client: 201 insertedCount và items
    else Không có quyền, input sai hoặc constraint lỗi
        API-->>Client: 404, 400 hoặc 409 theo lỗi; không báo thành công một phần
    end
```

## Lỗi và kiểm chứng

Body lỗi theo `{ code, message, details, requestId }`; details là string array an toàn, frontend dịch theo code. Dùng ErrorCode hiện có, không trả SQL, cấu hình index hoặc dữ liệu của user khác.

| HTTP | Code                                         | Trường hợp                                                                             |
| ---- | -------------------------------------------- | -------------------------------------------------------------------------------------- |
| 400  | BAD_REQUEST                                  | Params/query/cursor/DTO sai, field lạ hoặc PATCH rỗng                                  |
| 401  | UNAUTHORIZED / INVALID_TOKEN / TOKEN_EXPIRED | JWT thiếu/sai/hết hạn                                                                  |
| 404  | NOT_FOUND                                    | Bộ/từ không tồn tại hoặc không thuộc user/bộ được chọn                                 |
| 409  | CONFLICT                                     | Constraint batch insert/tên bài đã nhận diện, bộ còn từ khi xóa hoặc xung đột cập nhật |
| 429  | TOO_MANY_REQUESTS                            | Vượt rate limit theo cấu hình đã chốt                                                  |
| 503  | DATABASE_UNAVAILABLE                         | DB unavailable đã nhận diện                                                            |
| 500  | INTERNAL_SERVER_ERROR                        | Lỗi ngoài dự kiến                                                                      |

Không match hoặc list hết trang là 200, không phải lỗi 404. Filter hiện dùng message fallback HTTP/details rỗng cho 5xx. Swagger tiếng Anh ngắn gọn, đúng DTO/status/auth của API thực sự triển khai; DELETE thành công trả 204 không body.

Khi triển khai kiểm tra GET và ownership, set/word khác user, q ký hiệu/Unicode, tokenizer Nhật/Việt; list 0/19/20/21/40/41 từ, nhiều row cùng createdAt, cursor sai bộ/q, dữ liệu nguồn thay đổi giữa các trang, retry/response đến muộn và không append trùng. Xác nhận query chọn ID sau đủ điều kiện và trước lấy chi tiết; CTE không tự bảo đảm index hoặc tốc độ, cần đối chiếu execution plan với database thực tế.

Sửa/xóa cần test ownership, từ thuộc bộ khác, DTO field cấm/rỗng/null, xóa bộ còn từ, request đồng thời/constraint, response không lộ row nội bộ, search phản ánh dữ liệu đã sửa và frontend không khôi phục từ đã xóa từ response cũ.

Tạo/list bài cần test name bắt buộc/trim/field thừa, không nhận ownerId, bài gắn đúng user từ JWT, status 201, list không có bài user khác và pagination 20 bài. Bulk insert cần test mảng rỗng/quá giới hạn, một phần tử sai từ chối cả mảng, bài user khác, constraint/rollback toàn batch, không N query cho N từ, insertedCount và search đọc được từ mới.

Schema đã kiểm chứng bằng typecheck, lint và truy vấn metadata database sau migration. API đọc chủ đề/chặng đã triển khai. API đọc từ, lưu tiến độ, CRUD bộ/từ, search và pagination chưa triển khai; chưa có từ hoặc bộ demo được seed vào các bảng mới.

## Kiến thức áp dụng

| Feature              | Kiến thức chính                                                                             |
| -------------------- | ------------------------------------------------------------------------------------------- |
| Tạo tên bài          | Create DTO, userId từ JWT, insert theo contract DB, status 201 và cập nhật danh sách        |
| Insert danh sách từ  | Validate mảng lồng nhau, bulk INSERT SELECT, ownership và atomic batch                      |
| Đọc bài/bộ và từ     | DTO params/query/response, ownership, service/repository và HTTP status                     |
| Sửa/xóa bài/bộ và từ | DTO riêng, conditional update/delete, constraint, transaction khi cần và cache invalidation |
| Full-text search     | tsvector/tsquery, @@, GIN và tokenizer theo ngôn ngữ                                        |
| Cuộn 20 từ           | Keyset cursor theo createdAt/id, limit+1, hasMore/nextCursor và xử lý request trùng/cũ      |

Tham khảo: [PostgreSQL full-text](https://www.postgresql.org/docs/current/textsearch-controls.html), [so sánh tuple cho cursor](https://www.postgresql.org/docs/current/functions-comparisons.html).
