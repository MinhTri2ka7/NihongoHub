# Chợ Nihongo

## Kích hoạt local — 2026-12-15

Đã áp dụng riêng hai migration admin 20261214163541_handy_venus và
20261214164736_colorful_typhoid_mary trên database ứng dụng theo yêu cầu tạo tài
khoản admin thử nghiệm. Đã cấp role cho đúng tài khoản người dùng chỉ định và
khởi động lại backend. Login/profile và tám API admin đọc dữ liệu trả 200;
JWT thiếu/sai trả 401, JWT role user trả 403. Phiên đăng nhập kiểm thử đã logout.
Tài khoản mới đặt mật khẩu riêng qua Quên mật khẩu. Không lưu mật khẩu/token
kiểm thử trong tài liệu. Trạng thái này thay phần “chưa áp dụng migration admin”
trong các ghi nhận kiểm chứng trước đó; R2/CORS thật vẫn chưa được kiểm chứng.

## Admin Chợ Nihongo — đã triển khai code 2026-12-14

API quản trị sản phẩm, ảnh PENDING/READY, overview, đơn và nhật ký thuộc
[admin/](admin/README.md). Mọi route /admin/market yêu cầu JWT role admin. Catalog
public và checkout giữ contract hiện có. Thiết kế admin mới thay giới hạn cũ
“không tạo API quản trị” trong phần mô tả task catalog lịch sử bên dưới.
Migration admin chỉ được sinh; chưa áp dụng trên database ứng dụng.

## Tủ sách và URL tài liệu — đã triển khai

Quản trị viên có thể gắn URL HTTPS cho sản phẩm trong form admin. Backend lưu URL
trên `market_products.book_url`, không trả trường này trong catalog public. Khi
checkout, URL được snapshot vào `market_order_items.book_url` cùng tên/giá. Tủ sách
chỉ trả URL từ dòng hàng thuộc đơn `PAID` của user lấy từ JWT; không nhận user ID từ
client. Với dòng hàng cũ chưa có snapshot, API dùng URL hiện tại của sản phẩm nếu
đã được quản trị viên bổ sung. Mọi sản phẩm trong đơn `PAID` vẫn hiện trong tủ sách
kể cả khi chưa có URL; khi đó giao diện báo chưa có đường dẫn. Không tự động mở liên kết sau thanh toán: giao diện
hiện nút **Xem sách** để người mua chủ động mở URL.

```mermaid
sequenceDiagram
    actor Admin as Quản trị viên
    participant AdminUI as Frontend admin
    participant AdminAPI as Admin Market API
    participant Buyer as Người mua
    participant UI as Frontend Chợ
    participant API as Market API
    participant DB as PostgreSQL
    Admin->>AdminUI: Nhập URL HTTPS sách
    AdminUI->>AdminAPI: Lưu sản phẩm kèm bookUrl
    AdminAPI->>DB: Validate và lưu market_products.book_url
    DB-->>AdminAPI: Sản phẩm đã lưu
    Buyer->>UI: Thanh toán sản phẩm
    UI->>API: POST /market/orders
    API->>DB: Transaction ví/kho và snapshot book_url vào dòng đơn
    DB-->>API: Đơn PAID
    API-->>UI: Trả đơn cùng URL sách đã mua
    UI-->>Buyer: Hiện nút Xem sách
    Buyer->>UI: Mở Tủ sách
    UI->>API: GET /market/purchases kèm JWT
    API->>DB: Lọc đơn PAID theo user JWT, lấy URL snapshot
    DB-->>API: Danh sách sách đã mua
    API-->>UI: Trả danh sách riêng tư, Cache-Control no-store
    UI-->>Buyer: Hiện nút mở URL sách
```

API `GET /market/purchases` yêu cầu JWT, trả mọi sản phẩm khác nhau từ đơn `PAID`;
`bookUrl` là HTTPS hoặc `null` nếu quản trị viên chưa gắn link. URL không xuất hiện
trong API catalog public. Schema thêm hai cột nullable để giữ tương thích với sản
phẩm/dòng đơn cũ. Migration `drizzle/20261215003426_premium_lily_hollister/` đã
được áp dụng trên database local ngày 2026-12-15.

| Method | Endpoint | Quyền | Kết quả |
| --- | --- | --- | --- |
| `GET` | `/market/purchases` | JWT, theo user trong JWT | Sách khác nhau từ đơn `PAID`, URL HTTPS hoặc `null` |

