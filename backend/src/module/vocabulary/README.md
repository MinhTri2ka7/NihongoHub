# Vocabulary — bài/bộ và danh sách từ vựng

## Trạng thái và phạm vi

**Trạng thái hiện tại:** API đọc chủ đề/chặng và API đăng ký chủ đề đều yêu cầu JWT. Database lưu nội dung chung, enrollment theo user và tiến độ riêng từng user. Migration `20261129085749_vocabulary_topic_enrollment_and_stage_names` đã thêm enrollment và đổi tên thứ tự thành `stage_number`/`word_order`; chưa có seed từ/link từ-chặng.

### Quiz từ vựng — đã triển khai

Backend cung cấp danh sách quiz từ vựng được phép đọc và từ vựng gắn với quiz; không tính điểm hoặc lưu mastery/hàng ôn. Khi kết thúc quiz, Progress API chỉ nhận thống kê tổng hợp phiên. API đọc yêu cầu JWT, trả quiz public/published hoặc quiz thuộc user (kể cả draft). Thứ tự từ theo `quiz_words.position, id`; frontend chia chặng bằng ENV và giữ toàn bộ tiến độ trong state tạm thời.

```mermaid
sequenceDiagram
    actor User as Người học
    participant UI as Frontend Quiz
    participant API as Vocabulary API
    participant DB as Database
    User->>UI: Mở danh sách quiz
    UI->>API: GET /vocabulary/quizzes kèm JWT
    API->>DB: Lấy quiz vocabulary được phép đọc và số từ
    DB-->>API: Metadata quiz
    API-->>UI: Danh sách quiz
    User->>UI: Mở quiz
    UI->>API: GET /vocabulary/quizzes/{quizId}/words kèm JWT
    API->>DB: Lấy từ theo quizId và quyền đọc, sắp theo position
    DB-->>API: Các từ và nghĩa
    API-->>UI: Danh sách từ, không kèm tiến độ
    UI->>UI: Chia chặng, tạo câu hỏi và quản lý tiến độ tạm
    UI-->>User: Hiển thị câu trắc nghiệm hoặc nhập nghĩa
```

Contract đọc nội dung:

