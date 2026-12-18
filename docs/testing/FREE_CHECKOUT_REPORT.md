# Sửa checkout sách 0đ — 2026-12-15

## Nguyên nhân và thay đổi

Admin/catalog cho phép sản phẩm giá 0đ nhưng MarketService, constraint đơn hàng và
validator response frontend đều yêu cầu tổng >0. UI gom lỗi thành thông báo không
rõ và luôn dẫn đi nạp ví. Giá 0đ là cấu hình hợp lệ của sản phẩm, nên checkout được
sửa để nhận sách miễn phí.

- Tổng đơn do backend tính từ giá DB, cho phép 0; số âm/overflow vẫn bị từ chối.
- WalletRepository khóa sản phẩm, kiểm giá/nguồn/tồn kho và ghi snapshot sách.
  Mọi tổng tiền dùng cùng conditional `UPDATE balance = balance - total WHERE
  balance >= total RETURNING balance`; tổng 0 cập nhật trừ 0 nên balance giữ nguyên.
  Ledger DEBIT chỉ ghi khi tổng dương vì ledger yêu cầu amount > 0. Đơn PAID và
  trừ tồn kho cùng transaction; lỗi ghi dòng đơn rollback toàn bộ. Ví chưa có
  được khởi tạo số dư 0 theo contract hiện tại.
- Tổng >0 giữ conditional debit và ledger >0. Giỏ trộn sách free/paid chỉ trừ tổng
  phần có tiền. Nguồn file đã mua vẫn giữ bookFileId và quyền tải như đơn thường.
- Frontend nhận response tổng 0, nút **Nhận miễn phí**, thông báo đã nhận sách và
  ví giữ nguyên. Chỉ WALLET_INSUFFICIENT_BALANCE hiện link nạp ví. Hết phiên dẫn
  đăng nhập, thay đổi tồn kho/giá tải lại danh mục, kết quả không chắc chắn dẫn
  kiểm tra tủ sách. Không khẳng định chắc chắn thanh toán thất bại khi mất phản hồi.
- Tách validator response sang `schemas/market-order.schema.ts` để kiểm contract
  độc lập transport, giữ API payload. Không thêm dependency hoặc hook mới.

## Kiểm chứng và review

- Backend: typecheck/lint/build và **626 tests** đạt, gồm 4 test giá free/mixed và
  giá âm/overflow. Frontend: typecheck/lint/build và **66 tests** đạt; test response
  free và phân loại lỗi đúng hành động.
- PostgreSQL riêng: **8 nhóm** migration/compatibility, người dùng ví 0 nhận file,
  ví đã có tiền giữ nguyên balance qua cùng conditional update, mixed debit đúng một ledger dương,
  paid thiếu tiền không ghi gì, rollback free và tranh chấp đơn vị tồn kho cuối.
- Browser fixture trên frontend local: **3 nhóm** nhận response free thành công,
  lỗi 503 không gợi ý nạp và lỗi thiếu số dư mới gợi ý nạp. Catalog được đọc thật;
  request checkout bị chặn và trả fixture, không mua/tiêu thụ stock của người dùng.
- Đã review lại tổng tiền từ DB, conditional debit chung cho mọi tổng, không ghi ledger 0, transaction/stock và
  UI không gợi ý nạp sai nguyên nhân. Ledger constraint >0 không bị nới.

Bằng chứng: `output/free-checkout-qa-20261215/database-report.json`,
`browser-report.json`, `migration-report.json`, ảnh `free-checkout-success.png`
và `service-error.png`. Runner riêng: `backend/scripts/testing/free-checkout-database.mjs`.
Runner chỉ chấp nhận PostgreSQL disposable 127.0.0.1:55438/user admin_test, tạo và
xóa đúng schema ngẫu nhiên của nó; không dùng URL ứng dụng.

## Đã kích hoạt local

Migration **20261215013528_tan_puppet_master** chỉ đổi constraint tổng đơn sang
`>=0`, đã áp dụng vào database local trong transaction cùng ledger. Số đơn, dòng
đơn, ledger và tổng số dư trước/sau migration giữ nguyên. Đã build/restart backend
và frontend, không thay giá/sản phẩm hoặc tạo đơn mua thử trên database ứng dụng.
Readiness, trang cart và các chunk JavaScript kiểm tra lại sau restart; Swagger
mô tả minimum 0. Không dùng build mới cùng server Next giữ manifest cũ.

## Sửa lại luồng ví — 2026-12-15

Bản đầu có nhánh SELECT/FOR UPDATE riêng cho tổng 0đ. Đã gộp về conditional
`UPDATE balance = balance - total WHERE balance >= total RETURNING balance` cho
cả đơn 0đ và đơn có tiền; trừ 0 giữ nguyên balance và refresh `updated_at`. Ledger
vẫn chỉ ghi khoản dương do constraint amount > 0. Tồn kho, đơn và snapshot dùng
cùng transaction như trước. Báo cáo kiểm thử phía trên ghi kết quả của lần chạy
trước refactor; sau lần refactor này chưa chạy lại kiểm chứng tích hợp.
