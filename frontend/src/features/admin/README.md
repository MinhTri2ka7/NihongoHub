# Admin Chợ Nihongo

Form sản phẩm có `bookUrl` HTTPS nullable cho link nội dung sau mua. `use-product-editor`
giữ field cùng các giá trị form hiện có; Zod chuẩn hóa trống thành `null` và từ chối
URL không phải HTTPS. Admin API trả URL trong phạm vi bảo vệ admin; catalog public
không nhận field này. Backend snapshot URL vào đơn và trả riêng qua tủ sách JWT.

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

Route `/admin` và `/admin/{products,orders,wallet,audit}` dùng shell riêng, giữ
Nunito, màu xanh và mascot hiện có. Route mỏng gọi screens; dữ liệu từ API thật.
Guard UI dùng auth status và role profile; backend kiểm tra role JWT cho mọi API.
Shell có liên kết quay lại trang học, xem cửa hàng và đăng xuất.

Sản phẩm có bảng, filter/search/phân trang và drawer thêm/sửa, đủ slug, tên Nhật,
mục lục, tồn kho, giá và status. Đơn và ví chỉ đọc. Audit lưu thao tác sản phẩm.
Không hiện số giả. Có loading/error/empty/retry, focus, keyboard, responsive.

Hook `use-admin-list` nhận resource và query; trả data/loading/error/reload;
AbortController hủy request cũ. `use-cover-upload` giữ progress/preview/imageId,
xin URL → PUT bằng client không bearer → confirm READY, revoke object URL khi
unmount/thay ảnh, hủy request khi đóng. `use-product-editor` giữ form/save/error,
updatedAt chống ghi đè; cảnh báo khi đóng form chưa lưu. Không store persist mới.
Component riêng feature: shell, pagination, list state, drawer/form; dùng lại
Button, Brand, LearningIcon, auth hooks và protected Axios client.

API và luồng theo [backend admin README](../../../../backend/src/module/market/admin/README.md).
Ảnh PENDING được tạo trước presign. UI chỉ báo thành công khi confirm READY;
ảnh preview cần fetch có auth dưới dạng Blob, không nhét bearer vào URL.
Service kiểm tra response bằng Zod và giữ Axios error nguyên trạng.
Không thêm dependency frontend.

Kiểm chứng: npm run typecheck, npm test, npm run lint, npm run build; browser
desktop/mobile cho sản phẩm/upload, drawer focus, trạng thái lỗi và phân trang.

## Đã triển khai và kiểm chứng

52 frontend tests, typecheck/lint/build đạt; browser fixture 14 nhóm và kiểm tra
trực quan desktop/mobile đạt sau sửa width dialog. ProductStats đọc thống kê thật
và refresh sau lưu/ẩn; AdminProductCover fetch Blob có auth và revoke khi cleanup.
Báo cáo đầy đủ: [Admin Market report](../../../../docs/testing/ADMIN_MARKET_REPORT.md).
Cần migration backend và role tài khoản thật trước khi sử dụng với dữ liệu ứng dụng.

## Admin nội dung học tập — thiết kế được duyệt 2026-12-15

Triển khai một đợt Quiz + Từ vựng + Ngữ pháp. Thêm /admin/quizzes,
/admin/vocabulary, /admin/grammar; sidebar đổi nhãn thành Quản trị NihongoHub.
Screen master/detail có điều hướng cha-con, bảng phân trang và drawer/form riêng.
Quiz: form metadata và danh sách câu A–D hoặc picker từ; xem trước trước xuất bản.
Từ vựng: thư viện từ và CSV, chủ đề/chặng, chọn từ/sắp xếp. Ngữ pháp: curriculum,
block lý thuyết text/pattern/example và bốn renderer form câu hỏi theo typeKey.
Tái dùng useAdminList và Drawer/Pagination/ListState/StatusBadge, Button; thêm hook
useContentEditor(initial,path,onSaved) giữ form/dirty/pending/error, version và
AbortController; useContentDetail tải/hủy chi tiết. Thêm editor/component riêng
feature cho field, word picker, câu quiz/grammar và theory block. Không shared
component toàn ứng dụng mới, không dependency. Schema/service contract theo ba
README admin backend. Ghi rõ tác động chỉnh từ dùng chung. Giữ kho riêng người học.
Kiểm chứng typecheck/lint/tests/build, browser desktop/mobile, lỗi/version/retry,
preview và reader published; review cuối cả ba feature.

## Admin nội dung học tập — 2026-12-15

Đã triển khai Quiz + Từ vựng + Ngữ pháp trong một đợt: frontend form/xem trước,
API admin kiểm tra role JWT, phân trang SELECT ID trước JOIN, transaction và
expectedUpdatedAt. Xem [báo cáo triển khai và review](../../../../docs/testing/ADMIN_LEARNING_REPORT.md).
Hai migration learning 20261214175736_absent_phil_sheldon và
20261214180602_tired_reptil mới được kiểm chứng trên PostgreSQL riêng, chưa áp
dụng database ứng dụng; cần migration và restart build mới trước khi sử dụng.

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