| API                                              | Response                                                                                                                              |
| ------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /vocabulary/quizzes?search=&level=&cursor=` | `{ items, limit: 30, hasMore, nextCursor }`; tìm kiếm/lọc level phía server trước cursor; `levels` chứa mọi level duy nhất trong quiz |
| `GET /vocabulary/quizzes/:quizId/words`          | `{ quizId, items: [{ id, word, reading, meaning, example }] }`; thứ tự `quiz_words.position, id`                                      |

Cả hai route yêu cầu JWT. `quizId` sai UUID trả 400; quiz không tồn tại, không được phép đọc hoặc không phải vocabulary trả 404. Các route không có câu trả lời người dùng, điểm, stage, mastery hay attempt. Phiên bản upload yêu cầu migration `user_vocabulary_quiz_upload` trước khi chạy code mới. Chưa publish quiz/word thì API trả danh sách hoặc item rỗng tương ứng.

### Phân trang cursor cho chủ đề và chặng — đã triển khai

Mỗi request lấy tối đa 30 mục. `GET /vocabulary/topics?search=&filter=&cursor=` phân trang chủ đề theo `order_index, id`; tìm kiếm theo tên/mô tả/level, lọc level hoặc đang học được áp dụng phía server trước limit. `GET /vocabulary/topics/:slug?cursor=...` giữ thông tin chủ đề và trả một trang `stages`, sắp xếp theo `stage_number, id`; bỏ cursor để lấy trang đầu. Các response trang có cấu trúc `{ items, limit, hasMore, nextCursor }`; repository lấy tối đa 31 row để xác định trang kế, response không quá 30.

Cursor là JSON phiên bản hóa được mã hóa base64url, chứa loại danh sách và khóa sắp xếp cuối trang. Cursor topic kèm search/filter; cursor chặng kèm slug chủ đề và backend từ chối nếu dùng cho chủ đề khác; cursor topic và stage cũng không dùng thay nhau. Backend trả 400 khi cursor sai cấu trúc/phạm vi. Cursor chỉ định vị trang, JWT tiếp tục xác định user. Frontend tải tiếp tại khoảng mục thứ 20 trong lô 30 và có nút tải thêm dự phòng.

Frontend nối từng trang theo `nextCursor`, tải tiếp khi cuộn tới khoảng mục thứ 20 của mỗi lô; trong lúc tải hiện spinner nhỏ cuối danh sách và có nút tải thêm dự phòng. Lỗi trang sau giữ nội dung đã tải và cho thử lại cùng cursor. Khi đổi từ khóa/bộ lọc, frontend yêu cầu trang đầu mới và cursor được ràng buộc với bộ lọc hiện tại để không bỏ sót kết quả ở trang sau.

Tìm chuỗi con dùng `ILIKE`; migration `20261211083105_pg_trgm_search_indexes` đã bật `pg_trgm` và thêm GIN trigram cho tên/mô tả chủ đề. `vocabulary.constants.ts` là nguồn chung cho level N1–N5. Repository lọc cursor, level, enrollment và tìm kiếm, rồi lấy tối đa 31 chủ đề. Mỗi request danh sách chạy **một SQL statement**; levels, số chặng/từ/mastery, enrollment và chặng hiện tại lấy bằng scalar subquery/`EXISTS` theo topic ID. Không còn các lần gọi DB nối tiếp để ghép thống kê trong service. Các subquery vẫn chạy trong PostgreSQL, nhưng execution plan dùng index cho các quan hệ và giới hạn tối đa 31 chủ đề. Với từ khóa thường, backend chỉ thêm điều kiện dò level nếu một level N1–N5 có thể khớp; `%`, `_` và `\\` giữ cách tìm wildcard cũ.

### Danh sách chủ đề trong một SQL statement — đã triển khai

```mermaid
sequenceDiagram
    actor User as Người học
    participant API as Vocabulary API
    participant Repo as Vocabulary Repository
    participant DB as PostgreSQL
    User->>API: GET chủ đề kèm search/cursor/filter
    API->>Repo: Truyền user ID và điều kiện đã validate
    Repo->>DB: Một SELECT, giới hạn tối đa 31 chủ đề
    DB->>DB: Tính levels, counts, enrollment, mastery và chặng hiện tại qua subquery
    DB-->>Repo: Chủ đề kèm đầy đủ số liệu
    Repo-->>API: Giữ nguyên response và cursor
    API-->>User: Trang chủ đề
```

Không đổi schema, migration, dependency hay API contract. `EXPLAIN ANALYZE` với
10.000 chủ đề, 10.000 chặng, 10.009 liên kết từ và 10.000 enrollment/tiến độ cho
thấy GIN trigram và index trên lessons, lesson_words, enrollment, word progress,
lesson progress; không có `Seq Scan` ở các case tìm kiếm hiếm, trang đầu và filter
đang học.

API thật trên DB test riêng, pool 10, 50 request đồng thời, 200 request mỗi case
(đều trả HTTP 200):

| Case | Trung bình | P95 | P99 | Request/giây |
| --- | ---: | ---: | ---: | ---: |
| Tìm từ khóa khớp 1 chủ đề | 270,32 ms | 501,62 ms | 589,21 ms | 173 |
| Trang đầu 30 chủ đề | 241,23 ms | 302,28 ms | 345,92 ms | 189 |
| Lọc đang học | 283,83 ms | 375,83 ms | 396,36 ms | 163 |
| Tìm level N5 | 350,99 ms | 549,57 ms | 561,81 ms | 133 |

Response thử nghiệm xác nhận pagination, `wordCount`, `masteredWords`, `isEnrolled`
và `currentStage`. Đây là số đo local trong một lượt, không đại diện capacity production.
Dữ liệu stress được dọn theo run marker và cleanup xác minh sau khi đo.

```mermaid
sequenceDiagram
    actor User as Người học
    participant API as Vocabulary API
    participant Repo as Vocabulary Repository
    participant DB as PostgreSQL
    User->>API: GET chủ đề kèm search/cursor/filter
    API->>Repo: Truyền user ID và điều kiện đã validate
    Repo->>DB: Một SELECT: lọc/trang và scalar subquery theo ID
    DB->>DB: Tính enrollment, levels, counts, mastery, chặng hiện tại
    DB-->>Repo: Tối đa 31 chủ đề kèm số liệu
    Repo-->>API: Trả kết quả giữ nguyên contract
    API-->>User: Trang chủ đề
