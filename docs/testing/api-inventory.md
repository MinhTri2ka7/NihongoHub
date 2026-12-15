# Backend API inventory

Snapshot đối chiếu với controllers, DTO, services, repositories và schema trong `backend/src` ngày 2026-12-12. Chỉ liệt kê route đang có controller. Tổng cộng **26 route**: 6 auth, 1 user, 8 vocabulary, 2 quiz, 4 grammar, 2 progress, 2 health và 1 root.

`Auth` ở cột quyền nghĩa là request cần Bearer JWT và `AuthGuard`; `Public` nghĩa là route không yêu cầu Bearer JWT. Những route cookie/token riêng được ghi rõ. Hiện không có role/admin API.

## Routes đang triển khai

| Method | Endpoint | Quyền | Input chính | Data store / side effect |
| --- | --- | --- | --- | --- |
| `GET` | `/` | Public | Không | Liveness nội dung đơn giản; không đọc DB |
| `GET` | `/health` | Public | Không | Liveness; trả status, uptime, timestamp; không probe DB |
| `GET` | `/health/ready` | Public | Không | Probe PostgreSQL để báo readiness; `Cache-Control: no-store` |
| `POST` | `/auth/register` | Public, body email/password | Email và mật khẩu | Đọc `users` để kiểm tra email, Argon2id và trả verification token; không gửi email hoặc tạo user tại bước này |
| `POST` | `/auth/register/send-code` | Public, verification token | `verificationToken` | Redis cooldown theo `jti`, sinh OTP và gọi EmailService/Resend; cooldown bị xóa nếu gửi lỗi |
| `POST` | `/auth/register/verify` | Public, verification token + OTP | `verificationToken`, OTP 6 chữ số | Verify OTP; Redis đánh dấu `jti` và fingerprint secret; tạo `users` cùng session `refresh_tokens`; trả access JWT và refresh cookie |
| `POST` | `/auth/login` | Public, credential | Email và mật khẩu | Đọc `users`, tạo session/refresh row trong `refresh_tokens`; trả access JWT và refresh cookie |
| `POST` | `/auth/refresh` | Cookie refresh + Origin allowlist | Cookie `refreshToken`, header `Origin` | Xoay token trong `refresh_tokens`, phát hiện replay; trả access JWT/cookie mới; không nhận refresh token từ body/query |
| `POST` | `/auth/logout` | Cookie refresh + Origin allowlist | Cookie `refreshToken`, header `Origin` | Thu hồi session family trong `refresh_tokens`, xóa cookie; lặp lại an toàn |
| `GET` | `/users/me` | Auth | Bearer JWT | Đọc `users` theo user ID từ JWT; trả profile công khai |
| `POST` | `/vocabulary/quizzes` | Auth | `title`, `description?`, `category?` | Tạo quiz vocabulary riêng ở trạng thái draft/private trong `quizzes` |
| `POST` | `/vocabulary/quizzes/:quizId/import` | Auth | UUID `quizId`, multipart CSV `file` (tối đa 1 MiB, tối đa 500 từ) | Xác nhận quyền sở hữu, nhập từ vào `user_vocabulary_words` và liên kết qua `user_quiz_words`; ghi DB |
| `GET` | `/vocabulary/quizzes` | Auth | `search?`, `level?`, `cursor?` | Đọc quiz truy cập được; cursor page tối đa 30, lọc server-side |
| `GET` | `/vocabulary/quizzes/:quizId/words` | Auth | UUID `quizId` | Đọc từ theo quiz và quyền sở hữu/public; thứ tự ổn định |
| `GET` | `/vocabulary/topics` | Auth | `search?`, `filter?`, `cursor?` | Đọc chủ đề, enrollment và current stage; cursor page tối đa 30 |
| `GET` | `/vocabulary/topics/:slug/stages/:stageId/words` | Auth | `slug`, UUID `stageId` | Đọc từ public gán cho chặng; không ghi mastery/progress |
| `GET` | `/vocabulary/topics/:slug` | Auth | `slug`, `cursor?` | Đọc topic, enrollment/current stage và tối đa 30 chặng mỗi trang |
| `POST` | `/vocabulary/topics/:slug/enrollment` | Auth | `slug` | Idempotent; ghi `user_topic_enrollments` và mở đầu chặng bằng `user_lesson_progress` |
| `GET` | `/quizzes` | Auth | `search?`, `cursor?` | Đọc quiz A–D public/published hoặc thuộc user; cursor page tối đa 30 |
| `GET` | `/quizzes/:quizId/questions` | Auth | UUID `quizId` | Đọc câu và lựa chọn theo thứ tự; response có đáp án đúng theo contract frontend chấm điểm |
| `GET` | `/grammar/topics` | Auth | `category?`, `level?`, `search?`, `cursor?` | Đọc topic đã publish; lọc server-side, cursor page tối đa 30 |
| `GET` | `/grammar/topics/:slug` | Auth | `slug` | Đọc topic, chặng, mẫu và số câu published theo loại |
| `GET` | `/grammar/topics/:slug/stages/:stageId/points/:pointId` | Auth | `slug`, UUID `stageId`, UUID `pointId` | Đọc mẫu ngữ pháp và sections lý thuyết theo thứ tự |
| `GET` | `/grammar/topics/:slug/stages/:stageId/questions` | Auth | `slug`, UUID `stageId` | Đọc toàn bộ câu published của chặng và đáp án subtype |
| `POST` | `/progress/sessions` | Auth | `clientSessionId`, `activityType`, `durationSeconds`, `answeredCount`, `correctCount` | Ghi summary vào `learning_activity_sessions`; idempotent theo user + `clientSessionId` |
| `GET` | `/progress/overview` | Auth | `timeZone?` | Tổng hợp thống kê từ `learning_activity_sessions`; không lưu/đọc từng câu trả lời |

