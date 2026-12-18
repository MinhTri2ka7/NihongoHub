# Book multipart upload and download

## Thiết kế đã duyệt — 2026-12-15

Người dùng duyệt một đợt multipart + API xin lại part lỗi, nguồn sách URL hoặc
file, tải xuống từng phần để tránh gom cả file vào RAM. Giới hạn 10 GiB/file,
PDF/EPUB/ZIP, part 32 MiB, tối đa 3 part đồng thời. Không thêm dependency.

Controller → Service → Repository; mọi API upload verify JWT + RolesGuard +
@Roles('admin'). Session PENDING được insert trước CreateMultipartUpload. Key do
server tạo, chỉ lưu key/uploadId metadata, không lưu signed URL. Session 24 giờ;
URL part 15 phút, xin lại theo số part. GET trạng thái lấy ListParts từ R2 làm
nguồn thật; client chọn lại đúng file sau reload (metadata + fingerprint SHA256
của đầu/cuối file), tiếp tục phần thiếu. Complete đọc part/size/ETag từ R2,
không tin client. Lease database ngăn complete/abort đua nhau, retry sau lease
khôi phục khi object đã ghép nhưng response/DB bị lỗi. HEAD + 8 byte đầu kiểm
tra size/type/signature rồi READY. Signature không thay thế quét malware.

Sản phẩm chọn bookSource url/file; bookUrl và bookFileId loại trừ nhau. Chỉ file
READY của admin tạo được attach; file đã attach chỉ được giữ cùng sản phẩm.
Checkout khóa product và snapshot file ID vào dòng đơn; đổi file không đổi đơn cũ.
Đơn cũ cả URL/file snapshot null có thể dùng nguồn hiện tại (tương thích tủ sách cũ).
Catalog public không trả file/key/link download.

POST /market/books/:fileId/download-session yêu cầu JWT và đơn PAID sở hữu file,
tạo token ngẫu nhiên, chỉ lưu hash DB, cookie HttpOnly theo path file trong 24h.
Response chỉ có đường dẫn download không có token. GET/HEAD download đọc cookie,
kiểm tra session và PAID, stream với backpressure, chunk 64 KiB, giới hạn 2 MiB/s
mỗi stream, hỗ trợ single Range/206/416 và If-Range. Trình duyệt tải trực tiếp,
không dùng fetch Blob/arrayBuffer toàn file. Request ngắt hủy stream upstream.
Cookie sử dụng secure config hiện có; cross-site deployment cần domain same-site.
Đây là giới hạn mỗi stream, không phải quota tổng băng thông mỗi tài khoản.

```mermaid
sequenceDiagram
    actor A as Admin
    participant UI as Frontend
    participant C as Controller và Guard
    participant S as Book Service
    participant R as Book Repository
    participant DB as PostgreSQL
    participant R2 as R2
    A->>UI: Chọn file sách
    UI->>C: Xin upload với metadata và fingerprint
    C->>S: JWT admin hợp lệ, DTO hợp lệ
    S->>R: Tạo PENDING
    R->>DB: Insert metadata
    S->>R2: Khởi tạo multipart
    S-->>UI: Mã session và cỡ part
    loop Từng part cần gửi hoặc thử lại
        UI->>C: Xin URL part theo session
        C->>S: Kiểm tra chủ phiên và hạn
        S-->>UI: URL part tạm thời
        UI->>R2: PUT phần file
    end
    UI->>C: Hoàn tất session
    C->>S: Gọi complete
    S->>R: Claim lease
    R->>DB: Conditional update
    S->>R2: ListParts, Complete, HEAD và kiểm tra prefix
    alt Đủ phần và hợp lệ
        S->>R: Lưu READY
        R->>DB: Update theo lease
        S-->>UI: File sẵn sàng gắn sản phẩm
    else Thiếu phần hoặc lỗi tạm thời
        S-->>UI: Báo lỗi, giữ phiên cho retry
    end
```

## File và kiểm chứng

Thêm book-upload controller/service/repository/DTO và book-download
controller/service, stream helper trong books/. Schema market_book_files và
market_book_download_sessions, product/order thêm source/file ID. Sửa wiring,
admin product validation/attach, market + wallet snapshots và response DTO.
Frontend thêm hook use-book-upload, book-upload component, upload service/schema,
download button/service; sửa form/schema, tủ sách và checkout success. Hook quản
lý tiến độ part, AbortController, pause/retry/cancel và resume metadata theo user;
cleanup hủy request khi unmount, không tự xóa session đang upload.
Tái dùng Drawer/Button, không thêm component global. Sửa README/CORS mẫu/test.
Chỉ sinh migration; áp dụng application DB/deploy cần yêu cầu riêng.

Vitest service/storage/HTTP/JWT/DTO/OpenAPI và streaming range/throttle/cancel;
frontend tests multipart retry/resume/source exclusivity; typecheck/lint/test/build
hai module; PostgreSQL riêng kiểm transaction/snapshot/lease, browser desktop/mobile
và review cuối. Không coi mock là chứng minh upload R2 thật hoặc test 10 GiB thật.

## Upload file sách — đã triển khai code 2026-12-15

Sản phẩm chọn URL hoặc file PDF/EPUB/ZIP tối đa 10 GiB. Multipart 32 MiB, 3 part
đồng thời, API xin lại URL part lỗi, pause/resume và chỉ gắn READY. Checkout giữ
snapshot file ID theo đơn. Tải sách bằng attachment stream 2 MiB/giây/request,
Range/206/416 và cookie HttpOnly sau xác minh JWT/PAID; không gom cả file vào RAM.
Xem [báo cáo và review](../../../../../docs/testing/BOOK_MULTIPART_REPORT.md). Migration mới
20261215010355_spotty_the_hand chỉ kiểm chứng trên PostgreSQL riêng; chưa áp dụng
vào database ứng dụng hoặc restart server ứng dụng. Không thêm package.

## Đã kích hoạt local multipart — 2026-12-15

Theo yêu cầu người dùng, đã áp dụng riêng migration 20261215010355_spotty_the_hand
vào database local nihongo trong transaction + ledger, build và restart backend
cổng 3000. Hai migration learning đã có ledger đúng hash, không chạy lại. Sản phẩm,
đơn và dòng đơn giữ nguyên. Health/ready, API sản phẩm, học tập và purchases đều
200; route multipart/download đã nạp và kiểm đúng JWT admin. Không tạo upload thử
hoặc thay CORS bucket. Ghi nhận “chưa áp dụng migration multipart” trước đây đã
được thay thế. Báo cáo: [Book multipart](../../../../../docs/testing/BOOK_MULTIPART_REPORT.md).
