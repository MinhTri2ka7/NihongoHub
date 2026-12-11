# Database Infrastructure

## Mục đích

Thư mục này sở hữu kết nối PostgreSQL dùng chung, schema Drizzle và quan hệ giữa các bảng. Các bảng nghiệp vụ được khai báo trong `schema/`; migration được sinh và quản lý tại `backend/drizzle/`.

## Schema Grammar — đã triển khai

Schema grammar có curriculum (`grammar_topics` → `grammar_stages` → `grammar_points`) và câu hỏi (`grammar_questions`). `type_key` phân loại dạng câu bằng text; dữ liệu đặc thù nằm ở `grammar_choice_options`, `grammar_reorder_items` và `grammar_rewrite_answers`. Nội dung lý thuyết theo từng phần được lưu trong `grammar_point_sections.theory_content` kiểu JSONB; câu hỏi nối vào section qua `grammar_questions.section_id`, đáp án vẫn lưu ở các bảng hiện có. Migration `20261208021822_grammar_curriculum` và `20261210095244_grammar_lesson_sections` đã áp dụng trên database local. Dữ liệu demo N5 được nạp bằng `npm run db:seed:grammar-demo`, không thuộc migration; xem [README Grammar](../../module/grammar/README.md). Bảng tiến độ Grammar chưa có.

## Schema Vocabulary

Mô hình hiện tại tách nội dung dùng chung khỏi dữ liệu từng người: `vocabulary_topics` → `vocabulary_lessons` → `lesson_words` → `vocabulary_words`; `user_topic_enrollments`, `user_lesson_progress` và `user_word_progress` gắn kết user với chủ đề/chặng/từ. Level chặng là JLPT N1–N5; level từ có thể null và không bắt buộc trùng chặng. `vocabulary_lessons.stage_number` là số thứ tự chặng, `lesson_words.word_order` là thứ tự từ trong chặng. Mức nhớ lưu trong DB là `mastery_level` 1–5, chưa có API ghi từ kết quả game.

Các migration curriculum và enrollment đã áp dụng. Migration `20261207094558_stage_words_unlimited` dùng FK ID cho `lesson_words`, bỏ cột level trùng lặp và giới hạn 10, giữ thứ tự dương duy nhất. Sau yêu cầu tạo và giảm bộ luyện tập ngày 2026-12-07, local có 6 chủ đề, 11 chặng và vẫn 42 từ public. Chủ đề `tu-vung-public-15-tu` có một chặng dùng 15 từ đầu tiên của Quiz public 42 từ; 19 liên kết ở các chặng khác giữ nguyên, tổng 34 liên kết. API đọc toàn bộ từ chặng đã có; API ghi tiến độ chưa có. Xem [README module Vocabulary](../../module/vocabulary/README.md).

## Schema Quiz — đã triển khai

Migration nền `20261201163611_glorious_nighthawk` đã áp dụng. Migration mới
`20261207054259_user_vocabulary_quiz_upload` **đã áp dụng ngày 2026-12-07 trên database local**.
Code hiện tại dùng `quiz_words` cho kho public và `user_quiz_words` cho kho cá nhân; `quizzes.owner_id` xác định user sở hữu,
`visibility` mặc định private. Quiz cũ được backfill public và owner NULL để giữ
catalogue hiện có; từ cũ vẫn giữ nguyên ID và liên kết sau backfill. Thứ tự từ trong
quiz là position, được chuyển từ created_at/id. Xóa quiz giữ từ, xóa từ đang dùng bị restrict.

Nhãn category được lưu bằng trường text trên `vocabulary_words`, `quizzes` và `grammar_topics`, chưa có bảng danh mục chuẩn hóa. `quizzes.category` và `vocabulary_words.category` nullable; `grammar_topics.category` không null, mặc định `Chưa phân loại` và có index theo thứ tự danh sách. Quiz category hiện là metadata/search; Grammar dùng category để lọc topic. Migration `20261211044450_grammar_topic_category` đã áp dụng trên PostgreSQL local.

## Trigram search — đã triển khai

Giữ contract tìm chuỗi con `ILIKE '%query%'` hiện tại, thêm PostgreSQL `pg_trgm` và GIN `gin_trgm_ops` cho mọi cột text được các endpoint search đọc: `quizzes.title`, `quizzes.description`, `quizzes.category`, `vocabulary_topics.name`, `vocabulary_topics.description`, `grammar_topics.title`, `grammar_topics.description`, `grammar_topics.category`. Search level N1–N5 của Vocabulary giữ như hiện tại; không tạo index trigram riêng cho cột level có miền giá trị nhỏ. Đây là tăng tốc substring search, không đổi thành tìm gần đúng theo độ tương đồng. Migration `20261211083105_pg_trgm_search_indexes` đã áp dụng trên PostgreSQL local.

