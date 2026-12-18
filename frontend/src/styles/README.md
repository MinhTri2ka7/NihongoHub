# src/styles

## Điều hướng Chợ Nihongo — 2026-12-14

Menu học thêm tab Chợ Nihongo. Ở viewport <=900px, hàng menu chuyển từ grid cố định
sang flex cuộn ngang để đủ bảy mục trong chiều cao header hiện tại, không tràn trang.
Tab vẫn focus được bằng bàn phím. CSS riêng danh mục/chi tiết/giỏ nằm trong
`features/market/market.module.css`; không đổi theme hoặc bố cục các màn học.

## Link Admin trên header — 2026-12-15

Nút đăng xuất nằm cạnh avatar. Avatar admin mở link Quản trị; popover mở lên ở
sidebar desktop và mở xuống ở header mobile để không vượt khỏi vùng nhìn.

## Thiết kế đã duyệt

Người dùng duyệt triển khai auth, gọi API trực tiếp và thiết kế giao diện ngày 2026-11-25. CSS toàn ứng dụng: web học tiếng Nhật hiện đại, trắng/than đậm và đỏ cam, chữ lớn, giảm mô tả, góc 3px; responsive và reduced-motion.

Trạng thái: đã triển khai; kết quả kiểm chứng tại Frontend README. Liên kết và nút không thêm gạch chân khi hover; rê chuột làm màu sẫm nhẹ, không dịch chuyển vị trí; loading dùng logo mờ nhấp nháy và nút tải lại trang. Đọc [Frontend README](../../README.md) và hướng dẫn gần nhất.

## Kiểm chứng

Thiết kế mới theo yêu cầu: trắng/than đậm, điểm nhấn đỏ cam; giảm caption, bỏ mô tả lặp, label/input/link 16px, tiêu đề form 36–40px; mobile ẩn panel trang trí để ưu tiên form. Góc bo 3px. Các trạng thái focus, lỗi và reduced-motion vẫn bắt buộc.

Theo yêu cầu mới, khung auth được thu nhẹ vào trong viewport (12px desktop, 8px mobile), giữ hai cột nhưng bo góc nhẹ. Form desktop rộng tối đa 520px, tiêu đề tối đa 48px, label/input 17px, input cao 64px và nút cao 62px. Mobile form tối đa 380px, input/nút cao 58px. Khoảng đệm và khoảng cách giảm vừa phải để form gọn hơn mà vẫn dễ đọc, dễ bấm; màn hình thấp tự giảm thêm khoảng đệm để hạn chế cuộn. Chỉ đổi CSS và tài liệu, không đổi luồng auth hoặc dependency.

Dashboard trang chủ dùng khung sáng bo góc vừa phải, nền than cho thẻ mục tiêu, cùng biến accent `--accent` cho toàn bộ nút. Font dùng hệ thống hiện có; nhãn tối thiểu 14px. Khi chưa có API tiến độ, dashboard hiển thị trạng thái rỗng thay cho dữ liệu giả. Menu điều hướng dùng 16px desktop và 15px mobile; tiêu đề trang từ vựng dùng 32px desktop và 27px mobile, mô tả 16px/14px. Cụm tổng quan rộng bằng phần nội dung và gọn theo chiều cao để phần bài học lên sớm hơn; bỏ biểu tượng lửa khỏi chuỗi ngày học.

Trang `/vocabulary` dùng khung và màu sắc cùng hệ thống dashboard nhưng là trang độc lập: tiêu đề trên trái, ô tìm kiếm, bộ lọc và danh sách chủ đề dạng hàng; responsive cho mobile. Dữ liệu tải từ API; loading dùng logo và nút tải lại, lỗi/thử lại, danh sách rỗng và kết quả tìm kiếm rỗng có trạng thái riêng.

Danh sách chủ đề và chặng tải cursor tối đa 20 mục mỗi request. Khi cuộn gần cuối hiện spinner gọn; lỗi tải trang kế giữ các mục trước và hiện nút thử lại. Footer tải thêm có nút dự phòng dễ focus và hỗ trợ trạng thái screen reader.

Trang chi tiết Vocabulary dùng hero nền than với level, ký tự đầu tên chủ đề và số từ đã thuộc; khung tiến độ trong hero rộng tối đa 240px desktop và 70% mobile, nội dung xếp dọc để vừa khung. Danh sách chặng lấy từ API, nhấn rõ chặng đang mở, làm mờ chặng khóa và hiển thị tiến độ theo số từ. Khi chưa có từ, không vẽ progress bar với mẫu số 0. Loading/error và stage rỗng có trạng thái riêng. Ở mobile, hero và timeline chuyển thành một cột, giữ vùng bấm/nhãn dễ đọc.

Menu học dùng chung `LearningHeader` giữa dashboard và trang từ vựng; tab active đổi theo route. Cả hai dùng cùng CSS `.dashboard-header` và `.dashboard-nav`.

Trang `/quiz` dùng cùng menu và khung Vocabulary, có danh sách thẻ hai cột desktop/một cột mobile, lọc và phân trang 5 mục lấy từ API. Quiz từ vựng trộn câu Trắc nghiệm/Tự luận trong cùng lượt, từng câu có nhãn dạng câu hỏi; quiz tự soạn có lựa chọn A–D. Màn làm bài dùng nền trắng, vùng câu hỏi sáng nhẹ, điểm nhấn đỏ cam; đáp án đúng/sai có màu riêng và kết quả có nút làm lại/về danh sách. Layout đáp ứng mobile với các đáp án xếp dọc.

Trạng thái hồ sơ chờ ở route `/` giữ loading trong 5 giây trước khi hiện nút khôi phục. Khung khôi phục dùng nền than đậm, chữ sáng và nút đỏ cam theo màu chủ đạo Vocabulary.