### Bảng dữ liệu theo feature

| Feature | Bảng PostgreSQL được dùng bởi code hiện tại | Redis / dịch vụ ngoài |
| --- | --- | --- |
| Auth | `users`, `refresh_tokens` | Redis cho cooldown/replay OTP; EmailService/Resend gửi mã; JWT ký access token |
| User | `users` | Không |
| Vocabulary | `quizzes`, `quiz_words`, `user_quiz_words`, `user_vocabulary_words`, `vocabulary_topics`, `vocabulary_lessons`, `lesson_words`, `vocabulary_words`, `user_topic_enrollments`, `user_lesson_progress`, `user_word_progress` | Không |
| Quiz A–D | `quizzes`, `quiz_questions` | Không |
| Grammar | `grammar_topics`, `grammar_stages`, `grammar_points`, `grammar_point_sections`, `grammar_questions`, `grammar_choice_options`, `grammar_reorder_items`, `grammar_rewrite_answers` | Không |
| Progress | `learning_activity_sessions` | Không |
| Health readiness | Database probe, không truy vấn nghiệp vụ | PostgreSQL |

Các bảng nêu trong hàng Vocabulary là schema được import bởi repository; từng endpoint chỉ dùng phần liên quan. Danh sách/chi tiết chủ đề có đọc `user_word_progress` để tính `masteredWords`; API hiện tại không có route ghi mastery này. Riêng enrollment ghi `user_lesson_progress`. Lịch ôn và tiến độ trong một lượt làm quiz/vocabulary/grammar vẫn do frontend giữ, không gửi từng câu trả lời lên backend.

## Thiết kế trong README nhưng chưa có route code

Các nội dung sau không được tính trong 26 route và chưa được đưa vào test API cho đến khi có controller/service thực tế:

- `learning-repository`: hiện có README thiết kế nhưng không có controller/module runtime.
- Reset password (`/auth/password-reset/request`, `/auth/password-reset/confirm`): được nêu như contract dự kiến trong Auth README, chưa có route trong `auth.controller.ts`.
- Profile update, avatar, change password và các route user bổ sung: mô tả trong User README, chưa có controller.
- Vocabulary sets CRUD/search thiết kế lịch sử không có route runtime; chỉ các route vocabulary đang liệt kê ở trên là active.

## Quan sát bảo mật cần đưa vào test

- Bearer JWT bắt buộc ở `/users/me`, vocabulary, quiz, grammar và progress. Không tin `userId` do client gửi cho các route này.
- Refresh/logout kiểm tra Origin và chỉ nhận refresh token từ cookie HttpOnly. Cần test cookie, Origin, replay, race rotation và việc thu hồi family.
- `POST /auth/register/verify` ghi dấu `jti` rồi fingerprint secret vào Redis bằng hai lệnh `SET NX PX`; không lưu secret thô. Cần test TTL, replay cùng token, tái dùng fingerprint và lỗi Redis giữa hai lần ghi.
- Hiện code có cooldown gửi OTP theo từng `jti`, nhưng chưa thấy rate limit login hoặc giới hạn số lần nhập OTP. Đây là điểm cần test/triage riêng; không ghi nhận rate limit là đã có.
- Quiz A–D cố ý trả đáp án đúng cho frontend. Chỉ kiểm thử ranh giới truy cập quiz, không xem field đáp án theo contract này là lộ dữ liệu ngoài ý muốn.

## Cơ sở đối chiếu

- Controllers: `backend/src/app.controller.ts`, `backend/src/health/`, `backend/src/module/{auth,user,vocabulary,quiz,grammar,progress}/`.
- Module README: README của từng module liệt kê trong bảng inventory; README mô tả đề xuất chưa triển khai đã được tách riêng ở trên.
- Tables: Drizzle schema trong `backend/src/infrastructure/database/schema/`; các repository module tương ứng.
- Không đọc `.env.local`, không gọi API thật, không kết nối DB hoặc Redis trong giai đoạn lập inventory.