`POST /market/orders` cũng trả `bookUrl` nullable theo từng item để hiện nút mở
ngay sau checkout thành công. Không có URL thì UI báo quản trị viên chưa gắn link.

## Tồn kho hữu hạn — code đã cập nhật, migration chưa áp dụng

`market_products.stock_quantity` là integer `NOT NULL`, mặc định `0`; không dùng
`NULL` để biểu thị hàng không giới hạn. `0` là hết hàng, số dương là lượng hữu hạn.
Migration đổi sáu sản phẩm demo cũ đang `NULL` thành `100`, các dòng khác thành `0`,
và giữ nguyên mọi số tồn kho đã có. Seed chỉ ghi `100` khi insert sản phẩm demo mới
và không đặt lại kho khi upsert.

Migration `20261214153335_tired_hydra` đã sinh sau migration thêm cột tồn kho;
chưa chạy trên database. Cần áp dụng migrations đúng thứ tự trước khi triển khai
API/frontend mới vì contract không còn nhận `stockQuantity: null`.

API danh mục/chi tiết luôn trả số tồn kho dạng number. Frontend luôn hiển thị số
lượng còn và khóa mua khi hết hàng/vượt số trong giỏ. Backend kiểm tra và trừ kho
có điều kiện trong cùng transaction với trừ ví, tạo đơn, snapshot và ledger.
Nếu không đủ kho hoặc số dư, toàn bộ transaction rollback.

```mermaid
sequenceDiagram
    actor User as Người mua
    participant UI as Frontend Chợ
    participant API as Market API
    participant DB as PostgreSQL
    User->>UI: Mở catalog hoặc bấm thanh toán
    UI->>API: GET catalog hoặc POST đơn với productId và quantity
    API->>DB: Đọc stock_quantity hữu hạn
    DB-->>API: Số tồn kho hiện tại
    alt Đọc catalog
        API-->>UI: Trả stockQuantity dạng number
        UI-->>User: Hiển thị số lượng còn
    else Thanh toán
        API->>DB: Khóa và xác nhận tồn kho
        alt Còn đủ hàng
            API->>DB: Trừ kho có điều kiện, trừ ví, tạo đơn và ledger
            DB-->>API: Commit trong cùng transaction
            API-->>UI: Trả đơn PAID
        else Hết hàng hoặc không đủ
            API->>DB: Rollback transaction
            API-->>UI: 409 MARKET_OUT_OF_STOCK
        end
    end
```

```mermaid
sequenceDiagram
    actor User as Người mua
    participant UI as Frontend Chợ
    participant API as Market API
    participant DB as PostgreSQL
    User->>UI: Thanh toán số lượng sản phẩm trong giỏ
    UI->>API: POST /market/orders kèm UUID Idempotency-Key
    API->>DB: Transaction, khóa sản phẩm theo ID tăng dần
    DB-->>API: Giá, trạng thái và tồn kho hiện tại
    alt Không đủ tồn kho
        API->>DB: Rollback transaction
        API-->>UI: 409 OUT_OF_STOCK
        UI-->>User: Báo cập nhật số lượng giỏ
    else Đủ tồn kho
        API->>DB: Trừ ví có điều kiện và trừ kho có điều kiện
        API->>DB: Ghi đơn, mặt hàng snapshot và ledger
        DB-->>API: Commit đồng thời
        API-->>UI: Đơn PAID và tồn kho mới nhất
        UI-->>User: Hiển thị xác nhận mua
    end
```

## Khóa checkout bằng Redis 5 phút — đã triển khai

`Idempotency-Key` chỉ dùng để chặn gửi checkout lặp, không dùng để khôi phục đơn.
Backend dùng Redis key theo user + UUID, `SET NX PX 300000`. Nếu key đang tồn tại,
API trả 409. Sau khi đơn thành công, key được giữ đến hết 5 phút; lỗi trước khi
vào transaction hoặc lỗi được xác định đã rollback sẽ giải phóng khóa. Nếu kết quả
ghi tiền chưa rõ, key được giữ đến hết TTL. Khi Redis
không sẵn sàng, checkout trả 503 để không bỏ qua lớp chống lặp. PostgreSQL không
lưu `idempotency_key`; migration bỏ cột và unique index đã tạo trước đó.

Frontend giữ UUID cho cùng giỏ khi retry; sau khi server xác nhận thành công thì
xóa key. Retry trong thời hạn khóa chỉ nhận 409, không đọc lại hay trả đơn cũ.

### Nhóm hàm trong code

