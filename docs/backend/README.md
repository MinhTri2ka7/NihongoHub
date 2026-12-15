# Tài liệu kỹ thuật backend

## Kích hoạt local — 2026-12-15

Đã áp dụng riêng hai migration admin 20261214163541_handy_venus và
20261214164736_colorful_typhoid_mary trên database ứng dụng theo yêu cầu tạo tài
khoản admin thử nghiệm. Đã cấp role cho đúng tài khoản người dùng chỉ định và
khởi động lại backend. Login/profile và tám API admin đọc dữ liệu trả 200;
JWT thiếu/sai trả 401, JWT role user trả 403. Phiên đăng nhập kiểm thử đã logout.
Tài khoản mới đặt mật khẩu riêng qua Quên mật khẩu. Không lưu mật khẩu/token
kiểm thử trong tài liệu. Trạng thái này thay phần “chưa áp dụng migration admin”
trong các ghi nhận kiểm chứng trước đó; R2/CORS thật vẫn chưa được kiểm chứng.

## Admin Chợ Nihongo — cập nhật code 2026-12-14

[Market admin](../../backend/src/module/market/admin/README.md) triển khai quản trị
sản phẩm, upload ảnh PENDING/READY, overview, đơn và nhật ký. [Wallet admin](../../backend/src/module/wallet/admin/README.md)
tra cứu ví/giao dịch. Role trong JWT được kiểm tra bởi AuthGuard → RolesGuard và
@Roles('admin'), không query role mỗi request. Profile trả role, R2 hỗ trợ presigned
PUT/HEAD/final immutable object. Migration ứng dụng chưa được áp dụng trong task.

**AI phải đọc README này trước mỗi lần viết hoặc sửa code backend**, sau đó đọc các tài liệu liên quan trong [structure/](./structure/README.md) và code thực tế của task. Tài liệu mô tả cấu trúc kỹ thuật hiện tại, ranh giới giữa các phần và những kiểm tra bắt buộc.

Đọc cùng [backend/AGENTS.md](../../backend/AGENTS.md) để tuân thủ quy trình làm việc và [backend/README.md](../../backend/README.md) để biết cách cấu hình, chạy ứng dụng.

## Cách đọc trước khi code

1. Đọc README này và `backend/AGENTS.md` ở đầu mỗi task code, kể cả khi đã đọc ở task trước.
2. Đọc [quy ước code](./structure/CODING_CONVENTIONS.md) và [thiết kế module](./structure/MODULE_DESIGN.md).
3. Đọc thêm tài liệu phù hợp với phạm vi thay đổi trong bảng dưới.
4. Đối chiếu với code, `backend/package.json` và cấu hình thực tế; xác định module sở hữu, dependency và contract bị ảnh hưởng trước khi triển khai.
5. Thực hiện quy trình lập plan, xác nhận và kiểm chứng theo `backend/AGENTS.md`. Cập nhật tài liệu liên quan nếu thay đổi cấu trúc hoặc contract.

