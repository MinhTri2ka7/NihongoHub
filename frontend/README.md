# NihongoHub Frontend

## Kích hoạt local — 2026-12-15

Đã áp dụng riêng hai migration admin 20261214163541_handy_venus và
20261214164736_colorful_typhoid_mary trên database ứng dụng theo yêu cầu tạo tài
khoản admin thử nghiệm. Đã cấp role cho đúng tài khoản người dùng chỉ định và
khởi động lại backend. Login/profile và tám API admin đọc dữ liệu trả 200;
JWT thiếu/sai trả 401, JWT role user trả 403. Phiên đăng nhập kiểm thử đã logout.
Tài khoản mới đặt mật khẩu riêng qua Quên mật khẩu. Không lưu mật khẩu/token
kiểm thử trong tài liệu. Trạng thái này thay phần “chưa áp dụng migration admin”
trong các ghi nhận kiểm chứng trước đó; R2/CORS thật vẫn chưa được kiểm chứng.

## Admin Chợ Nihongo — code 2026-12-14

/admin và /admin/products, orders, wallet, audit dùng UI xanh/Nunito hiện tại, dữ
liệu API thật. Menu Quản trị chỉ hiện với profile role admin; backend vẫn xác minh
role trong JWT. Sản phẩm thêm/sửa/ẩn, upload PENDING → PUT R2 → confirm READY,
phân trang server chọn ID trước. Đơn và ví chỉ đọc, nhật ký từ thao tác sản phẩm.
Không thêm dependency frontend; hướng dẫn tại src/features/admin/README.md.
Cần backend/schema admin sẵn sàng và JWT mới có role trước khi sử dụng thực tế.

## Chợ Nihongo — 2026-12-14

`/market` lấy danh mục đã publish từ PostgreSQL qua Market API, có tìm kiếm/lọc;
`/market/[slug]` lấy chi tiết theo slug; `/market/cart` resolve giỏ từ catalog API;
`/market/wallet` xem số dư, lịch sử, tạo QR nạp và theo dõi trạng thái; `/market/purchases`
hiển thị sách từ đơn đã thanh toán và chỉ mở link HTTPS của user hiện tại. Admin
nhập URL sách ở form sản phẩm; backend lưu snapshot URL vào dòng đơn, không trả
URL qua catalog public. Checkout trừ ví trực tiếp, không tạo QR riêng cho đơn.
Không có banner lớn hoặc bộ đếm danh mục. Menu dùng chung thêm Chợ Nihongo.
Giỏ lưu localStorage key `nihongo.market.cart` dưới dạng `{ productId, quantity }[]`,
không giá hoặc thông tin sản phẩm; giá hiển thị lấy từ danh mục hiện hành.
Mỗi lần thêm tăng 1 và mở giỏ; nút −/+ chỉnh từ 1–99, tổng tiền/badge theo số lượng.
Giỏ `string[]` cũ được khôi phục với mỗi sản phẩm số lượng 1. Bố cục giỏ gọn,
danh sách trong khung trắng và phần tạm tính rút ngắn theo thiết kế đã duyệt.
Ảnh bìa được đọc từ Cloudflare R2 qua backend; PostgreSQL chỉ lưu object key.
Sáu sản phẩm và SVG bìa demo được nạp bằng `npm run db:seed:market-demo` trong
`backend/`. Danh mục không dùng mock tĩnh. Checkout gửi ID/số lượng và backend
tính giá, ghi đơn `PAID`, trừ ví cùng ledger trong một transaction. Nạp ví tạo QR
VietQR riêng; số dư chỉ được ghi có sau webhook SePay hợp lệ và chống xử lý trùng.
Tủ sách đã mở: đơn `PAID` của user hiện tại hiện ở `/market/purchases`; link
HTTPS mở bằng nút **Xem sách**, còn sách chưa được gắn link vẫn có mặt trong danh
sách. Không thêm dependency.

## Thu gọn menu học và trang chủ — 2026-12-15