- `MarketController`: route catalog public, checkout có JWT, rồi tra đơn có JWT.
- `MarketService`: đọc catalog/ảnh; `createOrder` điều phối checkout qua các
  hàm `claimCheckoutKey`, `preparePurchase`, `extendCheckoutKey` và
  `releaseCheckoutKey`; tiếp theo là tra đơn và nhóm map response DTO.
  Khóa được giữ khi kết quả ghi tiền chưa rõ; lỗi kiểm tra trước transaction hoặc
  lỗi đã biết đã rollback sẽ giải phóng khóa.
- `MarketRepository`: truy vấn catalog/ảnh, sản phẩm đủ điều kiện mua và đơn
  theo chủ sở hữu. Transaction tiền/kho/đơn/ledger thuộc `WalletRepository`.
- Frontend `market-orders.ts`: tạo hoặc dùng lại key theo giỏ, validate response,
  gọi API. `market-cart.tsx` điều phối trạng thái loading/lỗi/thành công của checkout.

Các tiêu đề nhóm chỉ giải thích trách nhiệm; tên method vẫn theo use case/API.
Không thêm lớp helper hoặc đổi contract.

```mermaid
sequenceDiagram
    actor User as Người mua
    participant UI as Frontend Chợ
    participant API as Market API
    participant Redis as Redis
    participant DB as PostgreSQL
    User->>UI: Bấm thanh toán
    UI->>API: POST /market/orders + Idempotency-Key
    API->>Redis: SET NX PX 300000
    alt Khóa đã có
        Redis-->>API: Từ chối khóa trùng
        API-->>UI: 409, không gửi checkout lần nữa
    else Nhận khóa
        API->>DB: Transaction trừ ví, kho, tạo đơn và ledger
        alt Transaction thành công
            DB-->>API: Commit đơn
            API-->>UI: Trả đơn thành công, giữ Redis key 5 phút
        else Transaction thất bại
            DB-->>API: Rollback
            API->>Redis: Xóa khóa theo token
            API-->>UI: Trả lỗi phù hợp
        end
    end
```

## Checkout idempotency và bảo toàn số dư — đã triển khai

Yêu cầu trước đây lưu key vào PostgreSQL đã được thay theo yêu cầu mới; phần mô tả
đang áp dụng nằm ở mục “Khóa checkout bằng Redis 5 phút”.

Trong transaction, số dư ví và tồn kho đều được kiểm tra/trừ bằng update có điều
kiện. Thiếu một trong hai thì rollback đơn, snapshot mặt hàng, debit và stock update.
Không còn dùng unique key database làm lớp dự phòng; Redis bắt buộc phải sẵn sàng.

`POST /market/orders` yêu cầu UUID `Idempotency-Key`. Frontend lưu key và fingerprint
giỏ hiện tại trong localStorage; retry cùng giỏ gửi lại key đó, thay đổi giỏ tạo key
mới. Checkout thành công xóa key phía frontend. Redis `SET NX PX` giữ khóa tối đa
5 phút; cùng key gửi lại trong thời hạn này nhận 409, không khôi phục đơn.

Trong transaction, ví bị trừ bằng conditional update
`UPDATE user_wallets SET balance_vnd = balance_vnd - $amount WHERE user_id = $user
AND balance_vnd >= $amount RETURNING balance_vnd`; đơn, snapshot mặt hàng và ledger
DEBIT cùng phần giảm tồn kho hữu hạn commit cùng nhau. Thiếu tiền hoặc kho làm
rollback và trả 409. Migration `20261214153335_tired_hydra` backfill các dòng
`stock_quantity IS NULL` của sáu sản phẩm demo thành 100, các dòng khác thành 0,
đặt mặc định 0 cho sản phẩm mới và bật `NOT NULL`.
Migration này cùng các migration trước đang chờ được áp dụng theo thứ tự.
Migration kho `20261214101739_spooky_professor_monster` và migration bỏ cột
idempotency đã được tạo, chưa áp dụng database.

## Mục tiêu và phạm vi

Danh mục Chợ được đọc từ PostgreSQL và ảnh bìa được đọc từ Cloudflare R2. Database
chỉ lưu object key của từng ảnh; không lưu URL R2 hoặc presigned URL. Danh mục và
ảnh chỉ đọc, không chứa dữ liệu riêng theo người dùng nên API catalog là public.

