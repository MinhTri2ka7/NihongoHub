# Admin Chợ Nihongo

## URL sách của sản phẩm — thiết kế được duyệt, đang triển khai

Form thêm/sửa sản phẩm nhận `bookUrl` nullable. Nếu có giá trị, chỉ chấp nhận URL
HTTPS hợp lệ; chuỗi trống được chuẩn hóa thành `null`. Admin API lưu và trả URL để
quản trị viên sửa lại. Catalog public không trả field này. Khi checkout, Market
snapshot URL sang `market_order_items.book_url`; API tủ sách mới là nơi trả link cho
chủ đơn đã thanh toán. Migration thêm hai cột nullable, tạo file nhưng không chạy.

## Kích hoạt local — 2026-12-15

Đã áp dụng riêng hai migration admin 20261214163541_handy_venus và
20261214164736_colorful_typhoid_mary trên database ứng dụng theo yêu cầu tạo tài
khoản admin thử nghiệm. Đã cấp role cho đúng tài khoản người dùng chỉ định và
khởi động lại backend. Login/profile và tám API admin đọc dữ liệu trả 200;
JWT thiếu/sai trả 401, JWT role user trả 403. Phiên đăng nhập kiểm thử đã logout.
Tài khoản mới đặt mật khẩu riêng qua Quên mật khẩu. Không lưu mật khẩu/token
kiểm thử trong tài liệu. Trạng thái này thay phần “chưa áp dụng migration admin”
trong các ghi nhận kiểm chứng trước đó; R2/CORS thật vẫn chưa được kiểm chứng.

## Thiết kế được duyệt 2026-12-14

Triển khai một đợt theo yêu cầu: giao diện admin, JWT role, sản phẩm, upload ảnh,
đơn hàng, overview, tra cứu ví và nhật ký. Controller → Service → Repository.
Mọi route `/admin/market` dùng AuthGuard và RolesGuard với `@Roles('admin')`.
Role lấy từ JWT đã verify, không query DB mỗi request; hạ quyền có hiệu lực khi
JWT được cấp mới hoặc hết hạn. Không có API tự cấp quyền.

Danh sách nhận page (từ 1), pageSize (1–100, mặc định 20), search (tối đa 120 ký
tự), status/category/level phù hợp. SELECT tập ID trong subquery với toàn bộ
filter và thứ tự createdAt/id giảm dần trước khi JOIN field chi tiết. Count cùng
filter; không N+1. Sửa sản phẩm dùng updatedAt để phát hiện ghi đè, transaction
khóa sản phẩm, gắn ảnh READY và ghi audit. Không xóa sản phẩm; archived là ẩn.

Ảnh nằm trong `market_image_uploads`, được insert PENDING trước khi ký URL PUT
120 giây. Chỉ JPG/PNG/WEBP, tối đa 5 MiB, phiên upload 10 phút. Confirm theo ID và
người tạo, HEAD xác nhận tồn tại/metadata, đọc có giới hạn để kiểm tra signature,
ghi chính dữ liệu đã kiểm tra sang key chính thức không được cấp URL PUT.
Conditional update READY chống confirm đua nhau; retry trả cùng ID. Lỗi hạ tầng
giữ PENDING; sai ảnh REJECTED, quá hạn EXPIRED. READY chưa attach tồn tại 24 giờ.
Khi lưu sản phẩm, chỉ gắn ảnh của người tạo và chưa thuộc sản phẩm khác. Ảnh
published đọc qua đường public cũ; ảnh draft/preview đọc bằng API có JWT admin.
Không ghi signed URL vào DB/log. Dọn upload qua script riêng, không job tự chạy.
Script có dry-run mặc định, xử lý tối đa 100 bản ghi/lần: dọn key staging sau
15 phút và ghi stagingCleanedAt, xóa bản ghi hết hạn chưa gắn sau khi dọn R2.
Ảnh chính thức đã gắn sản phẩm không bị xóa. Cần quyền riêng để chạy --apply.

