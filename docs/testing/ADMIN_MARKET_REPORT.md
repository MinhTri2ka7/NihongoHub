# Admin Chợ Nihongo — kiểm chứng và review 2026-12-14

## Phạm vi đã triển khai

- Frontend `/admin`, `/admin/products`, `/admin/orders`, `/admin/wallet`, `/admin/audit`.
- Tạo/sửa/ẩn sản phẩm; không hard delete, không sửa tiền.
- JWT mới có role lấy từ database khi tạo session/refresh. AuthGuard → RolesGuard
  và `@Roles('admin')` kiểm tra JWT đã xác minh, không đọc role DB mỗi request.
- Ảnh insert PENDING trước presign, PUT R2 trực tiếp, confirm HEAD/đọc có giới hạn,
  xác minh metadata/signature, ghi snapshot immutable rồi READY và thông báo UI.
- Mọi danh sách admin phân trang bằng subquery chọn ID đã lọc/sort trước JOIN.
- Gắn ảnh, cập nhật sản phẩm và audit cùng transaction; updatedAt chống ghi đè.
- Hai migration admin đã sinh; chỉ thử trong PostgreSQL tạm, chưa áp dụng DB ứng dụng.

Thiết kế và contract: [Backend](../../backend/src/module/market/admin/README.md),
[Wallet](../../backend/src/module/wallet/admin/README.md),
[Frontend](../../frontend/src/features/admin/README.md).

## Kiểm tra backend

- Typecheck, Oxlint, Vitest và build: kết quả cuối được cập nhật bên dưới.
- HTTP integration dùng JWT ký thật: thiếu token, user role, token cũ thiếu role,
  token sửa payload, admin hợp lệ; DTO/page/filter và OpenAPI.
- Unit upload: insert trước ký URL, lỗi ký, chưa có object, sai chủ sở hữu, hết hạn,
  sai metadata/signature, object thay đổi sau HEAD, storage lỗi và confirm lặp/race.
- S3 signing offline với credentials giả: ký Content-Type, TTL 120 giây, không
  checksum CRC32 của nội dung rỗng; final PUT dùng If-None-Match: *.

## Kiểm tra PostgreSQL

Runner [admin-market-database.mjs](../../backend/scripts/testing/admin-market-database.mjs)
dùng cluster tạm 127.0.0.1:55438/admin_test, kiểm tra danh tính trước khi tạo schema
ngẫu nhiên. Không lấy connection URL của ứng dụng; schema thử được xóa sau chạy.

9 nhóm đạt: áp dụng hai migration mới trên baseline tối thiểu; tạo sản phẩm/audit;
phân trang không trùng/thiếu và escape wildcard; pending không attach và READY race;
gắn ảnh atomic và edit race; slug conflict rollback không thêm audit; đơn nhiều dòng
không nhân bản trang; ví/top-up/ledger; session/refresh nhận role hiện tại.

Đã chạy EXPLAIN (ANALYZE, BUFFERS) cho SELECT sản phẩm. SQL thực tế chọn ID bằng
subquery có LIMIT trước join bìa. Dataset chỉ ba sản phẩm: không đại diện tải lớn.
Runner không tái tạo toàn bộ constraint/migration lịch sử hoặc test lại checkout.
Report: [database-report.json](../../output/admin-qa-20261214/database-report.json).

## Kiểm tra frontend và trình duyệt

Typecheck, ESLint, 52 Node tests và production build đạt; typecheck/lint được chạy
lại sau format. Bốn test mới kiểm tra biên form, chỉ nhận ảnh READY, role profile
và aggregate doanh thu không mất độ chính xác.

Browser dùng Chrome headless và API fixture, không ghi dữ liệu backend/R2 thật.
14 nhóm đạt: bảng desktop, trang hai, filter reset page, upload/confirm READY,
tạo sản phẩm, overview/đơn/ví/audit, chi tiết snapshot đơn, tab ví, mobile 390px,
lỗi API/retry và UI từ chối user role. Không ghi nhận JavaScript exception.
Đã xem ảnh desktop/mobile và sửa lỗi dialog vượt chiều rộng thiết bị.
Report: [report.json](../../output/admin-qa-20261214/report.json).

## Review sau code

Đã rà lại phân quyền, field response, SQL/filter/sort/count, transaction, upload
replay/race, cleanup, hook cancellation, form focus và layout responsive.
Các vấn đề phát hiện đã xử lý:

