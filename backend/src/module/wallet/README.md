# Wallet

## Admin tra cứu ví — đã triển khai code 2026-12-14

[admin/](admin/README.md) cung cấp /admin/wallet/wallets, transactions, top-ups và
overview; JWT role admin bắt buộc. Chỉ đọc số dư/ledger/trạng thái nạp; không thay
đổi số dư hoặc xác nhận nạp thủ công. Danh sách phân trang ID trước bằng subquery.

## Checkout ví — idempotency và conditional debit đã triển khai

Checkout đã được mô tả trong [Market README](../market/README.md). Wallet repository
thực hiện trừ ví trong transaction và lưu ledger DEBIT cùng đơn.

## Đề xuất riêng — adapter SePay

Tách giao thức nhà cung cấp khỏi nghiệp vụ ví. `infrastructure/payments/sepay/`
nhận raw body, xác thực HMAC/timestamp và chuẩn hóa payload; `module/wallet/` vẫn
sở hữu top-up, đối chiếu mã/số tiền và ghi có; `infrastructure/database/schema/`
sở hữu bảng và migration. Không chuyển nghiệp vụ số dư vào infrastructure.

Checkout dùng khóa Redis TTL 5 phút như mô tả ở [Market README](../market/README.md).
Không ghi key vào PostgreSQL, không khôi phục đơn khi retry; Redis không sẵn sàng thì
checkout fail closed. Trừ tiền bằng conditional `UPDATE ... WHERE balance >= amount`
trong transaction cùng tồn kho, đơn và ledger.

### Nhóm hàm

- `WalletController`: đọc ví, tạo/đọc yêu cầu nạp, nhận webhook SePay.
- `WalletService`: use case ví/top-up; xác minh và chuẩn hóa webhook; purchase
  cho Market; cuối file là kiểm tra chữ ký và tạo QR.
- `WalletRepository`: đọc ví/top-up; transaction mua hàng; transaction xử lý
  event SePay; helper khởi tạo ví ở cuối file.

Giữ transaction trong repository; service chỉ chuyển kết quả persistence thành
response hoặc exception nghiệp vụ. Không thêm lớp trung gian trong thay đổi này.

```mermaid
sequenceDiagram
    actor User as Người mua
    participant UI as Frontend Chợ
    participant API as Market API
    participant Redis as Redis
    participant DB as PostgreSQL
    User->>UI: Bấm thanh toán
    UI->>API: POST /market/orders + Idempotency-Key
    API->>Redis: SET NX PX khóa theo user/key
    alt Key đang tồn tại trong Redis
        Redis-->>API: Từ chối SET NX
        API-->>UI: 409, không khôi phục đơn
    else Nhận khóa mới
        API->>DB: Transaction trừ ví/kho và ghi đơn/ledger
        API->>DB: UPDATE balance = balance - total WHERE balance >= total RETURNING
        alt Giao dịch thành công
            DB-->>API: Commit đơn
            API-->>UI: Đơn thành công, giữ key 5 phút
        else Thất bại trước commit
            DB-->>API: Rollback
            API->>Redis: Xóa key theo token
            API-->>UI: Trả lỗi phù hợp
        end
    end
```

### Phạm vi đề xuất

- Market DTO nhận UUID `Idempotency-Key`; frontend giữ cùng key khi retry cùng
  ý định checkout và thay key khi giỏ thay đổi hoặc đơn thành công.
- Redis dùng namespace `market:checkout:lock:<userId>:<key>`, TTL 5 phút.
  Key được giữ sau thành công; lỗi trước transaction hoặc rollback đã xác định
  giải phóng theo token.
- PostgreSQL không lưu key; request trùng trong TTL nhận 409, không khôi phục đơn.
- Chuyển HMAC, timestamp, validation payload và mapping SePay sang adapter
  `infrastructure/payments/sepay`; Wallet controller/service chỉ điều phối use case.
- Ghi rõ hành vi Redis lỗi, retry cùng key, sai số dư, webhook trùng, payload lỗi
  và migration; không thêm dependency.

Các file dự kiến: Redis README/service; Wallet README/controller/service/module;
Market README/controller/service/repository/DTO; database schema/relations/migration;
config README/config/.env.example; frontend market README/cart/order service/types;
thêm README và adapter trong `src/infrastructure/payments/sepay/`.

Kiểm chứng dự kiến: typecheck, lint, format check, build; kiểm thử request lặp,
Redis cache miss/restart, hai checkout đồng thời vượt số dư, cùng key gửi đồng thời,
SePay HMAC sai/đúng, timestamp quá hạn, transaction ID lặp và rollback. Không gọi
SePay thật nếu chưa có public HTTPS endpoint/secret.