```

```mermaid
sequenceDiagram
    actor User as Người học
    participant UI as Danh sách chủ đề hoặc chặng
    participant Hook as Hook phân trang
    participant API as Vocabulary API
    participant DB as PostgreSQL
    User->>UI: Mở danh sách
    UI->>Hook: Yêu cầu trang đầu, tối đa 30 mục
    Hook->>API: GET với JWT, không cursor
    API->>DB: Lọc theo search/filter và cursor, lấy tối đa 31
    DB-->>API: Các mục theo thứ tự ổn định
    API-->>Hook: 30 mục, hasMore và nextCursor
    Hook-->>UI: Hiển thị trang đầu
    opt Còn trang và sentinel gần viewport
        UI->>Hook: Tải trang kế
        Hook->>API: GET kèm nextCursor và JWT
        API->>DB: Đọc sau khóa cursor, lấy tối đa 31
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
- `lesson_words` gán từ public theo ID, `word_order` là số nguyên dương duy nhất trong chặng. Không giới hạn 10 từ; level của từ có thể chưa phân loại và không bị ép theo level chặng.

## Schema database — thiết kế hiện hành

Các bảng PostgreSQL:

| Bảng                     | Trường chính                                                                  | Mục đích                                                                                    |
| ------------------------ | ----------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- |
| `vocabulary_topics`      | `id`, `slug`, `name`, `description`, `order_index`, timestamps                | Chủ đề dùng chung; thứ tự hiển thị của chủ đề                                               |
| `vocabulary_lessons`     | `id`, `topic_id`, `title`, `description`, `level`, `stage_number`, timestamps | Chặng thuộc chủ đề; `level` là JLPT N1–N5, `stage_number` là thứ tự chặng trong chủ đề      |
| `vocabulary_words`       | `id`, `word`, `reading`, `meaning`, `example`, `level`, `created_at`          | Thư viện từ độc lập, phân loại theo level                                                   |
| `lesson_words`           | `lesson_id`, `word_id`, `word_order`                                          | Gán từ public vào chặng qua FK ID; thứ tự dương, duy nhất trong chặng; không giới hạn số từ |
| `user_topic_enrollments` | `user_id`, `topic_id`, `enrolled_at`                                          | Một user đăng ký một chủ đề tối đa một lần; khóa chính ghép ngăn đăng ký trùng              |
| `user_lesson_progress`   | `user_id`, `lesson_id`, `status`, `started_at`, `completed_at`, `updated_at`  | Trạng thái chặng của user; enrollment mở chặng đầu tiên bằng trạng thái `in_progress`       |
| `user_word_progress`     | `user_id`, `word_id`, `mastery_level`                                         | Mức nhớ 1–5 của user cho một từ; không lưu số lần ôn/đúng                                   |

Ràng buộc: chặng tham chiếu chủ đề; `stage_number` dương và duy nhất trong chủ đề; `lesson_words` nối từ public vào chặng, giữ thứ tự dương duy nhất, không ép level. Xóa user dọn enrollment/tiến độ; xóa chủ đề dọn chặng/enrollment. Chặng hiện tại được suy ra là chặng đầu tiên chưa hoàn thành của chủ đề đã đăng ký, không lưu cột tiến độ trùng lặp.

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

Các migration curriculum/enrollment đã áp dụng. Ngày 2026-12-07, local có 5 chủ đề, 10 chặng, 42 từ public và 19 liên kết từ vào 5 chặng; 23 từ chưa gán vẫn thuộc kho public. Migration `20261207094558_stage_words_unlimited` bỏ ràng buộc 10 từ và level trùng lặp, giữ nguyên dữ liệu từ.

## Task 1 — API đọc theo màn hình (đã triển khai)

Mục tiêu là cấp dữ liệu thật cho hai màn hình frontend hiện có, không thêm seed từ, cột hay migration. Cả hai route yêu cầu Bearer JWT và dùng `userId` từ `AuthGuard`, vì phản hồi có số từ đã thuộc riêng của người học. Controller gọi Service, Service áp dụng quy tắc trạng thái chặng, Repository truy vấn Drizzle và chỉ trả các field công khai.

