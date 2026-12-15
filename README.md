# NihongoHub

Nền tảng học tiếng Nhật với từ vựng, quiz và Chợ Nihongo. Frontend dùng Next.js; backend dùng NestJS, PostgreSQL, Redis và Cloudflare R2.

## Các luồng chức năng

### 1. Đăng nhập và quản lý phiên

Xác thực mật khẩu bằng Argon2id, cấp access JWT và refresh cookie HttpOnly. JWT bảo vệ API theo cơ chế stateless; refresh token được xoay hoặc thu hồi qua PostgreSQL.

![Đăng nhập và quản lý phiên](docs/assets/diagrams/auth-login.png)

[Draw.io](docs/assets/diagrams/auth-login.drawio) · [SVG](docs/assets/diagrams/auth-login.svg) · [Luồng chi tiết](docs/assets/diagrams/auth-session-flow.mmd)

### 2. Đăng ký và xác minh email

Gửi OTP qua Resend, dùng Redis kiểm soát cooldown và chống dùng lại mã xác minh. Tài khoản và phiên đăng nhập chỉ được tạo sau khi OTP hợp lệ.

![Đăng ký và xác minh email bằng OTP](docs/assets/diagrams/auth-registration.png)

[Draw.io](docs/assets/diagrams/auth-registration.drawio) · [SVG](docs/assets/diagrams/auth-registration.svg) · [Luồng chi tiết](docs/assets/diagrams/auth-registration-flow.mmd)

### 3. Tạo sản phẩm trong Chợ Nihongo

Admin upload ảnh bìa trực tiếp lên R2 bằng presigned URL. Backend kiểm tra ảnh trước khi chuyển sang READY; lưu sản phẩm, gắn ảnh và ghi audit trong cùng transaction PostgreSQL.

![Tạo sản phẩm và upload ảnh bìa](docs/assets/diagrams/market-product-create.png)

[Draw.io](docs/assets/diagrams/market-product-create.drawio) · [SVG](docs/assets/diagrams/market-product-create.svg) · [Luồng chi tiết](docs/assets/diagrams/market-product-create-flow.mmd)

### 4. Thanh toán bằng ví

Backend tính giá từ database; Redis chặn gửi checkout lặp trong 5 phút. Trừ số dư, trừ kho, tạo đơn PAID và ghi ledger DEBIT trong cùng transaction.

![Thanh toán đơn hàng bằng ví Nihongo](docs/assets/diagrams/market-checkout.png)

[Draw.io](docs/assets/diagrams/market-checkout.drawio) · [SVG](docs/assets/diagrams/market-checkout.svg) · [Luồng chi tiết](docs/assets/diagrams/market-checkout-flow.mmd)

### 5. Nạp tiền vào ví

Tạo QR chuyển khoản và mã nạp riêng. Ví chỉ được cộng khi webhook SePay hợp lệ, khớp tài khoản, mã và số tiền; giao dịch lặp không được cộng lần hai. Giao diện kiểm tra trạng thái mỗi 5 giây.

![Nạp ví qua VietQR và webhook SePay](docs/assets/diagrams/wallet-topup.png)

[Draw.io](docs/assets/diagrams/wallet-topup.drawio) · [SVG](docs/assets/diagrams/wallet-topup.svg) · [Luồng chi tiết](docs/assets/diagrams/wallet-topup-flow.mmd)

### 6. Upload file lớn bằng R2 multipart — đang triển khai

File sách tối đa **10 GiB**, chia part **32 MiB**, upload tối đa **3 part đồng thời** trực tiếp lên R2 bằng presigned URL. **Part nào lỗi thì xin URL mới và gửi lại đúng part đó**, giữ các part đã thành công. Khi resume, backend lấy `ListParts` từ R2; khi hoàn tất, backend xác minh các part/ETag rồi ghép file và chuyển `READY`.

![Upload file lớn lên R2 bằng multipart, xin lại URL và retry riêng part lỗi](docs/assets/diagrams/r2-multipart-upload.png)

[Draw.io](docs/assets/diagrams/r2-multipart-upload.drawio) · [SVG](docs/assets/diagrams/r2-multipart-upload.svg) · [Luồng chi tiết](docs/assets/diagrams/r2-multipart-upload-flow.mmd)

Thông số theo [module upload sách](backend/src/module/market/books/README.md); phần này đang triển khai, chưa xác nhận upload R2 thật với file 10 GiB.

## Thiết kế đề xuất

### 7. Import CSV bất đồng bộ

Client xin presigned URL và upload CSV trực tiếp lên R2. API xác nhận file rồi tạo job BullMQ; worker lấy job, tải CSV, kiểm tra dữ liệu và ghi PostgreSQL. BullMQ dùng Redis lưu job, tiến độ và kết quả. **Luồng này là thiết kế mô phỏng, chưa triển khai trong ứng dụng.**

![Thiết kế upload CSV lên R2 bằng presigned URL và xử lý qua BullMQ Worker](docs/assets/diagrams/csv-import-r2-bullmq.png)

[Draw.io](docs/assets/diagrams/csv-import-r2-bullmq.drawio) · [SVG](docs/assets/diagrams/csv-import-r2-bullmq.svg) · [Luồng chi tiết](docs/assets/diagrams/csv-import-proposed-flow.mmd)

## Tài liệu phát triển

[Mục lục tài liệu](docs/README.md) · [Backend](backend/README.md) · [Frontend](frontend/README.md) · [Mobile](docs/mobile/README.md)