LearningHeader chỉ hiện Từ vựng, Ngữ pháp, Quiz và Chợ Nihongo. Bỏ menu Bài học,
Tiến độ, Tổng quan vì các anchor cũ không phải trang riêng. Route `/` vẫn là trang
bắt đầu học, nhưng không gọi API Progress hoặc hiện khối thống kê/hoạt động có thể
báo lỗi. Progress API và ghi nhận phiên học trong các màn bài tập vẫn hoạt động.
Thiết kế, API, cấu trúc và kiểm chứng tại [Market README](src/features/market/README.md).
Checkout dùng UUID `Idempotency-Key`, giữ key khi retry đúng cùng giỏ và tạo key mới
khi giỏ thay đổi. Backend bảo vệ việc ghi đơn/trừ ví bằng PostgreSQL và Redis.

## Nút đăng xuất trên toàn bộ trang học — 2026-12-08

LearningHeader thêm slot accountAction (ReactNode), giữ UI chung không import
feature. Thêm feature-auth/components/logout-controls.tsx: LogoutButton dùng lại
useAuth/useAuthRequest, LogoutFeedback hiển thị cảnh báo/retry ở Login nếu server
chưa xác nhận. Store thêm cờ logoutUnconfirmed, không token/credential. Các route
Vocabulary/Quiz/Games và Dashboard truyền LogoutButton vào slot; desktop ở cuối
sidebar, mobile cạnh account. Không thêm hook/dependency hoặc đổi auth queue.
Backend bổ sung endpoint theo sequenceDiagram Auth README. Kiểm chứng logout
success/failure/retry, token/state xóa, điều hướng Login, refresh không hồi phiên,
desktop/mobile và typecheck/lint/tests/build.

## Trau chuốt nút xanh — 2026-12-08

Yêu cầu trực tiếp: chỉnh màu và bề mặt nút primary. Chỉ sửa learning-theme.css và
primary trong vocabulary-games/stage-games.module.css; dùng action tokens riêng
để giữ màu nền, progress và mascot hiện có. Xanh biển sâu, chữ trắng tương phản
4.55:1, viền mảnh, cạnh đáy 3px và highlight nhẹ; hover sẫm, nhấn lún 2px.
Giữ secondary, focus, disabled/pending, reduced-motion và mọi handler/contract.
Không thêm component/hook/dependency. Kiểm chứng computed styles, keyboard,
hover/active/disabled và ảnh desktop/mobile; production build.

## Nâng cấp chiều sâu giao diện — đã được yêu cầu trực tiếp

Tiếp tục thiết kế xanh biển: chủ đề dạng thẻ hai cột có bệ minh họa, đường chặng
uốn nhẹ, biểu tượng 5 hoạt động, hero có khung cảnh và mascot chó hiện có. Nút,
navigation, auth và màn chơi có độ nổi và phân cấp đồng bộ, giữ mô tả auth.
Không thêm số liệu, huy hiệu thành tích hoặc chức năng giả.

Thêm `components/shared/learning-scene.tsx`: cảnh trang trí dùng Mascot và SVG/CSS,
props `compact?`, `preload?`, không state/loading/error, toàn cảnh aria-hidden.
Sửa `components/ui/learning-icon.tsx` (icon game), `styles/learning-theme.css`
(bố cục và chiều sâu), dashboard screen, auth layout, vocabulary screens/list/path,
quiz heading và CSS module màn chơi. Không xóa file, thêm hook/dependency hay đổi
contract API; tái sử dụng hooks, actions, validation và trạng thái hiện có.
Luồng thành công/lỗi vẫn theo sequenceDiagram bên dưới. Kiểm chứng typecheck,
lint/build, Node tests và browser 4 kích thước cho auth, dashboard, topic/list,
quiz/CSV và 5 trò; giữ keyboard, focus, reduced-motion, không tràn ngang.