| Màn hình                            | API                                              | Dữ liệu trả về                                                                        |
| ----------------------------------- | ------------------------------------------------ | ------------------------------------------------------------------------------------- |
| `/vocabulary` — danh sách chủ đề    | `GET /vocabulary/topics?search=&filter=&cursor=` | Tối đa 30 chủ đề theo `order_index, id`; lọc server, có `isEnrolled`, `currentStage`  |
| `/vocabulary/:topicId` — chọn chặng | `GET /vocabulary/topics/:slug?cursor=...`        | Chủ đề và tối đa 30 chặng theo `stage_number, id`; `stages` là page envelope riêng    |
| Nút đăng ký                         | `POST /vocabulary/topics/:slug/enrollment`       | Idempotent; lưu enrollment và mở chặng đầu tiên; trả `isEnrolled` cùng `currentStage` |

Hai response danh sách dùng cấu trúc `{ items, limit, hasMore, nextCursor }`; `limit` cố định 30. Backend đọc row thứ 31 để xác định `hasMore`, chỉ trả 30; cursor tiếp theo mã hóa khóa cuối trang. Cursor topic thuộc riêng route topics; cursor stage thuộc riêng route slug. Cursor sai định dạng/loại trả `400 BAD_REQUEST`. `glyph` và `sample` không có cột trong schema; frontend chỉ dùng chữ đầu tên chủ đề làm hình minh họa. Level được trả thành `levels` vì schema gán JLPT level cho từng chặng, không phải chủ đề.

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

## Thiết kế tham khảo chưa triển khai — mô hình sets

Các mục Feature 1–3 dưới đây là đề xuất cũ dùng sets, không phải API hiện có và không thay thế luồng quiz/upload ở cuối tài liệu.

### Feature 1 — Tạo bài/bộ và API đọc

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

Schema đã kiểm chứng bằng typecheck, lint và truy vấn database sau migration. API đọc chủ đề/chặng và toàn bộ từ chặng đã triển khai. API ghi tiến độ và quản trị gán từ chưa có; gán từ hiện qua `lesson_words`. Các thiết kế sets ở trên chỉ là lịch sử tham khảo.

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

## Upload từ vựng cá nhân — thiết kế được duyệt ngày 2026-12-07

Phạm vi: schema, migration bảo toàn dữ liệu, quyền đọc quiz, tạo quiz riêng và
import CSV; chưa có giao diện upload. Không thêm dependency và không tự chạy migration.
File liên quan: schema `quizzes`, `vocabulary-words`, `quiz-words`, relations,
repository/service/controller vocabulary và quiz, DTO, CSV parser và test đối xứng.

Quiz mới có owner từ JWT, mặc định draft/private. Chủ sở hữu đọc được cả draft;
người khác chỉ đọc public/published. Từ upload thuộc user, không ghi đè từ hệ thống.
`quiz_words` nối nhiều-nhiều, có position duy nhất trong quiz. Import append,
khóa row quiz trong transaction để các upload đồng thời không trùng position.
Chặn trùng word/reading/meaning trong cùng file, không tự upsert hoặc bỏ dòng lỗi.
Một file sai thì không ghi phần dữ liệu nào. Retry sau thành công có thể thêm bản sao;
chưa có idempotency key hoặc chống trùng xuyên các lần import.

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant Controller as Vocabulary Controller
    participant Service as Vocabulary Service
    participant Repo as Vocabulary Repository
    participant DB as PostgreSQL
    User->>Controller: Tạo quiz riêng hoặc gửi CSV kèm JWT
    Controller->>Controller: Validate DTO, UUID, kích thước và cấu trúc CSV
    Controller->>Service: Gửi user đã xác thực và dữ liệu đã validate
    Service->>Repo: Tạo quiz hoặc import danh sách từ
    Repo->>DB: Transaction, khóa quiz thuộc user và kiểm tra loại vocabulary
    alt Quiz thuộc user và còn trong giới hạn
        Repo->>DB: Batch insert từ và quiz_words
        DB-->>Repo: Commit toàn bộ
        Repo-->>Service: Quiz ID hoặc số từ đã lưu
        Service-->>Controller: Kết quả công khai
        Controller-->>User: 201 tạo mới hoặc 200 import
    else Không có quyền hoặc lỗi persistence
        DB-->>Repo: Không tìm thấy hoặc rollback
        Repo-->>Service: Không tìm thấy hoặc chuyển tiếp lỗi
        Service-->>Controller: Exception an toàn
        Controller-->>User: 404 hoặc lỗi an toàn từ global filter
    end