**Trạng thái: task checkout đã được duyệt; phần adapter SePay vẫn chờ task riêng.**

## Thiết kế được duyệt — số dư, nạp tiền và mua hàng bằng ví

Ví tách khỏi `users`: `user_wallets` giữ số dư hiện tại, `wallet_topups` giữ yêu
cầu nạp, `wallet_transactions` là sổ ghi có/ghi nợ bất biến, và
`wallet_payment_events` chống webhook lặp, lưu kết quả nhận giao dịch. Không cộng
tiền theo xác nhận từ frontend.

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant UI as Frontend Chợ
    participant Market as Market module
    participant API as Wallet API
    participant DB as PostgreSQL
    participant Sepay as SePay
    User->>UI: Nhập số tiền muốn nạp
    UI->>API: POST /wallet/top-ups
    API->>DB: Lưu top-up PENDING với mã duy nhất
    DB-->>API: Top-up đã tạo
    API-->>UI: Trả QR, số tiền và mã chuyển khoản
    Sepay->>API: Webhook HMAC giao dịch đến
    API->>API: Kiểm chữ ký, timestamp, tài khoản, chiều và mã
    API->>DB: Transaction dedupe, xác nhận top-up, cộng ví và ghi ledger
    DB-->>API: Commit một lần
    API-->>Sepay: HTTP 200 { success: true }
    UI->>API: GET /wallet/top-ups/:topupId
    API->>DB: Đọc trạng thái và số dư của chủ ví
    DB-->>API: PAID và số dư mới
    API-->>UI: Trả trạng thái xác nhận
    User->>UI: Mua sản phẩm
    UI->>Market: POST /market/orders với productId và quantity
    Market->>API: Yêu cầu purchase bằng ví
    API->>DB: Khóa ví, ghi đơn, trừ số dư và thêm DEBIT ledger
    DB-->>API: Commit nguyên tử hoặc rollback nếu thiếu tiền/giá đổi
    API-->>Market: Trạng thái đơn và số dư mới
    Market-->>UI: Trả snapshot đơn đã thanh toán
```

### API

| Method | Endpoint                   | Auth       | Trách nhiệm                                                  |
| ------ | -------------------------- | ---------- | ------------------------------------------------------------ |
| `GET`  | `/wallet`                  | JWT        | Tạo ví rỗng nếu chưa có; trả số dư và 20 giao dịch gần nhất  |
| `POST` | `/wallet/top-ups`          | JWT        | Nhận `amountVnd`; tạo yêu cầu nạp và VietQR, chưa tăng số dư |
| `GET`  | `/wallet/top-ups/:topupId` | JWT/chủ ví | Đọc trạng thái top-up và số dư                               |
| `POST` | `/wallet/webhooks/sepay`   | HMAC SePay | Xác minh, ghi event và cộng tiền idempotent                  |

Checkout từ `POST /market/orders` cũng gọi cùng `WalletService`; backend đọc giá
hiện hành, tạo snapshot, khóa số dư và ghi debit ledger atomic.

### Quy tắc bảo toàn tiền

- SePay HMAC-SHA256 ký `{timestamp}.{rawBody}`. Backend xác minh constant-time,
  giới hạn timestamp lệch 5 phút, và chỉ nhận tiền vào đúng tài khoản nhận.
- Mã top-up duy nhất và số tiền chuyển phải khớp chính xác. Giao dịch sai số tiền
  chuyển top-up sang `REVIEW_REQUIRED`, không tự cộng thiếu/thừa. Một giao dịch
  chính xác sau đó vẫn có thể hoàn tất top-up này.
- Event ID từ SePay có unique constraint. Event, trạng thái top-up, wallet balance
  và ledger cập nhật trong cùng transaction; retry/replay không cộng lần hai.
- Top-up không tự hết hạn; QR vẫn dùng được đến khi giao dịch khớp. Mã không khớp
  được lưu `UNMATCHED` và không tạo số dư.
- Webhook trả `{"success":true}` sau commit hoặc khi event đã được xử lý. Lỗi DB
  trả lỗi để SePay retry.
- `SEPAY_WEBHOOK_SECRET` có thể để trống khi local chưa nối SePay; khi thiếu secret
  webhook từ chối xử lý. Môi trường thật cần public HTTPS URL khai báo trong SePay.

### Cây module

```text
src/module/wallet/
├── README.md
├── wallet.module.ts
├── wallet.controller.ts
├── wallet.service.ts
├── wallet.repository.ts
└── dto/
    ├── create-wallet-topup.dto.ts
    └── wallet.dto.ts