GIN trigram có thể hỗ trợ `LIKE/ILIKE` với chuỗi con không anchored. Từ khóa quá ngắn có ít hoặc không có trigram sẽ không tận dụng được index và có thể vẫn quét nhiều hàng; vẫn giữ tìm kiếm như cũ để không bỏ kết quả hợp lệ. Extension `pg_trgm` là extension trusted của PostgreSQL nhưng role áp dụng vẫn cần quyền `CREATE` trên database.

```mermaid
sequenceDiagram
    actor User as Người học
    participant UI as Danh sách từ vựng, quiz hoặc Grammar
    participant API as Backend API
    participant DB as PostgreSQL
    User->>UI: Nhập từ khóa
    UI->>API: Gửi search cùng filter và cursor
    API->>DB: Tìm ILIKE trên các cột đã gắn GIN trigram
    DB-->>API: Kết quả khớp, áp dụng filter và thứ tự cursor
    API-->>UI: Tối đa 30 mục và cursor tiếp theo
    UI-->>User: Hiển thị kết quả và tải thêm khi cuộn
```

| Bảng             | Trường chính                                                                                                             | Mục đích                                                                           |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------------------------------------------------- |
| `quizzes`        | `id`, `title`, `description`, `category`, `quiz_type`, `status`, timestamps                                              | Danh sách bộ quiz; loại `vocabulary` hoặc `custom`; trạng thái `draft`/`published` |
| `quiz_questions` | `id`, `quiz_id`, `question_text`, `option_a`–`option_d`, `correct_answer`, `question_order`, `explanation`, `created_at` | Câu hỏi tự soạn; đáp án đúng giới hạn A–D; thứ tự câu duy nhất trong một quiz      |
| `quiz_attempts`  | `id`, `user_id`, `quiz_id`, `status`, `total_questions`, `correct_count`, `started_at`, `submitted_at`                   | Lưu tổng kết lượt làm; không lưu lựa chọn riêng cho từng câu                       |

Quiz từ vựng không cần bảng câu hỏi riêng: danh sách từ public lấy qua `quiz_words`/`vocabulary_words`, từ cá nhân qua `user_quiz_words`/`user_vocabulary_words` theo quyền đọc quiz. Quiz tự soạn lưu câu hỏi và bốn lựa chọn trực tiếp trong `quiz_questions`. Ràng buộc đủ 4 câu cho một quiz và luật mỗi quiz dùng đúng loại nội dung cần được kiểm tra ở nghiệp vụ trước khi xuất bản; schema hiện chỉ ràng buộc kiểu quiz, đáp án đúng A–D, thứ tự và số điểm hợp lệ.

## Migration

1. Khai báo bảng và export tại `schema/index.ts`.
2. Sinh migration bằng `npm run db:generate`.
3. Rà SQL và migration history; `npm run db:migrate` áp dụng tất cả migration chưa chạy, nên xác nhận không có thay đổi ngoài phạm vi.
4. Đã xác minh schema, tên cột mới, topic/stage counts, bảng enrollment và các bảng quiz sau migration tương ứng.

Không chạy migration tự động lúc ứng dụng khởi động. URL kết nối lấy qua `envConfig`; không ghi URL hoặc credentials vào log.

## Quyền sở hữu và import từ vựng

Code đã bổ sung owner/visibility và điều kiện đọc: chủ sở hữu đọc được cả draft;
người khác chỉ đọc public/published. Điều kiện được lặp lại trong query lấy nội dung
để không dựa riêng vào lần kiểm tra metadata. User lấy từ JWT, không nhận owner từ client.
Xem [thiết kế và API upload CSV](../../module/vocabulary/README.md#upload-từ-vựng-cá-nhân--thiết-kế-được-duyệt-ngày-2026-12-07).
Migration `20261207054259_user_vocabulary_quiz_upload` đã áp dụng ngày 2026-12-07 trên database local.

### Triển khai migration upload

- Dừng các writer dùng schema cũ; backup trước khi áp dụng. Migration đổi schema
  không tương thích với code cũ còn dùng vocabulary_words.quiz_id.
- SQL backfill được chèn trước DROP COLUMN, giữ thứ tự created_at/id. Chạy bằng
  migration runner có transaction trên database thử nghiệm trước khi triển khai.
- CHECK chuỗi rỗng sẽ từ chối migration nếu dữ liệu cũ không hợp lệ; không tự xóa
  hoặc sửa nghĩa từ để vượt check. Kiểm tra và quyết định làm sạch riêng.
- Chỉ sau khi migration thành công mới bật phiên bản backend mới. Chưa có bằng
  chứng áp dụng migration hay chạy PostgreSQL integration từ task này.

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