1. Mobile dialog giãn viewport và cắt nội dung: khóa chiều rộng dvw, sửa grid
   min-width; thêm assertion theo 390px thực, chụp lại và kiểm tra trực quan.
2. SDK presign tự thêm checksum CRC32 body rỗng: đặt WHEN_REQUIRED và thêm test.
3. PUT cũ ghi lại key upload: chỉ cấp URL staging; final snapshot không được cấp
   URL PUT và ghi bằng If-None-Match để không ghi đè.
4. Edit đồng thời: row lock, expectedUpdatedAt và timestamp tăng tối thiểu 1ms;
   real PostgreSQL race chỉ có một update thành công.
5. Cleanup lặp batch cũ: xóa record chưa attach sau khi dọn object; staging đã dọn
   có timestamp tiến độ. Final đã attach luôn được giữ.
6. Preview bìa hiện tại và logout mobile: Blob có auth, revoke URL khi cleanup;
   thêm logout mobile, bỏ liên kết Quản trị trùng trong sidebar admin.

Không ghi nhận lỗi chặn còn lại trong phạm vi các check đã thực hiện. Giới hạn
bên dưới vẫn cần xác nhận ở môi trường thật.

## Giới hạn và bước kích hoạt

- Chưa áp dụng migration database ứng dụng, chưa cấp role cho tài khoản thật.
- Chưa thử PUT/HEAD/GET bucket R2 thật hoặc thay CORS; chỉ cấu hình mẫu, signing
  offline và storage mock. Cần origin thực và quyền object tương ứng.
- Chưa chạy cleanup --apply hoặc set-user-role --apply trên dữ liệu ứng dụng.
- Hạ role không thu hồi JWT cũ ngay; token mới đọc role hiện tại, token cũ chờ hết hạn.
- Format check toàn backend có lỗi cũ ở ba schema Grammar/Quiz; không sửa ngoài phạm vi.
- Không commit/push/deploy trong task này.
- Cụm PostgreSQL, preview server và Chrome kiểm thử đã dừng. Bộ duyệt tự động
  từ chối xóa thư mục postgres-test/chrome-profile nên dữ liệu kiểm thử còn dưới
  output/admin-qa-20261214; không thử xóa bằng cách khác.

## Kết quả cuối

- Backend: typecheck, lint, build đạt; 530/530 tests đạt (59 files).
- Frontend: typecheck/lint đạt sau format; 52/52 tests và production build đạt.
- PostgreSQL tạm: 9/9 nhóm đạt, có EXPLAIN (ANALYZE, BUFFERS).
- Browser: 14/14 nhóm đạt; đã xem screenshot desktop/mobile sau sửa dialog.
- Format check: file thuộc admin đạt; toàn backend còn ba schema cũ ngoài phạm vi.
- Migration ứng dụng/R2 thật/cấp role tài khoản: chưa thực hiện.

## Bổ sung kích hoạt và kiểm thử thật — 2026-12-15

Người dùng yêu cầu tạo tài khoản admin cụ thể để thử. Email chưa tồn tại nên đã
provision tài khoản mới role admin bằng password hash Argon2id của mật khẩu ngẫu
nhiên chỉ giữ trong bộ nhớ khi test. Người dùng đặt mật khẩu riêng qua flow Quên
mật khẩu; không gửi email hoặc công bố mật khẩu/token trong tác vụ này.

Đã đối chiếu lịch sử và áp dụng đúng hai migration admin, không chạy gộp migration
khác. Một số hash migration lịch sử khác file hiện tại đã có sẵn; giữ nguyên các
bản ghi đó, không chỉnh sửa hoặc chạy lại migration lịch sử.

Backend được khởi động lại. Login 200; profile đúng tài khoản/role admin 200;
overview/products/orders/audit và wallet overview/wallets/transactions/top-ups đều
200. Thiếu/sai JWT 401; JWT ký hợp lệ role user 403. Logout phiên test trả 204.
Các bước này thay giới hạn “chưa migration/chưa cấp role” của lượt code trước;
không chứng minh PUT/HEAD/CORS với bucket R2 thật.

Frontend production cũ trả 404 cho /admin; đã khởi động lại bản build mới.
/admin, /admin/products, /admin/orders, /admin/wallet, /admin/audit và
/forgot-password đều trả 200 trên localhost:3001 sau khi khởi động lại.
