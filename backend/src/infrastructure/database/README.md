# Database Infrastructure

## Mục đích

Thư mục này sở hữu kết nối PostgreSQL dùng chung, schema Drizzle và quan hệ giữa các bảng. Các bảng nghiệp vụ được khai báo trong `schema/`; migration được sinh và quản lý tại `backend/drizzle/`.

## Schema Vocabulary

Mô hình hiện tại tách nội dung dùng chung khỏi dữ liệu từng người: `vocabulary_topics` → `vocabulary_lessons` → `lesson_words` → `vocabulary_words`; `user_topic_enrollments`, `user_lesson_progress` và `user_word_progress` gắn kết user với chủ đề/chặng/từ. Level chặng và từ là JLPT N1–N5; `vocabulary_lessons.stage_number` là số thứ tự chặng, `lesson_words.word_order` là thứ tự từ trong chặng. Mức nhớ chỉ lưu `mastery_level` 1–5.

Migrations `20261128121329_vocabulary_curriculum`, `20261128121822_enforce_lesson_word_level` và `20261129085749_vocabulary_topic_enrollment_and_stage_names` đã áp dụng; có 5 chủ đề và 10 chặng, chưa có từ/link từ-chặng/enrollment. Migration mới đổi tên cột chặng/từ và thêm bảng enrollment, không xóa dữ liệu curriculum. API đọc và đăng ký chủ đề đã triển khai; API luyện từ/lưu tiến độ chưa có; xem [README module Vocabulary](../../module/vocabulary/README.md).

## Schema Quiz — đã triển khai

Migration `20261201163611_glorious_nighthawk` đã áp dụng. Quiz có hai loại: `vocabulary` lấy các từ đã gán `vocabulary_words.quiz_id`; `custom` chứa câu hỏi trắc nghiệm trong `quiz_questions`. `vocabulary_words.quiz_id` nullable và tham chiếu `quizzes.id`; xóa quiz sẽ đặt `quiz_id` về `NULL` để giữ lại từ trong thư viện. Một từ có thể gắn tối đa một quiz theo mô hình này.

Nhãn category được lưu bằng trường text nullable `category` trên cả `vocabulary_words` và `quizzes`, dùng chung ý nghĩa phân loại nhưng chưa có bảng danh mục chuẩn hóa. Cả hai trường có index để hỗ trợ lọc danh sách. Dữ liệu cũ giữ `NULL` cho tới khi được gán nhãn.

| Bảng | Trường chính | Mục đích |
| --- | --- | --- |
| `quizzes` | `id`, `title`, `description`, `category`, `quiz_type`, `status`, timestamps | Danh sách bộ quiz; loại `vocabulary` hoặc `custom`; trạng thái `draft`/`published` |
| `quiz_questions` | `id`, `quiz_id`, `question_text`, `option_a`–`option_d`, `correct_answer`, `question_order`, `explanation`, `created_at` | Câu hỏi tự soạn; đáp án đúng giới hạn A–D; thứ tự câu duy nhất trong một quiz |
| `quiz_attempts` | `id`, `user_id`, `quiz_id`, `status`, `total_questions`, `correct_count`, `started_at`, `submitted_at` | Lưu tổng kết lượt làm; không lưu lựa chọn riêng cho từng câu |

Quiz từ vựng không cần bảng câu hỏi riêng: danh sách từ lấy từ `vocabulary_words` theo `quiz_id`. Quiz tự soạn lưu câu hỏi và bốn lựa chọn trực tiếp trong `quiz_questions`. Ràng buộc đủ 4 câu cho một quiz và luật mỗi quiz dùng đúng loại nội dung cần được kiểm tra ở nghiệp vụ trước khi xuất bản; schema hiện chỉ ràng buộc kiểu quiz, đáp án đúng A–D, thứ tự và số điểm hợp lệ.

## Migration

1. Khai báo bảng và export tại `schema/index.ts`.
2. Sinh migration bằng `npm run db:generate`.
3. Rà SQL và migration history; `npm run db:migrate` áp dụng tất cả migration chưa chạy, nên xác nhận không có thay đổi ngoài phạm vi.
4. Đã xác minh schema, tên cột mới, topic/stage counts, bảng enrollment và các bảng quiz sau migration tương ứng.

Không chạy migration tự động lúc ứng dụng khởi động. URL kết nối lấy qua `envConfig`; không ghi URL hoặc credentials vào log.