Task hiện tại tạo catalog `market_products` và `market_product_images`, nạp sáu
sản phẩm demo có sẵn trong giao diện và ảnh bìa SVG lên R2. API catalog/ảnh là
public, chỉ đọc; API đơn yêu cầu JWT. Không tạo API quản trị, giỏ lưu database
hoặc quyền tải sản phẩm.

## Tạo đơn QR trực tiếp — đã thay bằng ví

Luồng cũ tạo đơn `PENDING_PAYMENT` và QR thanh toán trực tiếp đã được thay theo
yêu cầu 2026-12-14. Checkout mới dùng số dư Wallet. Giữ các bảng đơn và dữ liệu cũ
để bảo toàn lịch sử; không tạo đơn QR mới. Không xóa dữ liệu cũ.

```mermaid
sequenceDiagram
    actor User as Người mua
    participant UI as Frontend Chợ
    participant API as Market API
    participant DB as PostgreSQL
    participant Wallet as Wallet module
    User->>UI: Bấm Thanh toán
    UI->>API: POST /market/orders với productId và quantity
    API->>API: Xác thực JWT và validate các dòng hàng
    API->>DB: Đọc giá sản phẩm published
    DB-->>API: Giá và tên hiện hành
    Wallet->>DB: Khóa ví và kiểm tra số dư
    alt Số dư đủ và sản phẩm chưa đổi giá
        Wallet->>DB: Tạo đơn, ghi ledger và trừ ví trong cùng transaction
        DB-->>API: Commit purchase order
        API-->>UI: Trả đơn và số dư còn lại
        UI-->>User: Báo mua hàng thành công
    else Số dư thiếu hoặc sản phẩm đổi giá
        DB-->>Wallet: Không ghi thay đổi
        Wallet-->>API: Rollback transaction
        API-->>UI: Trả lỗi an toàn
        UI-->>User: Hiện số dư thiếu hoặc yêu cầu tải lại giỏ
    end
```

API được thêm:

| Method | Endpoint                  | Quyền                     | Mục đích                                                     |
| ------ | ------------------------- | ------------------------- | ------------------------------------------------------------ |
| `POST` | `/market/orders`          | JWT bắt buộc              | Tạo purchase order bằng ví; server tính giá và trừ ví atomic |
| `GET`  | `/market/orders/:orderId` | JWT bắt buộc, chỉ chủ đơn | Xem snapshot purchase order                                  |

Database dùng `market_orders` và `market_order_items` để giữ snapshot purchase
order. Wallet module quản lý ghi nợ; không sinh QR cho từng đơn mua.

`market_orders` lưu chủ đơn, tổng, trạng thái, phương thức thanh toán và thời điểm
đã trả; `market_order_items` giữ tên, số lượng, đơn giá và thành tiền snapshot.
Top-up QR nhận cấu hình tài khoản từ backend; không nhận tài khoản từ frontend.
Đơn mua mới ghi trạng thái đã thanh toán trong transaction cùng với ledger; thiếu
số dư hoặc giá sản phẩm đổi sẽ rollback cả đơn lẫn ghi nợ.

## Luồng đọc danh mục và ảnh

```mermaid
sequenceDiagram
    actor User as Người xem Chợ
    participant UI as Frontend Chợ
    participant API as Market API
    participant DB as PostgreSQL
    participant R2 as Cloudflare R2
    User->>UI: Mở danh mục hoặc chi tiết
    UI->>API: GET danh sách hoặc sản phẩm theo slug
    API->>DB: Đọc sản phẩm đã publish và object key ảnh bìa
    DB-->>API: Trả thông tin sản phẩm và key
    API-->>UI: Trả dữ liệu cùng đường dẫn ảnh qua API
    UI->>API: GET đường dẫn ảnh
    API->>DB: Xác nhận ảnh thuộc sản phẩm đã publish
    DB-->>API: Trả object key
    API->>R2: GetObject bằng key từ database
    alt Ảnh tồn tại
        R2-->>API: Stream ảnh và Content-Type
        API-->>UI: Trả ảnh với cache header
        UI-->>User: Hiển thị bìa sản phẩm
    else Ảnh hoặc sản phẩm không tồn tại
        API-->>UI: Trả 404 an toàn
    end
```

## Cấu trúc và trách nhiệm

- `src/infrastructure/database/schema/market-products.schema.ts` định nghĩa sản phẩm.
- `src/infrastructure/database/schema/market-product-images.schema.ts` lưu R2 object key.
- `src/infrastructure/database/schema/market-orders.schema.ts` và
  `market-order-items.schema.ts` lưu đơn và snapshot dòng hàng.
