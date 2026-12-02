# NihongoHub Frontend

## Hiện trạng

Ngày 2026-11-27: triển khai Next.js App Router, trang chủ và auth tiếng Việt. Zustand global chỉ giữ User/trạng thái; access JWT lưu trong localStorage phía browser, refresh token dùng cookie HttpOnly. Đọc [AGENTS.md](AGENTS.md) trước khi làm việc.

Backend hiện có register, verify, login, refresh và `GET /users/me`; logout và reset password vẫn chưa triển khai. Frontend chạy cổng 3001 và gọi backend API cổng 3000. Đối chiếu trạng thái và contract tại [README auth](src/features/auth/README.md).

## Cấu trúc và route

- `/`: dashboard có trạng thái rỗng cho mục tiêu, tiến độ, bài học và quiz; không còn nội dung demo tĩnh. Route client chỉ hiển thị dashboard khi auth store ở trạng thái `authenticated`; nếu không có phiên hợp lệ thì chuyển `/login` sau khi khôi phục phiên xong.
- `/vocabulary`: tìm kiếm/lọc chủ đề qua `GET /vocabulary/topics`; nút đăng ký gọi `POST /vocabulary/topics/:slug/enrollment` rồi chuyển đến `/vocabulary/[topicId]` với chặng đầu tiên đang mở. Cả hai route yêu cầu đăng nhập và dùng protected Axios client. Nội dung từ vựng cụ thể trong từng chặng chưa có màn/API.
- `/quiz`: chỉ liệt kê quiz vocabulary và custom đã publish từ API, có tìm kiếm/lọc và phân trang 5 mục. Quiz vocabulary lấy từ; quiz custom lấy cả bộ câu và đáp án đúng. Cả hai dùng mastery, hàng ôn và chặng tạm trên frontend; tải lại/rời quiz sẽ mất. Chi tiết xem [README Quiz](src/features/quiz/README.md).
- `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`: form với lỗi/loading/thành công, thiếu/hết flow OTP.
- `src/app`: routing/layout và guard mỏng; `features/auth`, `features/dashboard`, `features/vocabulary`: màn hình, component và nghiệp vụ theo từng feature.
- Feature tổ chức màn hình trong `features/<feature>/screens`, component nội bộ trong `components`; giao diện dùng chung giữa feature nằm trong `src/components`.
- `src/stores/auth.store.ts`: store chung không credential/persist; `src/types/user.ts`: User chung.
- `src/components`: UI/layout/shared qua props; `src/lib`: Axios không import feature.
- `src/config`: URL API; `src/styles`: CSS; `public`: favicon vector nội bộ.
- dashboard hiện trạng thái rỗng vì chưa có API tiến độ; Vocabulary đã nối API đọc chủ đề/lộ trình; Quiz chỉ lấy metadata, danh sách từ và bộ câu custom từ API. Quiz cần publish; vocabulary quiz cần có từ gắn qua `vocabulary_words.quiz_id`, custom quiz cần câu trong `quiz_questions`.

## Chạy

Node.js 24 để chạy trực tiếp TypeScript trong test; npm 11. Next yêu cầu Node >=20.9 nhưng dùng Node 24 cho toàn bộ lệnh để đồng nhất.

```sh
cd frontend
npm ci
npm run dev
```

Mở http://localhost:3001. Backend mặc định nghe tại http://localhost:3000. Tạo `.env.local` từ [.env.example](.env.example) nếu cần đổi API URL rồi khởi động lại dev server. Không tự thêm prefix /api/v1. API_URL là override server cho helper nhận token tường minh, không phải BFF hoặc cơ chế tự lấy phiên SSR.

Không đưa secret vào NEXT_PUBLIC hoặc dùng khóa JWT backend ở frontend. CORS/cookie/CSRF, DTO và policy mật khẩu cần đối chiếu lại khi ghép backend.

## Dependency

Phiên bản chính xác tại [package.json](package.json) và [package-lock.json](package-lock.json): Axios 1.21.1, Next 16.4.6, React/React DOM 19.3.1, Zod 4.6.7, Zustand 5.1.0, server-only 0.0.1, TypeScript 5.9.3, ESLint 10.15.0, eslint-config-next 16.4.6, type Node 24/React 19 tương ứng. Không thêm UI kit, font CDN hoặc thư viện form.