Tại frontend: npm run typecheck, npm run lint, npm test, npm run build. Kiểm tra form sai/đúng, loading, thông báo lỗi, OTP hết hạn/thiếu phiên, refresh đồng thời và logout. Backend auth hiện chưa có implementation; test dùng adapter giả, không chứng minh gửi email hoặc kết nối API thật.

Ngày 2026-12-07: theo yêu cầu người dùng, bỏ toàn bộ text-decoration underline khi hover trong globals.css (link, button, nút tải thêm và link quay lại Quiz). Chỉ sửa CSS và README này; không thêm hook, component hoặc dependency. Giữ nguyên outline focus-visible và dấu chỉ tab đang chọn. Kiểm chứng bằng tìm kiếm CSS và computed style khi hover trên browser.

Ngày 2026-12-07: thêm hover sẫm màu bằng brightness(.9), chuyển nhẹ 140ms cho link, nút, summary và nút chọn file. Chỉ áp dụng với thiết bị có chuột hover/pointer fine; loại trừ nút disabled và aria-disabled. Giữ outline focus-visible và quy tắc prefers-reduced-motion hiện có. Phạm vi chỉ globals.css/README; không thêm component, hook hoặc dependency.

## Tối giản nội dung UI — 2026-12-07

Đã duyệt chỉnh trực tiếp nội dung hiển thị theo yêu cầu người dùng. Phạm vi và sơ đồ tại [Frontend README](../../README.md): bỏ chữ trang trí/mô tả lặp, giữ dữ liệu thật, hướng dẫn cần thiết, trạng thái/lỗi và hành động; không đổi logic, API, DB, hook hoặc dependency. Kiểm chứng typecheck/lint/test/build và browser desktop/mobile trong cùng task.

## Redesign xanh biển sáng — 2026-12-07

Thiết kế được người dùng yêu cầu: sky-blue sáng, rounded/tactile controls, sidebar desktop và tab mobile; linh vật chó original trong public/images/mascot-dog.png. Auth có lại mô tả tự nhiên, các trang trong giữ ít chữ và đầy đủ dữ liệu/trạng thái. Phạm vi/sơ đồ/kiểm chứng ở mục Redesign của Frontend README. Thay quy ước trắng/than/đỏ cam cũ bằng styles/learning-theme.css và CSS module tương ứng; không đổi API, DB, scoring, request hoặc auth. Mascot (Next Image) và LearningIcon (SVG) là UI thuần qua props, không có hook/side effect mới.

## Nâng cấp chiều sâu giao diện — 2026-12-08

Tiếp tục yêu cầu trực tiếp của người dùng: thẻ chủ đề hai cột, màu phụ theo tile,
đường chặng uốn nhẹ (mobile thẳng), preview icon 5 trò, cảnh chó xanh/cloud/bệ
đảo bằng LearningScene dùng Mascot hiện có. Shared component chỉ nhận compact và
preload, aria-hidden, không hook/state/dependency hoặc API mới. Auth giữ copy tự
nhiên, navigation và màn chơi dùng cùng bề mặt/nút nổi. Trạng thái và dữ liệu
hiện có giữ nguyên; thiết kế và kiểm chứng ở Frontend README, mục Nâng cấp chiều sâu.

## Trau chuốt nút primary — 2026-12-08

Dùng action tokens riêng trong learning-theme.css: nền #087bc1, chữ trắng
(tương phản 4.55:1), hover #076cab, cạnh đáy #065c94 3px và highlight mảnh.
Đồng bộ nút chung, search, mở chặng và primary của Games; giữ secondary và trạng
thái disabled/pending/focus/reduced-motion. Không đổi component/handler/API.
Build đạt; 8 kiểm tra browser đạt: màu/viền, hover, active, focus bàn phím,
disabled, mobile/secondary và reduced-motion; không lỗi JavaScript.

## Căn đều thẻ chủ đề — 2026-12-08

Sửa riêng styles/learning-theme.css: list item và article chia sẻ ba hàng bằng
CSS subgrid (thông tin, tiến độ, hành động); icon/copy căn đầu, nút căn đầu hàng
hành động. Các thẻ cùng hàng có tiến độ/nút ngang nhau kể cả khác enrollment,
tên dài, thiếu từ hoặc xuất hiện lỗi đăng ký. Giữ đầy đủ nội dung, không cố định
chiều cao text hoặc cắt tên. Không đổi component/hook/API/dependency.
Browser đạt 4 viewport 1440/1024/768/390px, 18 so sánh cặp trước/sau lỗi inline,
không chồng chữ, tràn ngang hoặc lỗi JavaScript.

## Đăng xuất trên giao diện học — đã triển khai 2026-12-08

LearningHeader nhận accountAction qua props, không import feature. Các route
học và Dashboard truyền LogoutButton thuộc Auth. Nút ở cuối sidebar desktop,
cạnh tài khoản trên tablet và trên phải header mobile. LogoutButton dùng lại
useAuth/useAuthRequest; yêu cầu logout vẫn chạy sau khi guard unmount màn học.
Cờ logoutUnconfirmed trong store chỉ là trạng thái UI, không credential, không
persist; Login hiển thị LogoutFeedback/retry nếu server chưa xác nhận. Đăng nhập
thành công xóa cảnh báo. Không thêm dependency hoặc custom hook.
Kiểm chứng: typecheck/lint/build đạt, Node 39/40 (lỗi timeout register cũ);
browser mock kiểm tra 5 route ở desktop/mobile, lỗi/retry và token xóa đạt;
browser/API/DB thật xác nhận cookie xóa, access/refresh bị từ chối, reload vẫn
đăng xuất, phiên thiết bị khác giữ nguyên. Tài khoản kiểm thử tạm đã được xóa.