Đã triển khai và kiểm chứng: typecheck/lint/build đạt; 39/40 Node tests đạt,
lỗi auth timeout cũ vẫn là 30000ms so với kỳ vọng 70000ms. Browser đạt 10 nhóm
regression (20 màn hình ở 4 kích thước), 11 kiểm tra trò chơi, thêm 8 lượt kiểm
tra grid 6 chủ đề và đường 3 chặng ở 1440/1024/768/390px; progress đầy chiều rộng,
5 icon/chặng, đường uốn desktop và thẳng mobile, không tràn ngang/lỗi JavaScript.
Browser dùng API fixture và speech giả để kiểm tra UI, không ghi database.

## Redesign xanh biển sáng và linh vật chó — yêu cầu 2026-12-07

Thiết kế mới thay phần trình bày cũ: sky blue sáng #22B8ED, nền trắng/ice-blue,
chữ slate rõ, rounded cards và nút có cạnh đáy. Desktop điều hướng sidebar,
tablet/mobile về header gọn và thanh tab. Auth có lại mô tả tự nhiên và linh vật
chó original; các trang trong giữ ít chữ, dùng icon/illustration và khoảng cách
để cân đối. Không tạo progress, streak, XP hoặc số liệu giả; API/data/logic giữ nguyên.

Thêm `public/images/mascot-dog.png` (ảnh transparent tạo bằng image_gen),
`src/components/shared/mascot.tsx` (Next Image, props size/className/alt/preload,
không state hoặc API), `components/ui/learning-icon.tsx` (SVG qua prop name),
`styles/learning-theme.css` (tokens, layout và responsive). Sửa app/layout import
theme sau globals; LearningHeader/Brand tái sử dụng, thêm icon navigation.
Sửa AuthLayout và copy đầu form auth, Dashboard hero/empty-state, Vocabulary
heading/topic art/list icons, Quiz heading/list/finish, stage screen và CSS module,
CSV panel CSS, route error/not-found illustration. Không xóa file hoặc thêm package.
Typography dùng Nunito variable (Latin và Vietnamese, SIL OFL) lưu trong
public/fonts cùng giấy phép, nạp qua @font-face local; không phụ thuộc font CDN
khi chạy. Font fallback Segoe UI/Arial, tiếng Nhật dùng font hệ thống.
Các hook/service/validation/scoring/queue/request không thay đổi. Shared component
không import feature. Không thêm custom hook, effect hoặc storage.

```mermaid
sequenceDiagram
    actor U as Người học
    participant UI as Screen và component hiện có
    participant H as Hook và service hiện có
    participant A as API hiện có
    U->>UI: Mở trang, dùng sidebar hoặc thao tác học
    UI->>H: Gọi luồng hiện có
    H->>A: Request hiện có, giữ nguyên contract
    alt Có dữ liệu
        A-->>H: Nội dung và trạng thái thật
        H-->>UI: Dữ liệu
        UI-->>U: Giao diện xanh sáng, action rõ và linh vật vừa đủ
    else Lỗi hoặc rỗng
        H-->>UI: Trạng thái hiện có
        UI-->>U: Thông báo và retry hiện có, không giả dữ liệu
    end
```

Kiểm chứng: typecheck/lint/test/build, browser desktop 1440px/tablet 1024px/mobile
390px cho auth/dashboard/vocabulary/quiz/upload/stage; đủ 5 trò, audio/retry,
focus/overflow, responsive navigation và mascot load. Báo riêng lỗi auth timeout cũ.

Kết quả kiểm chứng: typecheck, lint và production build đạt; bộ test hiện có đạt
39/40, còn test auth timeout cũ tại test/auth.test.mjs:177 (kỳ vọng 70000ms,
source hiện dùng 30000ms), không sửa luồng auth trong task giao diện này.
Browser đạt 10 nhóm kiểm tra, gồm 20 màn hình ở 1440/1024/768/390px, font local,
mascot tải được, không lỗi JavaScript hoặc tràn ngang; màu chặng active đúng xanh.
11 kiểm tra trò chơi đạt. Kiểm tra với backend thật mở chặng 15 từ và trả lời đủ
15 câu hoạt động đầu tiên; kiểm tra 401/400/404 và phạm vi chủ đề đạt. Tài khoản
tạm phục vụ kiểm chứng đã được xóa. API, database và thuật toán trò chơi giữ nguyên.

