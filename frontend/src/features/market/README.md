# Chợ Nihongo

## Tủ sách người mua — đã triển khai

Admin nhập URL HTTPS sách trong form sản phẩm. API catalog không trả URL; backend
chụp URL vào dòng đơn khi mua. Màn hình thành công hiện **Xem sách** cho từng dòng
đơn có URL và nút **Tủ sách**. `/market/purchases` dùng hook riêng
`use-purchases.ts` để tải `GET /market/purchases` bằng protected API client, có
loading/error/retry/empty/list; backend trả tất cả sản phẩm thuộc đơn `PAID` của
JWT hiện tại, URL có thể null khi admin chưa cấu hình. Link mở tab mới với
`noopener noreferrer`. Không thêm component dùng
chung hoặc dependency.

Hook `use-purchases` không nhận tham số; trả `items`, `loading`, `error`, `reload`.
Effect tải dữ liệu sau khi mount, hủy request bằng AbortController khi unmount và
khi retry. Service `market-purchases.ts` kiểm tra shape response. `purchases.tsx`
hiển thị trạng thái và sách; `market-cart.tsx` hiển thị URL nhận trong snapshot
đơn vừa mua. Sách chưa có URL vẫn hiện tên và trạng thái thiếu đường dẫn.

## Tồn kho sản phẩm — đã triển khai

Catalog luôn trả `stockQuantity` là số nguyên hữu hạn không âm. `0` là hết hàng;
không dùng `null` để biểu thị không giới hạn. Nút mua bị khóa khi hết hàng; giỏ
không cho tăng quá tồn kho và backend xác nhận/trừ kho atomic khi checkout.
Migration chuyển các dòng demo cũ `NULL` thành 100. Seed gán 100 cho sản phẩm demo
mới, nhưng không reset kho của sản phẩm đã tồn tại khi chạy lại.

## Thiết kế đã được duyệt — 2026-12-14

Người dùng yêu cầu đưa bản thiết kế vào web: bỏ banner và bộ đếm danh mục,
thêm nút giỏ hàng, trang riêng mô tả sách. Cập nhật đã duyệt tiếp theo:
mỗi lần bấm Thêm giỏ hàng tăng số lượng một đơn vị và chuyển `/market/cart`.
Giỏ có nút −/+ (1–99), thành tiền từng dòng, badge và tạm tính theo tổng số lượng.
localStorage chỉ lưu `{ productId, quantity }[]`, không giá hoặc thông tin sản phẩm.
Dữ liệu `string[]` từ bản cũ được đọc thành số lượng 1, không mất sản phẩm.

### Task cập nhật số lượng và bố cục gọn — đã duyệt

Sửa services/market-cart.ts, hooks/use-market-cart.ts, components/add-to-cart-button.tsx,
components/market-shell.tsx, screens/market-cart.tsx, market.module.css, test/market-cart.test.mjs,
README này và frontend/README.md. Không thêm/xóa file hoặc dependency.
Tái sử dụng useMarketCart (trả items/hydrated/storageError, add/remove/setQuantity),
Button/LearningIcon/Link và useRouter có sẵn. Không thêm custom hook hoặc shared component.
Thu gọn header/khoảng cách, gộp tiêu đề giỏ và quay lại trên một hàng;
danh sách sản phẩm trong khung trắng, đơn giá và bộ đếm rõ, khung tạm tính ít chữ.
Mobile xếp dọc, giữ vùng bấm 44px và trạng thái giỏ rỗng/storage lỗi.
Check: typecheck/lint/test/build; browser thêm lặp, tự chuyển trang, −/+,
reload, giỏ cũ, giá hiện hành, desktop/mobile. Danh mục hiện được lấy qua API từ
PostgreSQL; giỏ vẫn chỉ lưu ID và số lượng ở trình duyệt.

Danh mục hiện lấy từ PostgreSQL; sản phẩm demo được seed và bìa đặt trên R2.
Checkout gửi product ID cùng quantity; backend tính giá hiện tại và trừ ví atomic.

### Ví, nạp tiền và checkout — đã duyệt

Giỏ tiếp tục gửi `{ items: [{ productId, quantity }] }`; backend lấy giá hiện tại,
tạo đơn `PAID`, ghi snapshot mặt hàng, trừ ví và thêm ledger trong cùng transaction.
Frontend xóa giỏ chỉ sau khi API trả thành công; số dư không đủ thì giữ giỏ và hiện
nút sang Ví. Không còn tạo QR hoặc đơn chờ riêng cho từng checkout.