```

API mới: `POST /vocabulary/quizzes` với `{ title, description?, category? }`;
`POST /vocabulary/quizzes/:quizId/import` multipart, field `file` CSV UTF-8.
CSV header: `word,reading,meaning,example,level`; example/level có thể để trống,
level chỉ N1–N5. Tối đa 1 MiB, 500 từ/file, 5000 từ/quiz; CSV hỗ trợ BOM,
CRLF, dấu phẩy/xuống dòng trong ô được quote và escaped quote.
Không nhận owner/id từ file, không lưu file gốc hoặc log nội dung.

Migration backfill quiz cũ thành public, owner NULL (nội dung hệ thống), chuyển
liên kết và thứ tự created_at/id sang quiz_words trước khi bỏ quiz_id.
Owner FK dùng RESTRICT: không biến nội dung cá nhân thành hệ thống khi xóa user.
Xóa quiz cascade liên kết nhưng giữ từ; xóa từ đang gắn quiz bị RESTRICT.
Level của từ được nullable. Quy tắc level/FK tổng hợp của lesson_words ở thời
điểm upload đã được thay bằng FK theo ID trong migration stage_words_unlimited;
không ép level của từ khi gán vào chặng.
Chưa có API publish/share, quản lý xóa từ hoặc gắn lại từ có sẵn; đây là các use case riêng.

Kiểm chứng: `npm run typecheck`, `npm run test`, `npm run lint`, `npm run build`.
Test CSV, upload HTTP, auth, quyền riêng tư, OpenAPI, SQL có điều kiện quyền và
transaction không nuốt lỗi. PostgreSQL integration/migration thật phải chạy trên
database thử nghiệm riêng; mock và kiểm tra SQL không thay thế kiểm chứng DB thật.

### Ví dụ gọi API upload

1. `POST /vocabulary/quizzes` với JSON `{ "title": "Từ của tôi" }` và Bearer JWT.
   Response 201: `{ id, title, status: "draft", visibility: "private" }`.
2. `POST /vocabulary/quizzes/{id}/import`, Bearer JWT, multipart field `file`.
   Response 200: `{ quizId, importedCount }`. Không gửi ownerId hoặc field multipart khác.
3. `GET /vocabulary/quizzes/{id}/words` với cùng user để học ngay quiz riêng,
   không cần publish. User khác nhận 404. `GET /vocabulary/quizzes` gồm catalogue
   public/published và quiz thuộc user; không đổi cấu trúc response hiện có.

CSV UTF-8 mẫu (reading bắt buộc; example và level cho phép trống):

```csv
word,reading,meaning,example,level
猫,ねこ,Con mèo,猫が好きです。,N5
犬,いぬ,Con chó,,
```

File sai trả 400 với số thứ tự record CSV (không phải số dòng vật lý khi ô có
xuống dòng), không đưa nội dung từng từ vào lỗi. File vượt 1 MiB trả 413.
Không có quiz, quiz thuộc user khác hoặc sai loại trả 404; giới hạn 5000 từ/quiz
trả 400. Có thể upload nhiều file nối tiếp; không tự chống trùng giữa các lần upload.

### Kết quả kiểm chứng ngày 2026-12-07

- Typecheck, lint và build: đạt.
- `npm run test`: 41 file, 407 test đạt, gồm HTTP integration, CSV và kiểm tra SQL/quyền/transaction bằng mock.
- Chưa chạy migration hoặc integration trên PostgreSQL thật. Chưa có giao diện upload; API publish/share và gắn lại từ có sẵn chưa triển khai.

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

## Tách kho từ public và cá nhân — yêu cầu ngày 2026-12-07

Thiết kế hiện hành, thay thế mô hình dùng chung vocabulary_words.owner_id ở các mục lịch sử bên trên.
Phạm vi: schema/relations, repository đọc và import, migration chuyển dữ liệu,
test đối xứng. Không đổi contract HTTP, frontend, dependency hoặc luồng custom quiz.
File mới: user-vocabulary-words.schema.ts, user-quiz-words.schema.ts và migration.
File sửa: vocabulary-words/quizzes/index schema, relations, vocabulary.repository.ts,
test import/query access và README database/vocabulary.

| Kho     | Bảng từ                                 | Bảng gắn quiz                     | Quyền                                                         |
| ------- | --------------------------------------- | --------------------------------- | ------------------------------------------------------------- |
| Public  | vocabulary_words, không có owner_id     | quiz_words                        | Quiz hệ thống public/published, mọi user đã đăng nhập đều đọc |
| Cá nhân | user_vocabulary_words, user_id bắt buộc | user_quiz_words, user_id bắt buộc | Chỉ user sở hữu; CSV chỉ insert vào hai bảng này              |

quizzes vẫn là metadata chung. Quiz cá nhân không trở thành public chỉ bằng cách
đổi visibility; nhánh đọc public yêu cầu owner_id IS NULL. Hai FK tổng hợp ở
user_quiz_words bảo đảm quiz và từ thuộc cùng user, kể cả khi ghi trực tiếp DB.
Một từ cá nhân có thể dùng trong nhiều quiz của cùng user. Curriculum và
user_word_progress hiện có tiếp tục tham chiếu kho public; tiến độ từ cá nhân
chưa có API lưu. Không trộn nguồn từ public và cá nhân trong một quiz ở phiên bản này.

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant API as Vocabulary API
    participant Repo as Vocabulary Repository
    participant Public as Kho từ public
    participant Personal as Kho từ cá nhân
    User->>API: Xem danh sách hoặc upload CSV kèm JWT
    alt Đọc quiz hệ thống public
        API->>Repo: Lấy nội dung được phép đọc
        Repo->>Public: Đọc vocabulary_words qua quiz_words
        Public-->>Repo: Từ public, giữ nguyên thứ tự
    else Đọc hoặc import quiz cá nhân
        API->>API: Validate toàn bộ CSV khi upload
        API->>Repo: Gửi userId đã xác thực
        Repo->>Personal: Kiểm tra chủ quiz, transaction insert user_vocabulary_words và user_quiz_words
        alt Quiz và từ cùng user
            Personal-->>Repo: Commit hoặc danh sách từ cá nhân
        else Không có quyền hoặc dữ liệu lỗi
            Personal-->>Repo: Từ chối hoặc rollback toàn bộ
        end
    end
    Repo-->>API: Kết quả công khai hoặc lỗi an toàn
    API-->>User: Giữ nguyên response hiện có
```