## Tối giản nội dung hiển thị — được yêu cầu 2026-12-07

Task trực tiếp được duyệt: rà toàn bộ UI Auth, Dashboard, Quiz, Vocabulary,
Vocabulary Games và route lỗi. Xóa tagline/eyebrow trang trí, subtitle lặp,
thông tin kỹ thuật API/database trong trạng thái rỗng và lời nhắc không phục vụ
thao tác. Giữ dữ liệu API (tiêu đề/mô tả/cách đọc/ví dụ/điểm/số lượng), trạng thái,
lỗi, hướng dẫn OTP/password/CSV, thao tác chơi và cảnh báo phiên chưa lưu.

File sửa trong các feature: auth/components/auth-layout.tsx, auth-state.tsx và
screens/login.tsx, register.tsx, forgot-password.tsx, reset-password.tsx,
verify-email.tsx (nâng tiêu đề form thành h1 sau khi bỏ tagline h1 cũ);
dashboard/screens/dashboard.tsx, components/weekly-progress.tsx;
quiz/screens/quizzes.tsx, vocabulary-quiz.tsx, custom-quiz.tsx,
components/quiz-list.tsx, quiz-upload-panel.tsx, vocabulary-free-response.tsx
(bỏ thông báo đúng/sai trùng với screen), quiz-mappers.ts (chỉ bỏ copy mặc định);
vocabulary/screens/vocabulary.tsx, vocabulary-topic.tsx,
components/vocabulary-practice-path.tsx; vocabulary-games/screens/stage-games.tsx,
components/choice-game.tsx, pair-game.tsx và stage-games.module.css;
app/error.tsx, not-found.tsx; styles/globals.css chỉ chỉnh khoảng cách do bỏ chữ.
README các module ghi nhận phạm vi. Không thêm/xóa file ứng dụng, hook, component
chung hoặc dependency; không đổi callback, request, auth, scoring, queue hay DB.
Hook/service hiện có được tái sử dụng nguyên trạng, không có side effect/cleanup mới.

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant UI as Màn hình và component hiện có
    participant H as Hook và service hiện có
    U->>UI: Mở trang hoặc thao tác
    UI->>H: Gọi luồng hiện có, giữ nguyên contract
    alt Có dữ liệu
        H-->>UI: Dữ liệu và trạng thái thật
        UI-->>U: Tiêu đề, dữ liệu, hành động cần thiết
    else Lỗi, rỗng hoặc đang tải
        H-->>UI: Trạng thái và lỗi hiện có
        UI-->>U: Thông báo gọn và hành động khôi phục
    end