```mermaid
sequenceDiagram
    actor A as Quản trị viên
    participant UI as Frontend admin
    participant C as Controller và Guard
    participant S as Service
    participant R as Repository
    participant DB as PostgreSQL
    participant R2 as R2
    A->>UI: Chọn ảnh
    UI->>C: Xin URL kèm thông tin ảnh
    C->>C: Verify JWT và role admin, validate DTO
    C->>S: Xin upload theo danh tính đã xác minh
    S->>R: Tạo ảnh PENDING với key ngẫu nhiên
    R->>DB: Insert metadata và hạn upload
    S->>R2: Ký URL PUT cho key tạm
    S-->>UI: ID, URL PUT, headers và thời hạn
    UI->>R2: PUT file
    UI->>C: Confirm imageId
    C->>S: Xác nhận theo người tạo
    S->>R: Đọc bản ghi ảnh của người tạo
    R->>DB: SELECT metadata
    S->>R2: HEAD và đọc ảnh có giới hạn
    alt Ảnh hợp lệ
        S->>R2: Ghi byte đã kiểm tra sang key chính thức
        S->>R: Conditional update PENDING sang READY
        R->>DB: Cập nhật trạng thái
        S-->>UI: READY và đường dẫn xem trước
    else Chưa có hoặc không hợp lệ
        S-->>UI: Lỗi an toàn, cho thử lại khi phù hợp
    end
    A->>UI: Lưu sản phẩm
    UI->>C: Metadata, updatedAt và imageId
    C->>S: Validate và lưu
    S->>R: Transaction lưu sản phẩm, gắn ảnh và audit
    R->>DB: Khóa row và commit hoặc rollback
    S-->>UI: Sản phẩm đã lưu hoặc lỗi xung đột
```

## API và trách nhiệm

- GET `/admin/market/overview`, `/products`, `/products/:id`, `/orders`,
  `/orders/:id`, `/audit-logs`.
- POST `/admin/market/products`, PUT `/admin/market/products/:id`.
- POST `/admin/market/images/upload-url`, `/images/:imageId/confirm`.
- GET `/admin/market/images/:imageId`, `/products/:id/cover` (private no-store).
- Tra cứu ví/giao dịch thuộc `wallet/admin`, chỉ đọc, không sửa tiền.
- DTO riêng whitelist; trả field cho phép, không objectKey/secret.
- Infrastructure R2 thêm signing/HEAD/PUT/delete; dependency duy nhất:
  `@aws-sdk/s3-request-presigner@3.1175.0`, cùng version S3 client.
- CORS bucket cần đúng origin, PUT và Content-Type; cấu hình mẫu tại scripts.
- Migration mới tạo role, ảnh upload, audit và index; chỉ sinh, không tự áp dụng.

## Kiểm chứng và tiêu chí hoàn thành

Typecheck/test/lint/build backend và frontend; test role JWT, 401/403, OpenAPI,
DTO, phân trang ID trước join, upload sai/chưa có/hết hạn/retry, concurrency và
rollback. Review lại một lần sau code. Runtime R2/DB cần cấu hình và migration
được áp dụng; mock test không chứng minh kết nối thật.

## Kết quả triển khai và review

Đã triển khai code theo thiết kế trên. Báo cáo kiểm chứng, các lỗi phát hiện/sửa
trong review và giới hạn môi trường tại [Admin Market report](../../../../../docs/testing/ADMIN_MARKET_REPORT.md).
Backend 530 tests, frontend 52 tests, PostgreSQL tạm 9 nhóm và browser fixture 14
nhóm đạt. Typecheck/lint/build hai app đạt; format toàn backend còn ba schema cũ
ngoài task. Migration chưa áp dụng database ứng dụng; chưa xác minh upload R2 thật.

## Upload sách multipart — thiết kế đã duyệt 2026-12-15

Triển khai upload/resume/retry part, nguồn URL hoặc file và download stream có giới hạn tốc độ; xem ../books/README.md trong module Market. Không thêm package. Migration chỉ sinh, chưa áp dụng application DB.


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
