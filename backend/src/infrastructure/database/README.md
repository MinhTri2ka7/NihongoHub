# Database Infrastructure

## Kích hoạt local — 2026-12-15

Đã áp dụng riêng hai migration admin 20261214163541_handy_venus và
20261214164736_colorful_typhoid_mary trên database ứng dụng theo yêu cầu tạo tài
khoản admin thử nghiệm. Đã cấp role cho đúng tài khoản người dùng chỉ định và
khởi động lại backend. Login/profile và tám API admin đọc dữ liệu trả 200;
JWT thiếu/sai trả 401, JWT role user trả 403. Phiên đăng nhập kiểm thử đã logout.
Tài khoản mới đặt mật khẩu riêng qua Quên mật khẩu. Không lưu mật khẩu/token
kiểm thử trong tài liệu. Trạng thái này thay phần “chưa áp dụng migration admin”
trong các ghi nhận kiểm chứng trước đó; R2/CORS thật vẫn chưa được kiểm chứng.

## Schema admin Chợ — code 2026-12-14, chưa áp dụng database ứng dụng

users.role default user, constraint user/admin; market_image_uploads lưu người tạo,
key tạm/chính thức, metadata, PENDING/READY/REJECTED/EXPIRED, hạn và dấu dọn staging.
market_audit_logs lưu tác giả/thao tác/sản phẩm/thời điểm. Thêm index created_at/id
cho product/order/audit. Hai migration 20261214163541_handy_venus và
20261214164736_colorful_typhoid_mary chỉ chứa thay đổi admin tương ứng. Đã kiểm tra
trên PostgreSQL tạm riêng; chưa áp dụng lên database ứng dụng hoặc migration cũ.

## Mục đích

Thư mục này sở hữu kết nối PostgreSQL dùng chung, schema Drizzle và quan hệ giữa các bảng. Các bảng nghiệp vụ được khai báo trong `schema/`; migration được sinh và quản lý tại `backend/drizzle/`.

## Schema Chợ Nihongo — đã triển khai

`market_products` lưu catalog, category, JLPT level, trang, giá, mô tả, mục lục JSONB, URL HTTPS sách riêng tư và trạng thái publish. URL không xuất hiện trong catalog public. `market_order_items.book_url` snapshot đường dẫn lúc mua; nullable để giữ đơn cũ. Tủ sách dùng URL hiện tại của sản phẩm làm fallback cho đơn cũ chưa có snapshot. ID text giữ tương thích với ID sản phẩm đang có trong localStorage của giao diện. `market_product_images` lưu object key R2, alt text, thứ tự và cờ ảnh bìa; không lưu URL hoặc binary. Một sản phẩm có tối đa một ảnh bìa. Sản phẩm archive thay vì xóa để tránh mất tham chiếu object R2. Migration `20261214034220_demonic_eternals` đã áp dụng trên PostgreSQL local sau migration trước đó đang chờ `20261212042158_great_echo`; cả hai migration được áp dụng theo thứ tự và riêng trong transaction.

`market_products.stock_quantity` là số nguyên `NOT NULL` không âm; `0` nghĩa là
hết hàng. Không dùng `NULL` cho hàng không giới hạn. Migration bổ sung backfill
các giá trị demo `NULL` thành 100; sản phẩm mới mặc định 0 cho đến khi được cấp kho.
Seed catalog demo dùng 100 ở lần insert đầu và giữ nguyên số lượng đã bán ở các lần chạy lại.
Migration thay đổi tồn kho đã được sinh, chưa áp dụng trên database.

Module [Market](../../module/market/README.md) đọc dữ liệu đã publish. Local database hiện có 6 sản phẩm published và 6 ảnh bìa demo; `npm run db:seed:market-demo` upsert dữ liệu và key ảnh. SVG được tải lên R2 trước khi ghi PostgreSQL. R2 và PostgreSQL không dùng transaction chung.

Checkout giữ `market_orders` và `market_order_items` làm snapshot sản phẩm/đơn cũ.
Các cột `payment_code` và `expires_at` nullable cùng `payment_method` mới để giữ
nguyên đơn QR lịch sử, đồng thời đơn mới dùng ví với trạng thái `PAID`. Wallet thêm
`user_wallets` (số dư hiện tại), `wallet_topups` (mã nạp duy nhất và trạng thái),
`wallet_transactions` (ledger CREDIT/DEBIT, số dư sau giao dịch) và
`wallet_payment_events` (id giao dịch SePay duy nhất, outcome đã xử lý; không lưu
raw payload). Top-up, ghi có và ledger nằm trong một transaction; checkout tạo đơn,
ghi nợ và trừ số dư atomic. Migration ví được sinh riêng và chưa áp dụng.

