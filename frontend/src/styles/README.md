# src/styles

## Thiết kế đã duyệt

Người dùng duyệt triển khai auth, gọi API trực tiếp và thiết kế giao diện ngày 2026-11-25. CSS toàn ứng dụng: web học tiếng Nhật hiện đại, trắng/than đậm và đỏ cam, chữ lớn, giảm mô tả, góc 3px; responsive và reduced-motion.

Trạng thái: đã triển khai; kết quả kiểm chứng tại Frontend README. Liên kết chữ hover gạch chân, các nút không đổi màu/chuyển động khi hover; loading dùng logo mờ nhấp nháy và nút tải lại trang. Đọc [Frontend README](../../README.md) và hướng dẫn gần nhất.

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