Trang `/market/wallet` đọc số dư/lịch sử qua `GET /wallet`. Nạp tiền gọi
`POST /wallet/top-ups`, nhận payment code riêng và QR VietQR; frontend chỉ hiển thị
trạng thái do backend trả về và thăm dò `GET /wallet/top-ups/:id` cho đến xác nhận.
Form nhận bội số 1.000 VND (tối thiểu 1.000); số dư ví được hiển thị thành thẻ riêng
ở cạnh form và lịch sử giao dịch.
Chỉ webhook HMAC SePay hợp lệ mới ghi có. Chữ ký dùng timestamp và raw body; kiểm tra
account, chiều chuyển tiền, payment code, số tiền và unique provider event trong
transaction. Webhook lặp không cộng tiền lần hai. Sai số tiền cần đối soát, không tự
cộng thiếu/thừa. Không tin trạng thái hoặc số dư do frontend gửi.

Custom hook mới: không cần; màn hình ví quản lý state tải/nạp/poll trong scope route
và cleanup timer khi unmount. Không thêm component dùng chung hoặc dependency.

## Cấu trúc và trách nhiệm

- `src/app/market/layout.tsx`: DashboardGuard và LearningHeader dùng chung, shell Chợ.
- `src/app/market/page.tsx`, `[slug]/page.tsx`, `cart/page.tsx`,
  `wallet/page.tsx`, `purchases/page.tsx`:
  route mỏng; catalog và chi tiết đọc backend, slug không tồn tại trả notFound.
- `types/market.ts`, `data/products.ts`: kiểu sản phẩm từ API, nhãn category và format giá.
- `services/market-catalog.ts`: gọi GET public server-side, kiểm tra response shape,
  chuyển đường dẫn ảnh tương đối thành URL API đầy đủ; lỗi catalog hiển thị trạng thái retry.
- `services/market-orders.ts`: checkout bằng authenticated client, validate snapshot và số dư trả về.
- `services/wallet.ts`, `types/wallet.ts`: đọc ví, tạo/đọc top-up và validate contract.
- `services/market-cart.ts`: store thuần TypeScript, hydrate sau mount, chống trùng,
  validate dữ liệu lưu, giữ state bộ nhớ nếu storage lỗi và báo cho UI.
- `hooks/use-market-cart.ts`: không tham số; trả items,
  hydrated, storageError, add/remove/setQuantity. useSyncExternalStore subscribe và storage event
  để cập nhật cùng tab/khác tab; cleanup listener khi unmount. Không đọc storage lúc SSR.
- `components/market-shell.tsx`, `product-cover.tsx`, `add-to-cart-button.tsx`:
  component riêng feature, shell có toolbar giỏ/tủ sách và cảnh báo lưu giỏ.
- `screens/market.tsx`, `product-detail.tsx`, `market-cart.tsx`, `wallet.tsx`,
  `purchases.tsx`: danh mục, mô tả, giỏ checkout, nạp ví và tủ sách người mua.
- `market.module.css`: giao diện xanh hiện tại, bìa ảnh từ R2 qua backend, responsive,
  keyboard focus, trạng thái rỗng và reduced-motion.
- `test/market-cart.test.mjs`: persistence ID/số lượng không giá, restore/migrate, thêm lặp, dữ liệu hỏng,
  storage lỗi và thông báo thay đổi.

Sửa LearningHeader/LearningIcon thêm tab market và icon giỏ/sách.
Cập nhật navigation mobile trong learning-theme.css sang hàng cuộn ngang để bảy
tab không xuống dòng vượt header; cập nhật styles README.
Cập nhật frontend/components README. Không xóa file, đổi backend hoặc dependency.
Component chung tái sử dụng: LearningHeader(active="market", accountAction),
LearningIcon(name), Button(disabled/pending), LogoutButton; không thêm shared component.

## Contract và luồng

