# Upload và tải file sách — 2026-12-15

## Kết quả triển khai

Form sản phẩm có **1. URL sách** và **2. Upload file sách**. Nguồn file nhận
PDF/EPUB/ZIP tối đa **10 GiB**, chia part **32 MiB**, gửi tối đa **3 part đồng
thời** trực tiếp từ trình duyệt đến R2. Không gửi binary qua Nest upload endpoint.
Backend vẫn Controller → Service → Repository; API upload kiểm JWT role admin.
Không thêm dependency. Thiết kế tại [Market books](../../backend/src/module/market/books/README.md).

Database tạo PENDING trước khi xin multipart. Session 24 giờ; presigned URL part
15 phút, xin lại cho cùng part/session khi lỗi. Client thử mỗi part tối đa ba lần,
mỗi lần xin URL mới, sau đó giữ session cho người dùng tiếp tục. Tạm dừng/unmount
hủy request trình duyệt, không xóa các part đã nhận. Sau reload, chọn lại file gốc;
metadata và fingerprint đầu/cuối file kiểm tra tránh chọn nhầm. Đây không phải
checksum toàn file. Chỉ giữ ID phiên trong localStorage theo user/sản phẩm;
không lưu URL ký, token, binary hoặc File. Cache phiên được xóa sau lưu sản phẩm.

GET phiên lấy part thật trên R2. Complete dùng ETag/size/thứ tự do R2 trả, kiểm
đủ mọi part, ghép file rồi HEAD metadata và đọc tối đa 8 byte kiểm signature.
Chỉ chuyển READY khi hợp lệ. Lease có token trong PostgreSQL chống complete/abort
đua nhau; không giữ transaction DB trong khi gọi R2. Retry nhận diện file đã ghép
để phục hồi khi response/ghi DB trước đó thất bại. READY hoàn tất lại idempotent;
file READY không bị abort. Hủy file REJECTED dọn object của đúng phiên đó.

Sản phẩm chỉ gắn file READY hợp lệ; file đã gắn không chuyển sang sản phẩm khác.
URL và file loại trừ nhau, có constraint DB. Checkout kiểm nguồn sách trong khóa
product và snapshot bookFileId vào đơn, giữ đúng file của lần mua dù admin đổi
file hiện tại. Tương thích dòng đơn cũ không có cả URL/file snapshot: có thể dùng
nguồn hiện tại. Public catalog không trả file ID/key/link tải.

## API

| Method | Path | Mục đích |
| --- | --- | --- |
| POST | `/admin/market/books/uploads` | Tạo PENDING và multipart |
| GET | `/admin/market/books/uploads/:id` | Trạng thái + part đã nhận |
| POST | `/admin/market/books/uploads/:id/parts/:partNumber/url` | Xin mới/xin lại URL part lỗi |
| POST | `/admin/market/books/uploads/:id/complete` | Ghép, kiểm tra, READY |
| POST | `/admin/market/books/uploads/:id/abort` | Hủy phiên chưa hoàn tất |
| POST | `/market/books/:fileId/download-session` | JWT + PAID, tạo quyền tải |
| GET/HEAD | `/market/books/:fileId/download` | Cookie quyền tải, stream/headers |

Mọi upload action chỉ truy cập phiên của admin hiện tại. DTO whitelist, UUID,
giới hạn dung lượng và part theo đúng file; không nhận raw key/uploadId từ client.
OpenAPI có response DTO, bearer/cookie security và các status 206/416.

## Tải sách từ từ

Người mua bấm **Tải sách** ở tủ sách hoặc sau checkout. POST có JWT xác minh đơn
PAID, cấp cookie HttpOnly theo riêng path file, thời hạn 24 giờ; DB chỉ giữ hash
token ngẫu nhiên. GET/HEAD kiểm session chưa hết hạn và kiểm lại sở hữu PAID.
Không đưa token vào query string hoặc URL, không dùng Blob/arrayBuffer tải cả file.

Browser tải attachment trực tiếp xuống đĩa qua stream backend. Luồng giới hạn
**2 MiB/giây mỗi request**, chia chunk tối đa **64 KiB**, có backpressure. Không
phải quota tổng băng thông theo tài khoản. Single Range hỗ trợ resume 206 và trả
416 kèm `Content-Range: bytes */size` khi không hợp lệ; If-Range sai trả file đầy đủ.
Đóng download hủy đọc upstream và timer ngay. Có private/no-store, nosniff và
X-Accel-Buffering:no. Nút tải dùng điều hướng attachment hiện tại, tránh popup
bị chặn sau khi chờ API.