Migration `20261215003426_premium_lily_hollister` thêm `book_url` nullable vào
`market_products` và `market_order_items`. Migration đã áp dụng trên database local
ngày 2026-12-15.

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

## Thống kê phiên học

`learning_activity_sessions` lưu thống kê tổng hợp của phiên đã hoàn tất: loại hoạt động, thời lượng, số lượt trả lời, số đúng và thời điểm server ghi nhận. Unique `(user_id, client_session_id)` chống ghi trùng khi retry; index `(user_id, completed_at)` phục vụ tổng hợp tuần và hoạt động gần nhất. Không lưu đáp án, mastery, hàng ôn hoặc tiến độ mở chặng. Số lượt/thời lượng do client báo, nên chỉ dùng làm thống kê, không dùng làm điểm xác thực hoặc điều kiện mở khóa.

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

## Admin nội dung học tập — 2026-12-15

Đã triển khai Quiz + Từ vựng + Ngữ pháp trong một đợt: frontend form/xem trước,
API admin kiểm tra role JWT, phân trang SELECT ID trước JOIN, transaction và
expectedUpdatedAt. Xem [báo cáo triển khai và review](../../../../docs/testing/ADMIN_LEARNING_REPORT.md).
Hai migration learning 20261214175736_absent_phil_sheldon và
20261214180602_tired_reptil mới được kiểm chứng trên PostgreSQL riêng, chưa áp
dụng database ứng dụng; cần migration và restart build mới trước khi sử dụng.

## Upload file sách — đã triển khai code 2026-12-15

Sản phẩm chọn URL hoặc file PDF/EPUB/ZIP tối đa 10 GiB. Multipart 32 MiB, 3 part
đồng thời, API xin lại URL part lỗi, pause/resume và chỉ gắn READY. Checkout giữ
snapshot file ID theo đơn. Tải sách bằng attachment stream 2 MiB/giây/request,
Range/206/416 và cookie HttpOnly sau xác minh JWT/PAID; không gom cả file vào RAM.
Xem [báo cáo và review](../../../../docs/testing/BOOK_MULTIPART_REPORT.md). Migration mới
20261215010355_spotty_the_hand chỉ kiểm chứng trên PostgreSQL riêng; chưa áp dụng
vào database ứng dụng hoặc restart server ứng dụng. Không thêm package.

## Đã kích hoạt local multipart — 2026-12-15

Theo yêu cầu người dùng, đã áp dụng riêng migration 20261215010355_spotty_the_hand
vào database local nihongo trong transaction + ledger, build và restart backend
cổng 3000. Hai migration learning đã có ledger đúng hash, không chạy lại. Sản phẩm,
đơn và dòng đơn giữ nguyên. Health/ready, API sản phẩm, học tập và purchases đều
200; route multipart/download đã nạp và kiểm đúng JWT admin. Không tạo upload thử
hoặc thay CORS bucket. Ghi nhận “chưa áp dụng migration multipart” trước đây đã
được thay thế. Báo cáo: [Book multipart](../../../../docs/testing/BOOK_MULTIPART_REPORT.md).

## Checkout sách 0đ — đã sửa và kích hoạt local 2026-12-15

Tổng đơn 0 được nhận miễn phí qua cùng conditional UPDATE ví như đơn có tiền:
`balance = balance - total WHERE balance >= total`; trừ 0 giữ nguyên số dư và làm
mới `updated_at`. Ledger chỉ ghi khoản dương. Đơn PAID, stock và snapshot vẫn atomic.
Frontend hiện Nhận miễn phí, chỉ link nạp ví khi thực sự thiếu tiền. Validator
response được tách trong feature market/schemas. Migration
20261215013528_tan_puppet_master đã áp dụng local; backend/frontend đã chạy lại.
Lần refactor luồng ví chưa chạy lại kiểm chứng tích hợp; xem [Free checkout report](../../../../docs/testing/FREE_CHECKOUT_REPORT.md).
