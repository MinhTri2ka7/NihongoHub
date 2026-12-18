# Admin Quiz, Vocabulary and Grammar — 2026-12-15

## Phạm vi triển khai

Người dùng duyệt triển khai cả ba nhóm trong một đợt và review sau code.
Frontend có `/admin/quizzes`, `/admin/vocabulary`, `/admin/grammar`, dùng shell
quản trị hiện có, form nhập liệu và xem trước, không nhập JSON thủ công.

- Quiz: tạo/sửa quiz hệ thống A–D hoặc từ vựng, nháp/xuất bản, chọn đáp án,
  giải thích và sắp xếp. Quiz cá nhân không nằm trong phạm vi admin authoring.
- Từ vựng: kho từ chung, thêm/sửa và import CSV tối đa 500 dòng/1 MiB;
  chủ đề → chặng → danh sách từ có thứ tự. Sửa liên kết giữ ID chặng và tiến độ.
- Ngữ pháp: chủ đề → chặng → mẫu → phần lý thuyết; khối đoạn văn/cấu trúc/ví dụ.
  Câu hỏi có đủ CHOOSE_PATTERN, DIALOGUE_GAP, REORDER_SENTENCE, REWRITE_SENTENCE.

## API và dữ liệu

Controller → Service → Repository. Mọi controller mới dùng AuthGuard,
RolesGuard, `@Roles('admin')` và JWT đã xác minh. DTO whitelist, kiểm tra UUID và
quan hệ cha-con, response DTO Swagger riêng. Không nhận owner/visibility từ client.
Danh sách lọc trong subquery SELECT ID, sắp xếp ổn định rồi JOIN dữ liệu trang.
Giới hạn pageSize 100, page 10000, search 100 ký tự; escape wildcard LIKE.

PUT yêu cầu expectedUpdatedAt, khóa bản ghi và tăng version tối thiểu 1 ms.
Thay danh sách câu/từ/subtype trong transaction; ID câu quiz cũ được giữ.
Chi tiết gồm nhiều query dùng repeatable-read read-only để version và nội dung
cùng snapshot. Lỗi 409 giữ form; người dùng cần đóng/mở để tải phiên bản mới.
Reader từ vựng lọc published ở cả list, direct stage/word read và enrollment.
Ngữ pháp sử dụng visibility topic/question hiện có; stage/point/section đi theo topic.

## Migration và kích hoạt

Cập nhật 2026-12-15: kiểm tra database local thấy cả hai migration learning đã có
ledger đúng hash và đủ cột/index. Không áp dụng lại. Backend đã build/restart,
GET admin words/topics/quizzes/grammar topics trả 200. Ghi nhận chưa kích hoạt
bên dưới là trạng thái tại thời điểm hoàn thành code, được cập nhật này thay thế.

Hai migration mới đã sinh và kiểm chứng trên PostgreSQL riêng:

1. `20261214175736_absent_phil_sheldon`: status topic/stage từ vựng, updatedAt
   từ chung và các bảng ngữ pháp. Dữ liệu từ vựng cũ được backfill published;
   mặc định bản ghi mới draft.
2. `20261214180602_tired_reptil`: index phân trang từ, topic và quiz.

Chưa áp dụng hai migration này vào database ứng dụng, chưa restart các server
ứng dụng để kích hoạt phần học tập. Cần áp dụng đúng hai migration sau khi kiểm
tra ledger, rồi khởi động backend/frontend bằng build mới. Không chạy lại toàn
bộ lịch sử migration: môi trường local có những migration cũ khác hash.
Không thêm package, không sửa dữ liệu học thật, không thay CORS R2 trong đợt này.

## Kiểm chứng

- Backend: typecheck, lint, 563 tests và build; gồm ma trận JWT 401/403/admin,
  DTO lồng nhau, từ chối owner injection, multipart CSV và OpenAPI mọi route mới.
- Frontend: typecheck, lint, 59 tests và build.
- PostgreSQL thật: 13 nhóm kiểm tra migration/backfill, đọc nháp, thứ tự liên
  kết, giữ tiến độ, ghi đồng thời, rollback, quiz riêng, 4 subtype ngữ pháp,
  sai parent, phân trang và literal search. Có EXPLAIN ANALYZE query ID-first.
- Chrome: 13 nhóm kiểm tra form, chi tiết, preview, tạo từ/quiz, CSV, điều hướng curriculum,
  bốn dạng câu, báo lỗi/retry và viewport 390px. Toàn bộ API trình duyệt dùng
  fixture bị chặn ở CDP, không gửi ghi vào backend ứng dụng. Ảnh chụp đã xem lại.

Bằng chứng: `output/admin-learning-qa-20261215/database-report.json`,
`browser-report.json`, ảnh PNG và script `browser-check.mjs` cùng thư mục.
Chạy lại database: build backend, bật PostgreSQL test 127.0.0.1:55438 với user
admin_test, rồi `node scripts/testing/admin-learning-database.mjs` trong backend.
Script xác minh port/user, chỉ tạo và xóa schema ngẫu nhiên của chính lần chạy.

## Review sau code

Đã review quyền JWT, scope quiz hệ thống, DTO, quan hệ cha-con, SQL tham số hóa,
subquery ID, version, transaction, reader published và cleanup request UI.
Sửa lỗi Swagger bị decorator trùng làm mất response schema; bỏ import thừa;
đồng bộ snapshot khi đọc chặng/từ. Các kiểm tra liên quan được chạy lại sau sửa.
Không phát hiện lỗi chặn trong phạm vi kiểm chứng. Chưa kiểm chứng ghi qua HTTP
trên database ứng dụng hoặc tải lớn; bộ PostgreSQL dùng dữ liệu nhỏ, không phải
đánh giá năng lực production.