R2 client giữ connection/header deadline, bỏ socket request timeout ngắn cho body
stream; các thao tác nhỏ dùng AbortSignal timeout riêng. Download session cookie
dùng secure config hiện có và SameSite=lax: frontend/API nên deploy cùng site.
Reverse proxy cần cho phép download lâu, không buffer lại toàn response.

## Kiểm chứng

- Backend: typecheck, lint, build; **622 tests**, trong đó 59 kiểm tra mới về
  lifecycle, part renewal, completion recovery, JWT/DTO/OpenAPI, cookie, quyền
  PAID, Range, throttle, backpressure và hủy upstream.
- Frontend: typecheck, lint, build; **63 tests**. Transfer tests kiểm 3 worker,
  xin URL mới cho part lỗi, chỉ bỏ qua part đúng size, retry hữu hạn và cancellation;
  schema không coi PENDING là READY hoặc cho trộn nguồn sách.
- PostgreSQL riêng: **7 nhóm**; migration/backfill, bigint 10 GiB, claim lease
  đồng thời, lease hết hạn, attach/rollback, snapshot file cùng transaction ví,
  token hash/expiry và source constraints. Không dùng DB ứng dụng.
- Browser fixture: **6 nhóm**, tạm dừng, reload, chọn nhầm file, gửi bù part lỗi,
  chỉ lưu file READY, form ở viewport 390px và nút tải native. Body upload trong
  browser fixture được thay bằng payload nhỏ để tránh CDP sao chép binary lớn;
  metadata file 32 MiB + 8 byte. Đây là test điều phối/UI, không phải đo upload lớn.
  Test native stream HTTP dùng body thật nhỏ; ảnh chụp đã xem lại.

Bằng chứng: `output/book-multipart-qa-20261215/database-report.json`,
`browser-report.json`, `upload-paused-desktop.png`, `upload-mobile.png`,
`purchases-mobile.png`. Runner DB: build backend, bật PostgreSQL test
127.0.0.1:55438/user admin_test rồi chạy `node scripts/testing/book-multipart-database.mjs`.
Runner xác minh port/user trước ghi, chỉ tạo và xóa schema ngẫu nhiên của chính nó.

## Review sau code

Đã review riêng ownership/JWT, nguồn sách loại trừ, immutable key, xử lý part lỗi,
lease/retry hoàn tất, snapshot ví, cookie, Range và bộ nhớ. Sửa dừng stream hủy
upstream ngay; yêu cầu response READY trước gắn file; kiểm ID response khớp phiên;
xóa cache phiên sau lưu sản phẩm để lần thêm sách sau không dùng lại file đã gắn;
giữ kiểm tra file khi phục hồi phiên. Các check liên quan được chạy lại sau sửa.

## Kích hoạt và giới hạn còn lại

Theo yêu cầu trực tiếp của người dùng ngày 2026-12-15, migration
**20261215010355_spotty_the_hand đã áp dụng vào database local nihongo** trong
transaction cùng bản ghi ledger. Hai migration học tập đã có ledger đúng hash,
không chạy lại. Đã build và restart backend cổng 3000. Số user/product/order/item
giữ nguyên; API health, catalog admin, learning admin và purchases trả 200.
Upload mới kiểm JWT thiếu 401/user role 403, UUID không tồn tại 404, metadata sai
400 trước ghi; OpenAPI có multipart/download routes. Không tạo upload thử trên R2.
Bằng chứng local: `output/activate-local-20261215/migration-report.json` và
`api-report.json`. Các ghi nhận “chưa áp dụng” trong thiết kế cũ đã được thay thế.
CORS mẫu `backend/scripts/market-upload-cors.example.json`
đã có PUT, Content-Type và ETag; bucket thật vẫn cần đúng origin của frontend.

Chưa upload/download file 10 GiB thật hoặc xác minh R2 thật trong đợt này. Signature
PDF/ZIP không thay quét malware; không giải nén ZIP trên backend. Phiên hết hạn
được chặn nhưng không có job tự động dọn metadata/object; cấu hình lifecycle R2
cho incomplete multipart và chính sách dọn file READY chưa gắn khi vận hành.
Kiểm tra form upload bằng browser viewport 390px; không coi đây là chứng minh toàn
bộ trang admin không có overflow trên mọi trình duyệt mobile.