Migration giữ ID và position khi chuyển từ cá nhân. Trước khi chuyển phải kiểm tra
liên kết khác owner hoặc các bảng curriculum/progress còn trỏ từ cá nhân; nếu có
thì dừng để xử lý riêng, không cascade mất dữ liệu. 42 từ public được giữ nguyên.
Kiểm chứng: typecheck, toàn bộ test, lint, build và PostgreSQL integration rollback
cho import chỉ ghi kho cá nhân, đọc chéo user, FK cùng chủ, batch rollback và bộ public.

### Kết quả tách kho — đã triển khai và áp dụng local

Migration `20261207074202_split_public_user_vocabulary` đã áp dụng trong transaction.
Trước đó đã rehearsal bằng transaction rollback gồm cả một từ cá nhân và liên kết
thử: ID, nội dung, thứ tự và chủ sở hữu được chuyển đúng sang hai bảng cá nhân.
42 từ và 42 liên kết public giữ nguyên; bảng cá nhân hiện có 0 từ.

- `vocabulary_words`: kho public, không còn owner_id; `quiz_words` chỉ gắn từ public.
- `user_vocabulary_words`: kho cá nhân, user_id NOT NULL; `user_quiz_words` có hai
  FK tổng hợp để quiz và từ bắt buộc cùng user.
- CSV chỉ ghi hai bảng cá nhân. API/format CSV và giao diện không thay đổi.
- `quizzes` vẫn dùng chung metadata; quiz từ vựng cá nhân chỉ chủ sở hữu đọc được,
  kể cả nếu visibility bị đổi thành public; nhánh public yêu cầu owner_id IS NULL.