Key localStorage: `nihongo.market.cart`. Value ví dụ: `[{"productId":"vocabulary-n5","quantity":2}]`.
Cart lưu trên trình duyệt, dùng chung giữa các tài khoản trên trình duyệt đó,
không cấp quyền sở hữu. Giá/tên/bìa luôn được resolve từ danh mục đang tải.
ID không còn trong danh mục vẫn có thể xóa khỏi giỏ, không được tính vào tạm tính.
Backend luôn tự tính lại giá và yêu cầu JWT khi checkout.

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant UI as Giao diện Chợ
    participant C as Cart store
    participant L as localStorage
    participant API as Market API
    participant DB as PostgreSQL
    participant R2 as Cloudflare R2
    UI->>C: Subscribe sau mount
    C->>L: Đọc ID và số lượng, tương thích giỏ chỉ ID cũ
    alt Dữ liệu hợp lệ
        L-->>C: ID sản phẩm và số lượng hợp lệ, gộp dòng trùng
    else Hỏng hoặc không truy cập được
        C-->>UI: Giỏ rỗng hoặc giữ bộ nhớ, báo lỗi lưu nếu bị chặn
    end
    U->>UI: Thêm tài liệu vào giỏ
    UI->>C: Thêm sản phẩm hoặc tăng số lượng một đơn vị
    C->>L: Lưu ID và số lượng, không giá
    C-->>UI: Thông báo giỏ thay đổi
    UI->>UI: Chuyển đến trang giỏ hàng
    UI->>API: GET danh mục và chi tiết
    API->>DB: Đọc sản phẩm đã publish
    DB-->>API: Thông tin sản phẩm và object key bìa
    API-->>UI: Catalog và coverImagePath
    UI->>API: GET ảnh theo đường dẫn
    API->>DB: Lấy object key của ảnh đã publish
    API->>R2: Đọc ảnh bằng key
    R2-->>API: Stream ảnh
    API-->>UI: Trả ảnh bìa
    UI->>API: Tra thông tin và giá hiện hành bằng ID trong giỏ
    API-->>UI: Sản phẩm còn bán hoặc không còn trong danh mục
    UI-->>U: Bộ đếm −/+, thành tiền và tạm tính theo số lượng
    U->>UI: Chỉnh số lượng trong giỏ
    UI->>C: Cập nhật số lượng từ 1 đến 99
    C->>L: Lưu ID và số lượng mới
    C-->>UI: Cập nhật badge và tạm tính
