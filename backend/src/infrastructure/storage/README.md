# Cloudflare R2 storage

## Upload ảnh admin — đã triển khai code 2026-12-14

R2StoreService thêm createUploadUrl, headObject, putObject và deleteObject.
Presigned PUT 120 giây ký Content-Type; nghiệp vụ tạo ảnh PENDING trước khi xin URL.
Confirm HEAD, đọc có giới hạn và ghi snapshot đã kiểm tra sang key chính thức bằng
If-None-Match: *, không ghi đè khi confirm đồng thời. Chỉ trả capability URL trong
response upload đã được yêu cầu; không ghi URL vào database/log. Dependency
@aws-sdk/s3-request-presigner 3.1175.0 cùng S3 client. Không mở bucket public.
S3 client đặt requestChecksumCalculation=WHEN_REQUIRED để URL PUT chưa có body
không bị gắn checksum CRC32 của file rỗng; Content-Type vẫn được ký và kiểm tra.
CORS mẫu tại scripts/market-upload-cors.example.json; thay origin production đúng
môi trường và cấu hình ở bucket. Thiết kế: module/market/admin/README.md.

`R2Module` cấu hình AWS SDK S3 client để gọi Cloudflare R2 qua token `R2_CLIENT` và export `R2StoreService`. R2 hỗ trợ S3-compatible API; giữ AWS SDK, không tạo client riêng trong module nghiệp vụ. `AppModule` đã import module này.

## Cấu hình

Đặt credentials thật trong `.env.local` không được Git theo dõi; `.env.example` chỉ chứa cấu hình mẫu. Mọi thiết lập đi qua `envConfig.r2`.

| Biến | Ý nghĩa |
| ---- | ------- |
| `R2_ENABLED` | `true` để bật; mặc định tắt |
| `R2_REGION` | Bắt buộc để khớp cấu hình SDK; đặt `auto` cho R2 |
| `R2_BUCKET` | Tên bucket R2 đã tồn tại |
| `R2_ENDPOINT` | Endpoint S3 API của tài khoản R2 |
| `R2_FORCE_PATH_STYLE` | Điều khiển cách tạo URL; mặc định tắt theo ví dụ SDK R2 |
| `R2_TIMEOUT_MS` | Timeout kết nối/request và kiểm tra bucket, mặc định 5000 ms |
| `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY` | Cặp S3 credentials do R2 cấp; không dùng Cloudflare API token trực tiếp |

AWS credentials, profile và `AWS_REGION` vẫn được giữ riêng cho CloudWatch/SQS, không dùng cho R2.

## Kiểm tra kết nối

Khi bật R2, `R2StoreService.onModuleInit()` gửi `HeadBucket` để xác nhận truy cập bucket; ứng dụng dừng khởi tạo nếu kiểm tra thất bại. Thao tác này không tạo bucket hoặc ghi object. Token cần quyền Object Read (để list/đọc) hoặc Object Read & Write phù hợp feature sử dụng.

`ping()` có thể được gọi lại để kiểm tra; lỗi trả `ServiceUnavailableException` với `ErrorCode.STORAGE_UNAVAILABLE`, không lộ credentials, endpoint hoặc lỗi SDK gốc. Khi ứng dụng shutdown, client được đóng bằng `destroy()`.

Kiểm tra bucket không chứng minh quyền upload/download/delete từng object. Khi thêm use case lưu file, bổ sung quyền tương ứng, giới hạn file, quyền sở hữu và test trong module nghiệp vụ. Route upload admin thuộc Market; module storage chỉ cung cấp tích hợp kỹ thuật, không tự đặt bucket thành public.

## Upload sách multipart — thiết kế đã duyệt 2026-12-15

Triển khai upload/resume/retry part, nguồn URL hoặc file và download stream có giới hạn tốc độ; xem ../../module/market/books/README.md trong module Market. Không thêm package. Migration chỉ sinh, chưa áp dụng application DB.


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