- 407 test, typecheck, lint, build đạt. PostgreSQL thật xác nhận import không tăng
  bảng public, đọc/ghi chéo user bị chặn, FK sai chủ bị từ chối, batch lỗi rollback,
  một từ dùng nhiều quiz cùng user, và dữ liệu thử đã rollback hoàn toàn.
- Backend đã restart với S3 tạm tắt theo lựa chọn local trước đó. Không đổi env thật,
  không chạy lại hay chỉnh lịch sử các migration cũ.

## Bài tập trong chặng — triển khai được duyệt 2026-12-07

Chặng dùng toàn bộ từ đã gán, không chia lại thành nhóm 10. Backend chỉ trả dữ liệu
qua GET /vocabulary/topics/:slug/stages/:stageId/words, kiểm tra JWT và cặp slug/ID.
Kho public được gắn qua lesson_words; kho CSV cá nhân không đổi. Bỏ cột level trùng
lặp và FK tổng hợp trong lesson_words, dùng FK theo ID, word_order > 0 và unique
thứ tự trong chặng. Không thêm bảng trò chơi, không lưu câu hỏi/đáp án của user.

Frontend dựng 5 trò cố định bằng config: chọn nghĩa, nghe chọn, ghép nối, kéo vào
nghĩa và tìm cặp trí nhớ. Cùng danh sách từ cho toàn bộ trò; nhóm 5 cặp trên màn hình
chỉ để dễ chơi, không tạo chặng mới. Dùng chung lõi điểm/ôn sai với Quiz, threshold
theo ENV; progress trong phiên, không ghi user_lesson_progress hay user_word_progress.
Các chặng có từ được mở để luyện tự do sau khi đăng ký chủ đề; không dùng trạng thái
khóa cũ như bằng chứng một tiến độ bền vững chưa có API ghi. Khi rời trang sẽ mất lượt.

```mermaid
sequenceDiagram
    actor User as Người học
    participant UI as Trang bài tập chặng
    participant API as Vocabulary API
    participant DB as PostgreSQL
    User->>UI: Mở chặng có từ
    UI->>API: GET từ theo slug và stageId kèm JWT
    API->>DB: Kiểm tra chặng và đọc lesson_words theo thứ tự
    alt Có chặng đúng chủ đề
        DB-->>API: Metadata và toàn bộ từ public đã gán
        API-->>UI: stageId, title, wordCount, items
        UI->>UI: Dựng 5 trò, chấm và xếp ôn lại từ sai
        UI-->>User: Phản hồi và tổng kết trong phiên
    else ID không hợp lệ hoặc không có chặng
        API-->>UI: 400 hoặc 404 an toàn
    end
```

File backend sửa: lesson-words schema, DTO topic, repository/service/controller,
relations tương ứng và migration. Frontend thêm feature vocabulary-games (README,
screen, game components, hook tải data, hook phiên học, speech hook, model/service/schema
và CSS module); route app/vocabulary/[topicId]/stages/[stageId]. Sửa link ở danh sách
chặng, bỏ giới hạn Zod max(10); thêm core chung features/learning dùng lại từ Quiz.
Không thêm dependency, không đổi auth hoặc CSV. Kiểm tra typecheck/test/lint/build,
PostgreSQL transaction rollback và browser chơi đủ 5 trò, thiếu audio, mobile/keyboard.

### Kết quả triển khai chặng không giới hạn

Đã thêm GET `/vocabulary/topics/:slug/stages/:stageId/words`; response chỉ gồm
stageId/title/wordCount/items, mỗi item có id/word/reading/meaning/example. JWT guard,
ParseUUIDPipe, kiểm tra stage thuộc topic và ErrorCode.NOT_FOUND. Không có bảng game
hoặc endpoint ghi điểm; test mới tại `test/src/module/vocabulary/vocabulary-stage-words.spec.ts`.

Migration mới đã chạy thử rollback rồi áp dụng riêng trên local; không chạy lại
các migration lịch sử có checksum khác. Backup trước migration ở workspace tmp,
42 từ public và kho cá nhân được giữ nguyên. Chặng thử nhận đủ 42 từ, word_order
0 và -1 bị chặn. API/service thật và Zod frontend nhận đủ, topic khác trả 404,
dữ liệu thử được rollback. HTTP thật với phiên kiểm thử: 200/401/400/404 đúng;
browser đăng ký và chơi hoạt động đầu bằng dữ liệu thật, xóa user kiểm thử sau đó.