```

## Kiểm chứng và tiêu chí hoàn thành

Tại frontend: `npm run typecheck`, `npm run lint`, `npm test`, `npm run build`.
Browser: danh mục/lọc/rỗng, chi tiết và quay lại, thêm lặp tăng số lượng, −/+, xóa,
refresh giữ giỏ, payload storage không giá, desktop/mobile không tràn ngang.
Không thêm package. Không kiểm chứng thanh toán thật vì chưa có backend tương ứng.
Trạng thái: đã triển khai theo yêu cầu trực tiếp.

## Kết quả kiểm chứng cập nhật số lượng — 2026-12-14

- Typecheck, lint và production build đạt.
- `npm test`: 48/48 đạt, gồm 7 test store giỏ: migrate giỏ chỉ ID, thêm lặp,
  sửa số lượng/giới hạn, loại giá/metadata khỏi storage, reload, subscribe và storage lỗi.
- Browser trên bản sao source với auth fixture: thêm lần đầu tự mở giỏ;
  quay về thêm lần hai được một dòng số lượng 2, thành tiền/tạm tính 98.000đ;
  nút + lên 3/tổng 147.000đ, nút − và reload giữ 2/tổng 98.000đ;
  nút − vô hiệu ở 1, xóa trả giỏ rỗng/badge 0.
- Đã xem bố cục mới trên desktop và mobile 390×844; mobile không tràn ngang.
- Không dùng tài khoản hoặc database thật; server QA/fixture đã dừng.
- Thanh toán/SePay vẫn chưa triển khai, không có giao dịch thật trong task.

## Kết quả kiểm chứng bản chỉ ID ban đầu — lịch sử 2026-12-14

- Typecheck, lint và production build đạt; build có đủ bốn route của Chợ.
- `npm test`: 46/46 đạt, gồm 5 test giỏ hàng mới.
- Browser kiểm tra bản sao source với API auth fixture riêng, không dùng tài khoản,
  email hoặc database thật: danh mục, lọc PDF, tìm kiếm rỗng/reset, thêm giỏ,
  trang mô tả, trạng thái đã trong giỏ, refresh khôi phục giỏ, xóa và giỏ rỗng đạt.
- Desktop và mobile 390px được xem trực tiếp; mobile danh mục/giỏ không tràn ngang,
  không có input số lượng. Payload lưu chỉ ID được kiểm tra bằng test store.
- `git diff --check` đạt cho các file tracked thay đổi trong task.
- Chưa kiểm chứng API cửa hàng, SePay, tạo đơn hoặc tải file; các phần này chưa triển khai.
- Server QA/fixture đã dừng; web hiện tại tiếp tục dùng cấu hình API của người dùng.

## Kết nối dữ liệu PostgreSQL và ảnh R2 — 2026-12-14

Danh mục tĩnh đã được thay bằng `GET /market/products` và `GET /market/products/:slug`.
Backend đọc sản phẩm publish từ PostgreSQL. Bìa hiển thị bằng `next/image` với
`unoptimized`, lấy qua API backend; bảng chỉ chứa object key R2. Route danh mục,
chi tiết và giỏ nạp danh mục server-side, không đưa sản phẩm mẫu hardcode vào client.
Khi API lỗi, trang danh mục hiển thị trạng thái lỗi thay vì giả dữ liệu. Không thêm
hook, shared component hoặc dependency; giỏ localStorage vẫn chỉ lưu ID/số lượng.

Seed demo: sáu sản phẩm cùng bìa SVG ở `market/demo-products/<slug>/cover.svg`.
`npm run db:seed:market-demo` chỉ cho phép database loopback `nihongo` và bucket
`nihongo`; chạy lặp sẽ upsert dữ liệu và ghi đè đúng các object demo. Ảnh minh họa
đang được lưu trong R2 và sản phẩm được publish để xem trên giao diện; thanh toán
và tải tài liệu vẫn chưa mở.

## Ví và checkout — triển khai hiện tại

Checkout gửi ID/số lượng; backend tính giá hiện hành rồi ghi đơn `PAID`, trừ ví và
ghi ledger trong transaction. Thành công thì frontend xóa giỏ vừa gửi và hiển thị
tổng tiền cùng số dư còn lại. Khi thiếu số dư/lỗi, giỏ được giữ và có đường dẫn sang ví.

Checkout gửi UUID `Idempotency-Key`. Service lưu key cùng fingerprint giỏ trong
localStorage: retry cùng giỏ dùng lại key, thay đổi sản phẩm/số lượng sinh key mới;
key được xóa sau khi server trả đơn thành công. Redis chặn cùng key trong 5 phút;
retry trong thời gian đó nhận lỗi trùng, không khôi phục đơn. Màn hình cũng chặn
double click trong cùng tab. PostgreSQL chỉ xử lý tiền, kho, đơn và ledger; không
lưu `Idempotency-Key`.

Nhóm hàm trong `services/market-orders.ts`: tính fingerprint và lấy key cho cùng
giỏ; xóa key sau phản hồi thành công; kiểm tra shape response; gửi request checkout.
Trong `screens/market-cart.tsx`, `checkout` điều phối pending, lỗi, gọi API và
chỉ xóa giỏ sau response thành công. Đây là chống gửi lặp 5 phút, không khôi phục đơn.

`/market/wallet` đọc số dư/lịch sử, tạo top-up, hiển thị QR VietQR/mã chuyển khoản,
rồi poll trạng thái mỗi 5 giây. Poll dừng khi thành công/đối soát hoặc unmount.
Không tạo custom hook hay shared component. QR chỉ xuất hiện cho top-up; route QR
thanh toán theo đơn đã được xóa. Webhook SePay cần secret và public HTTPS endpoint;
chưa xác minh giao dịch thật trong task này.

Kiểm chứng lần triển khai này: `npm run typecheck`, `npm run lint`, `npm run build`
đã chạy ở cả backend và frontend. `npm run format:check` backend báo 3 file schema
Grammar/Quiz ngoài phạm vi chưa format; các file ví/checkout mới đã format. Không
chạy test theo chỉ dẫn của phiên làm việc hiện tại.

## Upload sách multipart — thiết kế đã duyệt 2026-12-15

Triển khai upload/resume/retry part, nguồn URL hoặc file và download stream có giới hạn tốc độ; xem ../../../../backend/src/module/market/books/README.md trong module Market. Không thêm package. Migration chỉ sinh, chưa áp dụng application DB.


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