```

Kiểm chứng: typecheck/lint/test/build; browser desktop/mobile ở login, register,
forgot/reset/verify, dashboard, danh sách/chặng Từ vựng, Quiz/upload và đủ 5 trò.
Giữ nhãn accessibility, focus, hướng dẫn CSV/password và lỗi; ghi riêng lỗi test cũ.

Kết quả: đã chỉnh nội dung trực tiếp trên 5 nhóm màn hình và route lỗi; mô tả thật
từ API vẫn hiển thị, bỏ copy fallback/trang trí. Tiêu đề form auth là h1, phản hồi
đúng/sai của Quiz tự luận chỉ còn một chỗ. Typecheck/lint/build và diff --check
đạt. Toàn frontend 39/40 test đạt; lỗi auth.test.mjs:177 có sẵn kỳ vọng timeout
70000 ms, source hiện có 30000 ms, không thay trong task này. Browser API giả:
8 nhóm kiểm tra các màn/auth/upload/trạng thái và 11 kiểm tra đủ 5 trò/mobile đạt,
không tràn ngang hoặc lỗi JavaScript. Không ghi DB hoặc gửi email trong browser QA.

## Hiện trạng

Ngày 2026-11-27: triển khai Next.js App Router, trang chủ và auth tiếng Việt. Zustand global chỉ giữ User/trạng thái; access JWT lưu trong localStorage phía browser, refresh token dùng cookie HttpOnly. Đọc [AGENTS.md](AGENTS.md) trước khi làm việc.

Backend hiện có register, verify, login, refresh và `GET /users/me`; logout và reset password vẫn chưa triển khai. Frontend chạy cổng 3001 và gọi backend API cổng 3000. Đối chiếu trạng thái và contract tại [README auth](src/features/auth/README.md).

## Cấu trúc và route

- `/`: dashboard tải danh sách chủ đề Ngữ pháp (`GET /grammar/topics`) và quiz luyện tập từ vựng/tự soạn (`GET /vocabulary/quizzes`, `GET /quizzes`) qua protected client; trạng thái tải/lỗi/rỗng và thử lại độc lập. Hiển thị tối đa ba mục mỗi danh sách, metadata quiz thôi. Mục tiêu, tiến độ và lịch sử tiếp tục ở trạng thái rỗng vì chưa có API tương ứng. Route client chỉ hiển thị dashboard khi auth store ở trạng thái `authenticated`; nếu không có phiên hợp lệ thì chuyển `/login` sau khi khôi phục phiên xong.
- `/vocabulary`: tìm kiếm/lọc chủ đề qua `GET /vocabulary/topics`; nút đăng ký gọi `POST /vocabulary/topics/:slug/enrollment` rồi chuyển đến `/vocabulary/[topicId]`. Chặng có từ mở màn `/vocabulary/[topicId]/stages/[stageId]` với 5 trò, lấy toàn bộ từ đã gán từ API. Các route yêu cầu đăng nhập và dùng protected Axios client; kết quả chơi chỉ trong phiên.
- `/grammar`: danh sách chủ đề và chặng lấy từ Grammar API. Mỗi chặng mở `/grammar/[slug]/stages/[stageId]` với bốn kiểu câu hỏi; điểm thành thạo và hàng ôn được giữ trong state phiên, không lưu khi rời trang. Contract và cách học xem [README Grammar](src/features/grammar/README.md).
- `/quiz`: liệt kê quiz vocabulary và custom public/published hoặc thuộc người dùng; có form tạo quiz riêng và upload CSV kèm mẫu ngay trên trang, có tìm kiếm/lọc và phân trang 5 mục. Quiz vocabulary lấy từ; quiz custom lấy cả bộ câu và đáp án đúng. Cả hai dùng mastery, hàng ôn và chặng tạm trên frontend; tải lại/rời quiz sẽ mất. Chi tiết xem [README Quiz](src/features/quiz/README.md).
- `/login`, `/register`, `/verify-email`, `/forgot-password`, `/reset-password`: form với lỗi/loading/thành công, thiếu/hết flow OTP.
- `src/app`: routing/layout và guard mỏng; `features/auth`, `features/dashboard`, `features/vocabulary`: màn hình, component và nghiệp vụ theo từng feature.
- Feature tổ chức màn hình trong `features/<feature>/screens`, component nội bộ trong `components`; giao diện dùng chung giữa feature nằm trong `src/components`.
- `src/stores/auth.store.ts`: store chung không credential/persist; `src/types/user.ts`: User chung.
- `src/components`: UI/layout/shared qua props; `src/lib`: Axios không import feature.
- `src/config`: URL API; `src/styles`: CSS; `public`: favicon vector nội bộ.
- Dashboard đọc chủ đề Ngữ pháp và metadata hai dạng quiz từ API; API tiến độ chưa có nên mục tiêu/tuần/lịch sử vẫn rỗng. Vocabulary đã nối API đọc chủ đề/lộ trình; Quiz lấy metadata, danh sách từ và bộ câu custom từ API. Quiz public cần publish; quiz riêng của user có thể học ngay sau upload. Vocabulary quiz có từ gắn qua `quiz_words`, custom quiz cần câu trong `quiz_questions`.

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

`cross-spawn` được khóa ở `7.1.1` qua npm override để nhận bản vá cho dependency bắc cầu.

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

## Admin nội dung học tập — 2026-12-15

Đã triển khai Quiz + Từ vựng + Ngữ pháp trong một đợt: frontend form/xem trước,
API admin kiểm tra role JWT, phân trang SELECT ID trước JOIN, transaction và
expectedUpdatedAt. Xem [báo cáo triển khai và review](../docs/testing/ADMIN_LEARNING_REPORT.md).
Hai migration learning 20261214175736_absent_phil_sheldon và
20261214180602_tired_reptil mới được kiểm chứng trên PostgreSQL riêng, chưa áp
dụng database ứng dụng; cần migration và restart build mới trước khi sử dụng.

## Upload file sách — đã triển khai code 2026-12-15

Sản phẩm chọn URL hoặc file PDF/EPUB/ZIP tối đa 10 GiB. Multipart 32 MiB, 3 part
đồng thời, API xin lại URL part lỗi, pause/resume và chỉ gắn READY. Checkout giữ
snapshot file ID theo đơn. Tải sách bằng attachment stream 2 MiB/giây/request,
Range/206/416 và cookie HttpOnly sau xác minh JWT/PAID; không gom cả file vào RAM.
Xem [báo cáo và review](../docs/testing/BOOK_MULTIPART_REPORT.md). Migration mới
20261215010355_spotty_the_hand chỉ kiểm chứng trên PostgreSQL riêng; chưa áp dụng
vào database ứng dụng hoặc restart server ứng dụng. Không thêm package.

## Khôi phục server local — 2026-12-15

Lỗi error boundary ở /admin/products do next start vẫn giữ manifest cũ sau khi
.next được build lại: một chunk JavaScript trong HTML trả 404. Đã restart riêng
frontend cổng 3001 bằng build hiện tại; assets của products/quizzes/vocabulary/
grammar đều 200. Khi build lại cùng thư mục .next, phải đồng bộ/restart server
production local sau build; không giữ server cũ dùng artifact vừa thay đổi.
Không áp dụng migration hoặc restart backend trong lần khôi phục này.
Browser fixture trên cổng 3001 render bảng 20 dòng, không runtime error; mô phỏng
TOKEN_EXPIRED dẫn tới đúng một POST refresh và retry GET profile thành công.
9 test auth/refresh liên quan đạt. Điều này không xác nhận cookie phiên thật của
người dùng còn hạn; nếu refresh cookie hết hạn, cần đăng nhập lại.

## Đã kích hoạt local multipart — 2026-12-15

Theo yêu cầu người dùng, đã áp dụng riêng migration 20261215010355_spotty_the_hand
vào database local nihongo trong transaction + ledger, build và restart backend
cổng 3000. Hai migration learning đã có ledger đúng hash, không chạy lại. Sản phẩm,
đơn và dòng đơn giữ nguyên. Health/ready, API sản phẩm, học tập và purchases đều
200; route multipart/download đã nạp và kiểm đúng JWT admin. Không tạo upload thử
hoặc thay CORS bucket. Ghi nhận “chưa áp dụng migration multipart” trước đây đã
được thay thế. Báo cáo: [Book multipart](../docs/testing/BOOK_MULTIPART_REPORT.md).

## Checkout sách 0đ — đã sửa và kích hoạt local 2026-12-15

Tổng đơn 0 được nhận miễn phí, không trừ/cập nhật số dư ví hoặc tạo ledger 0đ;
đơn PAID, stock và snapshot sách vẫn atomic. Có tiền giữ debit và ledger >0.
Frontend hiện Nhận miễn phí, chỉ link nạp ví khi thực sự thiếu tiền. Validator
response được tách trong feature market/schemas. Migration
20261215013528_tan_puppet_master đã áp dụng local; backend/frontend đã chạy lại.
Kiểm chứng và review: [Free checkout report](../docs/testing/FREE_CHECKOUT_REPORT.md).