- `src/module/market/market.controller.ts` khai báo ba API GET và response HTTP.
- `src/module/market/market.service.ts` điều phối catalog và đọc ảnh từ storage.
- `src/module/market/market.repository.ts` truy vấn sản phẩm đã publish và ảnh bìa.
- `src/module/market/dto/market-product.dto.ts` định nghĩa response công khai.
- `scripts/seed-market-demo.mjs` upsert dữ liệu demo và ảnh bìa R2 theo key cố định.
- `test/src/module/market/` kiểm tra service và API catalog.

## API

| Method | Endpoint                                 | Kết quả                                                |
| ------ | ---------------------------------------- | ------------------------------------------------------ |
| `GET`  | `/market/products`                       | Danh sách sản phẩm `published`, sắp theo tiêu đề và ID |
| `GET`  | `/market/products/:slug`                 | Chi tiết sản phẩm đã publish                           |
| `GET`  | `/market/products/:slug/images/:imageId` | Stream ảnh từ R2; object key không trả về client       |
| `POST` | `/market/orders`                         | JWT; tạo đơn từ `{ items: [{ productId, quantity }] }` |
| `GET`  | `/market/orders/:orderId`                | JWT/owner-only; lấy snapshot đơn hàng                  |

Danh sách và chi tiết trả ID, slug, tiêu đề, category, JLPT level, số trang, giá,
mô tả, mục lục và `coverImagePath`. Đường dẫn ảnh trỏ về API backend; controller lấy
key từ database, không nhận raw key từ client.

## Bảng và ràng buộc

- `market_products`: ID ổn định để giỏ localStorage hiện có tiếp tục dùng được;
  slug unique; category `ebook`/`document`/`exam`; level N1–N5; giá không âm;
  `contents` là JSONB string array; status `draft`/`published`/`archived`.
- `market_product_images`: product ID, `object_key`, alt text, thứ tự và cờ cover;
  mỗi product/order duy nhất và tối đa một cover. Không lưu bucket URL, host,
  signed URL hoặc binary trong PostgreSQL.
- Sản phẩm archive được giữ lại; task này không xóa R2 object và không tạo chức năng
  cleanup object.

## Seed dữ liệu demo

`npm run db:seed:market-demo` tải lại sáu SVG cover vào các key
`market/demo-products/<slug>/cover.svg`, sau đó upsert sản phẩm và image key vào
PostgreSQL local. Script có thể chạy lặp lại, không xóa dữ liệu khác. R2 và PostgreSQL
không có transaction chung; lỗi DB sau khi upload có thể để lại object demo, chạy lại
script sẽ ghi đè đúng các key đó.

## Kiểm chứng

Backend: `npm run typecheck`, `npm test`, `npm run lint`, `npm run format:check`,
`npm run build`. Kiểm tra migration chỉ chứa hai bảng Chợ; seed lặp lại không sinh
trùng; GET list/detail trả dữ liệu DB; ảnh trả đúng Content-Type; key thiếu hoặc
object không tồn tại trả lỗi an toàn. Frontend: typecheck/lint/test/build, kiểm tra
danh mục, tìm kiếm/lọc, chi tiết, giỏ, tải ảnh từ backend ở desktop/mobile.

## Trạng thái triển khai local — 2026-12-14

Đã áp dụng migration `20261212042158_great_echo` (migration local đang chờ trước đó)
và `20261214034220_demonic_eternals` theo thứ tự, mỗi migration trong transaction.
Đã seed 6 sản phẩm `published` cùng 6 ảnh SVG vào bucket `nihongo`; chạy seed lần
hai vẫn giữ đúng 6 sản phẩm/ảnh. Xác nhận API list/detail trả HTTP 200, không lộ
object key; endpoint ảnh trả HTTP 200 và `image/svg+xml`. Frontend `/market` trả 200,
hiển thị sản phẩm DB và URL ảnh backend.

Backend typecheck, lint, build và 496 test đạt; 4 test HTTP Market đạt. Frontend
typecheck, lint, build và 48 test đạt. API server và frontend dev server đang chạy
ở `http://localhost:3000` và `http://localhost:3001`.

## Upload sách multipart — thiết kế đã duyệt 2026-12-15

Triển khai upload/resume/retry part, nguồn URL hoặc file và download stream có giới hạn tốc độ; xem books/README.md trong module Market. Không thêm package. Migration chỉ sinh, chưa áp dụng application DB.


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