Trước khi làm auth, đọc [README của module auth](../../backend/src/module/auth/README.md). AuthModule hiện có đăng ký/xác minh email, gửi OTP qua EmailService/Resend, login, access JWT và refresh token rotation/logout. README ghi các luồng và giới hạn hiện tại; Redis, repository và API auth đã được triển khai. Với module khác, đọc README ngay trong thư mục module và viết/cập nhật thiết kế trước khi triển khai theo [quy tắc sơ đồ chung](../ai-rules/README.md#viết-thiết-kế-vào-readme-trước-khi-triển-khai).

Trước khi làm profile, avatar hoặc đổi mật khẩu có xác thực, đọc [README của module user](../../backend/src/module/user/README.md). Thiết kế dùng danh tính từ JWT đã verify, upload avatar qua R2 presigned URL và interface auth để đổi mật khẩu/thu hồi phiên; hiện chưa có code user được triển khai.

Trước khi làm kho tài liệu học tập, đọc [README Learning Repository](../../backend/src/module/learning-repository/README.md). Các feature folder, list tài liệu theo offset, upload, document, search tiêu đề và usage được chia bằng tiêu đề ngay trong README; database do người dùng quản lý, chỉ giữ query mẫu. Hiện chưa có code module.

Trước khi làm bài học/từ vựng, đọc [README Vocabulary](../../backend/src/module/vocabulary/README.md). Schema tách chủ đề, chặng, thư viện từ public và kho CSV cá nhân; `lesson_words` gán từ public vào chặng theo thứ tự dương, không giới hạn 10 từ hoặc ép level. API đọc chủ đề, chặng và từ chặng đã kết nối frontend 5 trò; kết quả mastery vẫn chỉ trong phiên. [Progress API](../../backend/src/module/progress/README.md) lưu riêng thống kê tổng hợp phiên hoàn tất, không lưu mastery hay đáp án. Local có 5 chủ đề/10 chặng và 42 từ public.

Trước khi làm quiz tự soạn A–D, đọc [README Quiz API](../../backend/src/module/quiz/README.md). Module chỉ đọc quiz/câu hỏi đã publish, trả cả đáp án đúng; frontend tự xử lý chấm điểm, mastery và ôn tập, không lưu attempt/progress.

Thống kê hoạt động học thuộc [Progress API](../../backend/src/module/progress/README.md). Module nhận tổng số liệu phiên hoàn tất từ frontend, lưu theo user đã xác thực và tổng hợp ngày/tuần; không lưu đáp án hoặc mastery, không ảnh hưởng chấm điểm hay mở chặng.

Trước khi làm Chợ Nihongo, đọc [README Market](../../backend/src/module/market/README.md). API catalog public đọc sản phẩm đã publish từ PostgreSQL; ảnh bìa stream từ Cloudflare R2 theo object key lưu trong database. Tủ sách yêu cầu JWT và chỉ trả URL từ đơn PAID của user hiện tại. Dữ liệu demo local được nạp bằng `npm run db:seed:market-demo`.

| Khi thực hiện | Tài liệu phải đọc thêm |
| ------------- | --------------------- |
| Thêm chức năng, thay đổi ranh giới hoặc dependency giữa module | [MODULE_DESIGN.md](./structure/MODULE_DESIGN.md) |
| Viết/sửa API, auth, validation, logging hoặc xử lý lỗi HTTP | [HTTP_PIPELINE.md](./structure/HTTP_PIPELINE.md) |
| Đổi route, DTO, status hoặc tài liệu API | [SWAGGER.md](./structure/SWAGGER.md) |
| Viết/sửa Repository, truy vấn, index hoặc transaction | [DATA_ACCESS.md](./structure/DATA_ACCESS.md) |

## Cấu trúc kỹ thuật hiện tại

Backend dùng NestJS, TypeScript strict, ESM, Express, Drizzle với PostgreSQL và Vitest. Import tương đối trong TypeScript dùng đuôi `.js` theo cấu hình ESM hiện tại.

```text
backend/
├── src/
│   ├── main.ts             # Khởi tạo ứng dụng
│   ├── app.module.ts       # Lắp ghép module và global provider
│   ├── bootstrap/          # Cấu hình request logging, Swagger
│   ├── config/             # envConfig, điểm đọc biến môi trường
│   ├── common/             # Thành phần kỹ thuật dùng chung
│   ├── health/             # API kiểm tra tình trạng ứng dụng/database
│   ├── infrastructure/     # Database, CloudWatch, Cloudflare R2, SQS và email Resend
│   └── module/             # auth/ có service nền tảng; các module khác có README thiết kế
└── test/                   # Test và thiết lập Vitest
```

- `main.ts` gọi cấu hình request logging và Swagger, bật shutdown hooks rồi khởi động server.
- `app.module.ts` lắp ghép Health, Database, CloudWatch, Cloudflare R2, SQS, Email, Verifications và Observe; đăng ký exception filter qua `APP_FILTER`.
- `common/` hiện có logging, middleware, filter, mã lỗi và các thành phần verification JWT/TOTP.
- `infrastructure/database/` chứa cấu hình kết nối, schema, relations và kiểm tra kết nối. Database hiện được cấu hình qua `@nestjs/drizzle`, inject bằng `@InjectDrizzle()`.
- `infrastructure/storage/` chứa `R2Module`, AWS SDK S3-compatible client DI và `R2StoreService`; đọc [hướng dẫn cấu hình Cloudflare R2](../../backend/src/infrastructure/storage/README.md). Khi bật, module kiểm tra bucket lúc khởi động và đóng client khi shutdown.
- `infrastructure/queue/` chứa SqsModule và SqsMessageService, gửi text/JSON theo Queue URL từ envConfig.queue; đọc [hướng dẫn SQS](../../backend/src/infrastructure/queue/README.md). Mặc định tắt; khi bật validate config, không gửi message lúc startup và đóng client khi shutdown.
- `infrastructure/email/` chứa EmailModule/EmailService, ba template HBS và adapter Resend dùng SDK Node chính thức trong adapter folder hiện có. Đọc [email README](../../backend/src/infrastructure/email/README.md) và [config README](../../backend/src/config/README.md). Không gửi thật lúc startup/test. Auth dùng EmailService để gửi OTP đăng ký; chưa có scheduler nhắc học.
- Test hiện có cả trong `src/` và `test/`. Test mới đặt tại `test/src/` đối xứng source theo `backend/AGENTS.md`; không tự di chuyển test không liên quan.

### Phân biệt hiện trạng với quy ước triển khai

Các tài liệu trong `structure/` có cả quy ước mục tiêu. Không suy ra một thành phần đã tồn tại chỉ vì được nhắc trong ví dụ:

- Biome là quy ước mục tiêu; scripts hiện tại vẫn dùng Prettier và Oxlint.
- Token DI `DATABASE` là quy ước trong tài liệu data access; code hiện tại dùng `@InjectDrizzle()`.
- `src/modules/<feature>/` trong mẫu thiết kế là vị trí đề xuất; hiện có thư mục `src/module/`. Xác định vị trí thống nhất trước khi tạo module, không tự tạo hai hệ thống thư mục song song.
- Prefix `/api/v1`, global validation pipe, Helmet, CORS và Guard xác thực mặc định chưa được thiết lập trong bootstrap/module hiện tại. Kiểm tra implementation trước khi dùng `@Public()` hoặc `@CurrentId()`.

Nếu task cần áp dụng quy ước chưa có, nêu rõ thay đổi cần thiết trong phạm vi triển khai. Không tự coi cấu hình đã tồn tại, không nới quy tắc và không migration hàng loạt ngoài task.

## Ranh giới giữa các phần

- **Bootstrap/config:** thiết lập HTTP và cấu hình; code ứng dụng lấy biến môi trường qua `envConfig`.
- **Controller/Pipe/DTO:** tiếp nhận HTTP, validate/chuyển kiểu, mô tả API; Controller gọi interface của Service, không query database.
- **Guard/Policy:** Guard kiểm tra điều kiện truy cập endpoint; Policy tập trung quy tắc quyền nghiệp vụ dùng lại. Repository vẫn lọc phạm vi dữ liệu được phép.
- **Service:** điều phối use case, kiểm tra nghiệp vụ và chuyển lỗi đã nhận diện thành exception phù hợp; không ghép SQL hoặc phụ thuộc Express response.
- **Repository:** truy vấn, chọn rõ field, lọc quyền sở hữu và thực thi transaction ngắn; không quyết định HTTP status.
- **Module:** sở hữu nghiệp vụ và các contract liên quan; module khác gọi interface/policy công khai, không import Repository nội bộ.
- **Infrastructure/common:** hạ tầng và tiện ích kỹ thuật dùng chung; không dùng làm nơi gom nghiệp vụ riêng của domain.

## Kiểm tra bắt buộc

Với task thay đổi code, test hoặc cấu hình, chạy trong `backend/` theo `AGENTS.md`:

```bash
npm run typecheck
npm run test
npm run lint
```

- Chạy thêm `npm run build` và integration test phù hợp khi thay đổi ảnh hưởng bootstrap, HTTP, database, dependency hoặc cấu hình build/test. Dự án hiện duy trì unit test và integration test, cùng chạy bằng `npm test`.
- Khi đổi route/DTO, integration test kiểm tra OpenAPI: path, method, auth, input, required fields, response schema và các status dự kiến; đối chiếu response HTTP thực tế.
- Với truy vấn/transaction, kiểm tra quyền sở hữu, phân trang, lỗi constraint và commit/rollback khi liên quan; kiểm tra execution plan cho truy vấn phức tạp hoặc quan trọng.
- Không gọi private method để test; kiểm thử qua route, interface Service hoặc interface Repository theo lớp cần xác minh.
- Báo rõ check đã chạy, kết quả và check chưa chạy/chưa đạt cùng lý do. Không tuyên bố đã kiểm chứng khi chưa chạy hoặc còn lỗi.
- Với thay đổi chỉ là tài liệu, kiểm tra nội dung, đường dẫn và liên kết; không cần chạy test ứng dụng.

## Admin nội dung học tập — 2026-12-15

Đã triển khai Quiz + Từ vựng + Ngữ pháp trong một đợt: frontend form/xem trước,
API admin kiểm tra role JWT, phân trang SELECT ID trước JOIN, transaction và
expectedUpdatedAt. Xem [báo cáo triển khai và review](../testing/ADMIN_LEARNING_REPORT.md).
Hai migration learning 20261214175736_absent_phil_sheldon và
20261214180602_tired_reptil mới được kiểm chứng trên PostgreSQL riêng, chưa áp
dụng database ứng dụng; cần migration và restart build mới trước khi sử dụng.

## Upload file sách — đã triển khai code 2026-12-15

Sản phẩm chọn URL hoặc file PDF/EPUB/ZIP tối đa 10 GiB. Multipart 32 MiB, 3 part
đồng thời, API xin lại URL part lỗi, pause/resume và chỉ gắn READY. Checkout giữ
snapshot file ID theo đơn. Tải sách bằng attachment stream 2 MiB/giây/request,
Range/206/416 và cookie HttpOnly sau xác minh JWT/PAID; không gom cả file vào RAM.
Xem [báo cáo và review](../testing/BOOK_MULTIPART_REPORT.md). Migration mới
20261215010355_spotty_the_hand chỉ kiểm chứng trên PostgreSQL riêng; chưa áp dụng
vào database ứng dụng hoặc restart server ứng dụng. Không thêm package.

## Đã kích hoạt local multipart — 2026-12-15

Theo yêu cầu người dùng, đã áp dụng riêng migration 20261215010355_spotty_the_hand
vào database local nihongo trong transaction + ledger, build và restart backend
cổng 3000. Hai migration learning đã có ledger đúng hash, không chạy lại. Sản phẩm,
đơn và dòng đơn giữ nguyên. Health/ready, API sản phẩm, học tập và purchases đều
200; route multipart/download đã nạp và kiểm đúng JWT admin. Không tạo upload thử
hoặc thay CORS bucket. Ghi nhận “chưa áp dụng migration multipart” trước đây đã
được thay thế. Báo cáo: [Book multipart](../testing/BOOK_MULTIPART_REPORT.md).

## Checkout sách 0đ — đã sửa và kích hoạt local 2026-12-15

Tổng đơn 0 được nhận miễn phí qua cùng conditional UPDATE ví như đơn có tiền:
`balance = balance - total WHERE balance >= total`; trừ 0 giữ nguyên số dư và làm
mới `updated_at`. Ledger chỉ ghi khoản dương. Đơn PAID, stock và snapshot vẫn atomic.
Frontend hiện Nhận miễn phí, chỉ link nạp ví khi thực sự thiếu tiền. Validator
response được tách trong feature market/schemas. Migration
20261215013528_tan_puppet_master đã áp dụng local; backend/frontend đã chạy lại.
Lần refactor luồng ví chưa chạy lại kiểm chứng tích hợp; xem [Free checkout report](../testing/FREE_CHECKOUT_REPORT.md).