```

Không thêm dependency, cron, rút tiền, hoàn tiền, giao diện admin đối soát hoặc
hóa đơn thuế trong task này.

## Snapshot file sách

Checkout được duyệt thêm bookFileId nullable theo sản phẩm đã khóa và snapshot vào dòng đơn, giữ file của đơn cũ. Thiết kế: ../market/books/README.md. Không đổi nghiệp vụ số dư.


## Upload file sách — đã triển khai code 2026-12-15

Sản phẩm chọn URL hoặc file PDF/EPUB/ZIP tối đa 10 GiB. Multipart 32 MiB, 3 part
đồng thời, API xin lại URL part lỗi, pause/resume và chỉ gắn READY. Checkout giữ
snapshot file ID theo đơn. Tải sách bằng attachment stream 2 MiB/giây/request,
Range/206/416 và cookie HttpOnly sau xác minh JWT/PAID; không gom cả file vào RAM.
Xem [báo cáo và review](../../../../docs/testing/BOOK_MULTIPART_REPORT.md). Migration mới
20261215010355_spotty_the_hand chỉ kiểm chứng trên PostgreSQL riêng; chưa áp dụng
vào database ứng dụng hoặc restart server ứng dụng. Không thêm package.

## Sửa checkout sách miễn phí — yêu cầu xử lý lỗi 2026-12-15

Hiện admin chấp nhận 0đ nhưng checkout service/client và constraint order >0.
Sửa trong phạm vi Market/Wallet: cho tổng >=0, tạo PAID 0đ cùng snapshot sách và
trừ tồn kho atomic; không trừ ví/cập nhật số dư hoặc tạo ledger 0đ. Ví vẫn được
khởi tạo/đọc số dư để giữ response tương thích. Đơn có tiền giữ conditional debit
và ledger >0; tổng luôn do backend tính từ giá DB. Migration chỉ đổi constraint
market_orders_total_amount_check sang >=0; áp dụng local và restart theo yêu cầu
kích hoạt/test đang có. Không đổi giá/dữ liệu sản phẩm người dùng, không package.
Frontend chấp nhận total 0, ghi Nhận miễn phí, thông báo đúng lỗi và chỉ link nạp
khi WALLET_INSUFFICIENT_BALANCE. Thêm helper thuần checkout-error và test. Giữ hook
useMarketCart, Button/Link hiện có; không thêm hook/component dùng chung.
File sửa: MarketService, WalletRepository, order schema/DTO; market-orders service,
market-cart screen; thêm helper/test/migration và cập nhật README. Kiểm chứng
service/HTTP, PG riêng free/paid/mixed/stock/rollback, lỗi UI, typecheck/lint/test/
build hai app, kích hoạt local và xác nhận trang không lỗi chunk sau restart.

```mermaid
sequenceDiagram
    actor U as Người mua
    participant UI as Giỏ hàng
    participant API as Market Service
    participant W as Wallet Repository
    participant DB as PostgreSQL
    U->>UI: Nhận sách miễn phí hoặc thanh toán
    UI->>API: JWT, ID/số lượng và khóa chống gửi trùng
    API->>DB: Lấy giá thật và tính tổng không âm
    API->>W: Ghi nhận đơn
    W->>DB: Khóa sản phẩm, kiểm tồn kho và snapshot
    alt Tổng bằng 0
        W->>DB: Đọc số dư, giữ nguyên ví và không ghi ledger
    else Tổng lớn hơn 0
        W->>DB: Conditional debit và ghi ledger DEBIT
    end
    W->>DB: Trừ tồn kho, ghi đơn PAID và dòng hàng, commit atomic
    W-->>UI: Đơn đã nhận hoặc lỗi phù hợp
    UI-->>U: Hiển thị sách đã nhận, URL hoặc nút tải
```

## Checkout sách 0đ — đã sửa và kích hoạt local 2026-12-15

Tổng đơn 0 được nhận miễn phí, không trừ/cập nhật số dư ví hoặc tạo ledger 0đ;
đơn PAID, stock và snapshot sách vẫn atomic. Có tiền giữ debit và ledger >0.
Frontend hiện Nhận miễn phí, chỉ link nạp ví khi thực sự thiếu tiền. Validator
response được tách trong feature market/schemas. Migration
20261215013528_tan_puppet_master đã áp dụng local; backend/frontend đã chạy lại.
Kiểm chứng và review: [Free checkout report](../../../../docs/testing/FREE_CHECKOUT_REPORT.md).