Backend: typecheck/lint/build đạt; 42 file với 417 test đạt (10 test mới).
Local gán 19 từ vào 5 chặng: Chào hỏi đầu tiên (4), Người thân trong nhà (4),
Món ăn quen thuộc (3), Đồ dùng học tập (5), Giờ và buổi trong ngày (3).
23 từ còn lại chưa gán, không thay nội dung/chính tả hoặc tự ép level của chúng.

### Bộ bài tập từ Quiz public 42 từ — yêu cầu 2026-12-07

**Cập nhật sau đó theo yêu cầu:** giảm bộ luyện tập này còn 15 từ đầu tiên; đổi
slug thành `tu-vung-public-15-tu`, tên “Từ vựng tổng hợp – 15 từ” và chặng
“Luyện tập 15 từ public”. Giữ nguyên stage/topic ID, enrollment, 42 từ public,
Quiz nguồn và 19 liên kết ở các chặng khác. Chỉ gỡ 27 liên kết từ khỏi chặng này;
đã chạy thử rollback rồi apply và đối chiếu service/Zod nhận đúng 15 ID đầu nguồn.
Phần mô tả 42 từ dưới đây ghi nhận thao tác tạo ban đầu, không phải số từ hiện tại.

Tạo chủ đề public `tu-vung-public-42-tu`, tên “Từ vựng tổng hợp – 42 từ”, một
chặng “Luyện tập 42 từ public” (N5) và gán đủ từ theo thứ tự trong Quiz public
`7cb7d552-83e5-4cb6-88a6-e80c940c1234`. Dùng lại ID từ public; không nhân bản từ,
không tạo Quiz mới, không đổi nội dung/cách đọc hay enrollment của user. Một
transaction idempotent, chạy thử rollback, rồi apply và đối chiếu service/Zod
frontend đủ 42 mục; nếu nguồn không public/published hoặc dữ liệu không khớp thì
rollback. Không thêm API, dependency hoặc migration schema.

Đã chạy thử rollback, áp dụng và kiểm tra lại tính idempotent: đủ 42 từ theo đúng
thứ tự/nội dung nguồn, service và schema frontend đều hợp lệ; giữ nguyên 42 record
từ và Quiz gốc. Stage ID `5e68c622-c4d2-4445-8ee4-2e68f2a5f940`. Truy cập
`/vocabulary/tu-vung-public-42-tu`, đăng ký chủ đề rồi chọn luyện 5 hoạt động.
Từ thời điểm này, toàn bộ 42 từ đều đã có chặng; thông tin 23 từ chưa gán ở các
mục kiểm chứng cũ mô tả trạng thái trước yêu cầu này.

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant S as Script gán dữ liệu local
    participant DB as PostgreSQL
    participant V as Vocabulary service
    U->>S: Tạo bài tập từ Quiz public 42 từ
    S->>DB: Transaction: kiểm tra Quiz public và đọc 42 liên kết
    S->>DB: Tạo chủ đề/chặng nếu chưa có, gán lại ID từ theo thứ tự
    S->>V: Đọc chặng bằng cùng transaction
    V->>DB: Lấy toàn bộ từ chặng
    DB-->>V: 42 từ đã gán
    alt Dữ liệu khớp nguồn và schema frontend
        S->>DB: Commit khi apply, rollback khi thử
    else Kiểm tra không đạt
        S->>DB: Rollback
    end
```

## Admin nội dung học tập — 2026-12-15

Đã triển khai Quiz + Từ vựng + Ngữ pháp trong một đợt: frontend form/xem trước,
API admin kiểm tra role JWT, phân trang SELECT ID trước JOIN, transaction và
expectedUpdatedAt. Xem [báo cáo triển khai và review](../../../../docs/testing/ADMIN_LEARNING_REPORT.md).
Hai migration learning 20261214175736_absent_phil_sheldon và
20261214180602_tired_reptil mới được kiểm chứng trên PostgreSQL riêng, chưa áp
dụng database ứng dụng; cần migration và restart build mới trước khi sử dụng.