`cross-spawn` được khóa ở `7.1.0` qua npm override để nhận bản vá cho dependency bắc cầu.

`src/types/web-platform.d.ts` bổ sung hai tên URLPattern mà Next 16.4 tham chiếu nhưng DOM TypeScript 5.9 chưa có, dựa trên type Node 24. ESNext lib cung cấp PromiseWithResolvers. Giữ strict và skipLibCheck false; không bỏ qua lỗi type thư viện.

Next dev bổ sung block hướng dẫn framework vào AGENTS.md; giữ block này cùng quy tắc frontend. Các file sinh trong .next được gitignore.

Next 16.4.6 trên Windows có thể nạp trùng LayoutProps khi cùng glob cả type dev và build. Cấu hình bật experimental.strictRouteTypes: route validator đang hoạt động được import qua next-env.d.ts, không glob đồng thời hai cây .next. Vẫn kiểm tra route, strict và thư viện; không bật skipLibCheck. Đây là tùy chọn experimental cần đối chiếu lại khi nâng Next.

## Kiểm chứng

```sh
npm run typecheck
npm run lint
npm test
npm run build
npm start
```

Test dùng Node test runner và adapter giả, không HTTP/email thật. Đọc [auth README](src/features/auth/README.md) về giới hạn SSR, refresh nhiều tab và contract còn cần xác nhận. Build thành công không đồng nghĩa backend auth hoạt động.

Kết quả ngày 2026-11-25, Node 24.18.0:

- npm run typecheck: pass.
- npm run lint: pass, không warning.
- npm test: 8/8 pass, bao gồm Zod, store không credential, payload register/verify/reset, refresh đồng thời/response cũ, retry giới hạn, logout khi đang refresh và cancellation.
- npm run build: pass, tạo trang chủ và đủ 5 route auth, kèm 404.
- Browser QA: desktop 1366px và mobile 390px; không tràn ngang, validation login/register/forgot, toggle mật khẩu, lỗi API chưa cấu hình, verify/reset thiếu flow và điều hướng trang chủ.
- Liên kết Markdown nội bộ và manifest/lockfile: pass. Chưa kiểm chứng cookie, CORS/CSRF, gửi email hoặc auth với backend thật.

Theo yêu cầu bảo vệ dashboard: route `/` chờ AuthProvider khôi phục phiên, chỉ render dashboard khi Zustand `status` là `authenticated`, chuyển `unauthenticated` về `/login`, và cho thử tải hồ sơ lại khi `profile-pending`. Login tự `replace('/')` sau khi `GET /users/me` thành công. Guard chạy phía client vì access token nằm trong localStorage; không phải lớp phân quyền server. Chưa chạy browser QA với backend/cookie thật.

Lần chỉnh giao diện tiếp theo trong ngày: chuyển trắng/than đậm/đỏ cam, bỏ tagline và phần lớn caption/mô tả, form chữ lớn, minh họa thẻ kana; mobile ưu tiên form. Đã pass typecheck, lint, build và kiểm tra browser 1366px/390px, validation form trống, điều hướng đăng ký và không tràn ngang. Không thay contract API, store, hook hoặc dependency; không thêm test logic cho thay đổi trình bày.

Theo yêu cầu hiển thị rộng hơn: auth đã phủ toàn viewport, form tăng từ 380px lên 440px. Browser xác nhận main x=0/y=0/1440×920 ở desktop và không tràn ngang ở 390px; lint pass. Chỉ chỉnh CSS và tài liệu, không thay auth logic.

Form sau phản hồi tiếp theo đã tăng đến 560px, input/nút 68px desktop, 60px mobile; browser xác nhận không tràn ngang.

## Sửa lỗi auth sau review

Theo yêu cầu sửa hai phát hiện: thêm controller độc lập React, queue thao tác cookie trong một tab không mất khi clear state, và trạng thái profile-pending cho phép tải lại hồ sơ sau login/verify mà không gửi lại OTP đã dùng. use-auth chỉ đọc global store và gọi controller. Không thêm dependency; không sửa backend.

Regression test chạy controller thật với service/cookie giả: 20/20 test pass, typecheck, lint và production build pass. Cookie thật/CORS/CSRF và endpoint hồ sơ cần kiểm thử khi các phần backend tương ứng sẵn sàng; queue không điều phối nhiều tab hoặc thiết bị.
