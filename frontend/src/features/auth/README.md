# Auth frontend

## Thiết kế đã duyệt và hiện trạng

Ngày 2026-11-27: theo yêu cầu mới nhất, access JWT được lưu trong `localStorage` dưới khóa `nihongo.accessToken`; refresh token dùng cookie HttpOnly do backend quản lý. Zustand không chứa token. Verify đăng ký trả access JWT và đặt refresh cookie; frontend chạy cổng 3001, backend cổng 3000.

Khởi tạo trang xác minh phải render cùng markup trên server và client. Hook đọc flow OTP từ browser session và đồng hồ chỉ sau mount; trạng thái tải ban đầu không đọc `window`, `localStorage`, flow client hoặc `Date.now()` trong render.

Đọc [Frontend README](../../../README.md) và [AGENTS frontend](../../../AGENTS.md).

Giao diện cập nhật theo yêu cầu hiện đại hơn và ít chữ mô tả: title trực tiếp, label/input/link chính 16px; bỏ caption, tagline và footnote thừa. Các bước auth, trường dữ liệu, validation, hook/store/service giữ nguyên. Điều hướng sau đăng nhập dùng `BrandLoadingState` chung với logo loading và nút tải lại trang. Không thêm dependency.

Theo yêu cầu thu gọn gần nhất, khung auth inset nhẹ khỏi mép cửa sổ và form giảm vừa phải về chiều rộng, tiêu đề, input, nút cùng khoảng cách. Chi tiết responsive nằm trong [styles README](../../styles/README.md); không đổi luồng hoặc contract auth.

## File và trách nhiệm

### Sửa lỗi review được người dùng duyệt

Người dùng yêu cầu sửa hai lỗi: refresh cũ ghi đè cookie sau login mới và verify thành công bị mất phiên khi Get Me lỗi. Thiết kế dưới đây đã được triển khai; test controller trực tiếp dùng service giả, không mock React hook:

- `auth-session.ts`: hàng đợi thao tác cookie không bị xóa bởi clear; refresh vẫn single-flight theo generation. Login/verify/logout/reset confirm chờ thao tác cookie trước hoàn tất. Request đã gửi được chờ kết thúc; hủy UI chỉ hủy thao tác chưa gửi hoặc tải hồ sơ, không nhả hàng đợi sớm.
- Thêm `services/auth-controller.ts`: điều phối action độc lập React, nhận service/session/store. Hook use-auth chỉ đọc global store và gọi controller; không thêm hook hoặc dependency.
- `auth-client.ts`: wiring queue/controller dùng chung trong tab; không dùng singleton này phía server.
- `auth.store.ts`: thêm trạng thái `profile-pending` và action tương ứng, không thêm credential.
- Khi login/verify đã trả access token: lưu token bộ nhớ, xóa flow OTP đã dùng ngay, chuyển profile-pending. Get Me lỗi tạm thời không xóa token; UI cho retry Get Me hoặc logout, không gửi lại verify đã tiêu thụ.
- `screens/login.tsx` và `screens/verify-email.tsx`: dùng Button/FormMessage hiện có để hiển thị retry hồ sơ. Không thay payload API.
- Test bổ sung gọi controller thật với service giả: refresh/login/logout theo thứ tự, queue sau lỗi/hủy, verify thành công rồi Get Me lỗi/retry; không gọi API/email thật.

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant C as Auth controller
    participant Q as Hàng đợi cookie trong tab
    participant A as Backend API
    Q->>A: Refresh đang chạy
    U->>C: Đăng nhập tài khoản mới
    C->>C: Đổi generation, xóa state cũ
    C->>Q: Xếp login sau refresh
    A-->>Q: Refresh kết thúc và cookie cũ được xử lý
    Q->>A: Gửi login mới
    A-->>C: Access mới và cookie mới
    C->>C: Lưu access, xóa flow OTP, đánh dấu chờ hồ sơ
    C->>A: Get Me
    alt Hồ sơ tải được
        A-->>C: User
        C-->>U: Đã đăng nhập
    else Lỗi tải hồ sơ tạm thời
        A-->>C: Lỗi
        C-->>U: Giữ phiên và cho thử tải lại
        U->>C: Thử tải hồ sơ lại
        C->>A: Chỉ Get Me, không gửi lại verify
    end
```

- Mỗi trang auth có một file trong `screens/`: login, register, verify-email, forgot-password và reset-password; route trong app gọi trực tiếp màn hình tương ứng.
- `components/auth-field.tsx`: field feature-local dùng chung giữa các form, gồm label, validation và password visibility component hiện có.
- `components/auth-state.tsx`: trạng thái profile-pending và xác thực thành công dùng lại ở login/verify.
- `providers/auth-provider.tsx`: khôi phục phiên một lần ở client bằng refresh và Get Me.
- `components/auth-layout.tsx`: bố cục chỉ dành cho route auth; Brand vẫn dùng chung ở `src/components/layout/`.
- `services/auth.service.ts`: tách login, register, verifyRegister, requestPasswordReset, confirmPasswordReset, logout, refresh, getMe; Zod kiểm tra payload/response, không import React/store.
- `services/auth-client.ts`: wiring browser, client public/protected và cập nhật global store; không dùng làm phiên server.
- `getProtectedApiClient()` cung cấp protected Axios client có Bearer/refresh hiện hữu cho service feature cần API đăng nhập; không dùng làm singleton phiên phía server.
- `services/auth-controller.ts`: điều phối action và hàng đợi cookie, khôi phục phiên, tách chấp nhận credential khỏi tải hồ sơ; không phụ thuộc React hoặc singleton store.
- `services/auth-session.ts`: giữ access token/generation/refresh trong closure, đồng bộ access token vào `localStorage` phía browser; không persist token ở Zustand hoặc server. Verification flow vẫn chỉ ở bộ nhớ.
- `services/auth-errors.ts`: map mã lỗi sang tiếng Việt; không render raw message/stack API. 429 hiển thị Retry-After dạng giây nếu có, không tự gửi lại.
- HTTP client mặc định chờ 30 giây; gửi OTP đăng ký chạy riêng với timeout 130 giây để phù hợp SMTP timeout 120 giây. `AUTH_PROVIDER_UNAVAILABLE` hiển thị lỗi gửi mã và nút thử lại tại màn hình verify.
- `schemas/auth.schema.ts`: form/request/response Zod. Email trim, mật khẩu không trim; confirmPassword không gửi API.
- `types/auth.types.ts`: request/response auth; User import từ src/types/user.ts.
- `server/auth.ts`: server-only, getServerUser(accessToken, signal?) tạo client riêng từng lần và xác thực bằng GET /users/me; không chỉ decode JWT. Không tự đọc token bộ nhớ browser hoặc refresh từ server.

Store thuộc [src/stores](../../stores/README.md), component chung thuộc [components](../../components/README.md), HTTP infrastructure thuộc [lib](../../lib/README.md).

## Cấu trúc feature

Màn Auth được tách thành từng trang độc lập; các route Next.js gọi trực tiếp màn hình tương ứng:

```text
src/features/auth/
├── README.md
├── components/
│   ├── auth-field.tsx
│   ├── auth-layout.tsx
│   └── auth-state.tsx
├── hooks/
├── providers/auth-provider.tsx
├── schemas/
├── screens/
│   ├── login.tsx
│   ├── register.tsx
│   ├── verify-email.tsx
│   ├── forgot-password.tsx
│   └── reset-password.tsx
├── server/
├── services/
└── types/
```

Mỗi screen sở hữu nội dung, validation và submit riêng. Các screen tái sử dụng `use-auth`, `use-auth-request` và `use-verification-flow`; task tách màn không thêm custom hook, store hoặc dependency.

## Custom hook

| Hook | Interface | State, side effect và cleanup |
| --- | --- | --- |
| use-auth | user, status, action auth và retryProfile nhận input/signal | Đọc store và gọi controller; credential được chấp nhận chuyển profile-pending, chỉ authenticated sau Get Me |
| use-auth-request | run(action(signal)), pending, error | Chặn submit trùng, AbortController, cleanup khi unmount; không cập nhật UI đã unmount |
| use-verification-flow | purpose; trả valid/email/secondsLeft | Đọc flow bộ nhớ, kiểm tra purpose/thời hạn; timer 1 giây có cleanup, không trả token cho JSX |

## Contract frontend để ghép backend

Đối chiếu [backend auth](../../../../backend/src/module/auth/README.md) và [backend user](../../../../backend/src/module/user/README.md). Register, verify, login, refresh, logout và `GET /users/me` đã có backend DTO/controller; reset password và các chức năng profile khác vẫn là contract dự kiến.

| API | Body | Response kỳ vọng |
| --- | --- | --- |
| POST /auth/login | email, password | accessToken, tokenType Bearer, expiresIn giây |
| POST /auth/register | email, password | verificationToken, expiresIn giây; không chờ gửi mail |
| POST /auth/register/send-code | verificationToken | HTTP 204; được gọi nền từ màn hình verify, lỗi gửi cho phép thử lại |
| POST /auth/register/verify | verificationToken, otp | accessToken, tokenType Bearer, expiresIn giây; refresh token qua cookie HttpOnly |
| POST /auth/password-reset/request | email | verificationToken, expiresIn giây; giống nhau cho email có/không tồn tại |
| POST /auth/password-reset/confirm | verificationToken, otp, newPassword | HTTP 2xx, không phụ thuộc body |
| POST /auth/refresh | Không body, browser gửi cookie | accessToken, tokenType Bearer, expiresIn giây |
| POST /auth/logout | Không body, browser gửi cookie | HTTP 204 |
| GET /users/me | Authorization Bearer | id, email; displayName nullable/tùy chọn; strip field khác |

UI giới hạn mật khẩu mới 8–128 ký tự, email tối đa 254, OTP 6 chữ số giữ số 0 đầu. Đây là policy frontend đề xuất, chưa có policy DTO backend để xác nhận đồng nhất. expiresIn giây của response OTP là lựa chọn frontend cần backend xác nhận. OTP và mật khẩu mới được gửi cùng request reset confirm; không tự tạo endpoint kiểm tra OTP riêng.

Backend API mặc định ở `http://localhost:3000`; frontend dev dùng `http://localhost:3001`. Backend đã triển khai hash/verify, email OTP, TTL/chống replay, cấp cookie, CORS allowlist với credentials và `GET /users/me`. Client dùng withCredentials ở login/verify/refresh/logout/reset confirm. Logout đã có route backend, Origin allowlist và thu hồi refresh family; reset chưa có route backend.

## Luồng đăng nhập và refresh

Sau login thành công, controller chỉ trả về sau khi `GET /users/me` xác thực hồ sơ. Form tự mở dashboard bằng `router.replace('/')`, không thêm entry login vào lịch sử Back; nếu mở `/login` khi phiên đã authenticated, route cũng tự chuyển về `/` và không hiển thị success screen. Nếu login/Get Me lỗi, vẫn ở form; nếu Get Me tạm lỗi sau khi token được chấp nhận thì giữ `profile-pending` và cho retry. Route `/` đọc Zustand và chỉ render dashboard ở trạng thái `authenticated`; xem thiết kế route tại [app README](../../app/README.md). Guard client không thay thế kiểm tra quyền ở backend.

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant F as Form và hook
    participant S as Service và bộ nhớ tab
    participant A as Backend API
    U->>F: Nhập email và mật khẩu
    F->>F: Validate Zod
    F->>S: Gửi dữ liệu hợp lệ
    S->>A: POST đăng nhập
    alt API chấp nhận
        A-->>S: Access token và cookie HttpOnly
        S->>S: Lưu access token trong localStorage và closure
        S->>A: GET người dùng hiện tại với Bearer token
        A-->>S: User an toàn
        S-->>F: Cập nhật user và trạng thái global
        F-->>U: Tự chuyển đến `/` sau khi hồ sơ tải xong
    else API từ chối hoặc không kết nối
        A-->>S: Lỗi hoặc không có phản hồi
        S-->>F: Kết quả lỗi
        F-->>U: Thông báo tiếng Việt
    end
    opt Request protected trả TOKEN_EXPIRED
        S->>S: Gộp các request chờ vào một promise refresh
        S->>A: Refresh bằng cookie HttpOnly
        alt Refresh hợp lệ và generation chưa đổi
            A-->>S: Access mới và cookie rotation
            S->>A: Thử lại request tối đa một lần
            A-->>S: Kết quả
        else Refresh lỗi hoặc đã logout
            S-->>F: Reject, không khôi phục phiên cũ
        end
    end
```

Chỉ refresh protected request có 401/TOKEN_EXPIRED. Login sai, OTP sai không refresh. 401 đến muộn từ token cũ dùng token mới thay vì rotation lần hai. Hủy một request không hủy refresh dùng chung. Logout xóa state ngay, nhưng request logout chờ thao tác cookie trước kết thúc; generation ngăn response cũ khôi phục bộ nhớ. Login/verify/reset confirm cũng dùng cùng queue. Request credential đã gửi không bị AbortSignal UI cắt ngắn việc chờ response; signal chỉ hủy bước chưa gửi hoặc Get Me. Queue giữ nguyên qua clear và vẫn chạy thao tác tiếp theo nếu thao tác trước lỗi. Logout lỗi server hiển thị chưa xác nhận thu hồi. Lỗi mạng/5xx refresh không tự retry rotation.

API login/verify chấp nhận credential thì xóa flow OTP ngay và đánh dấu profile-pending. Get Me lỗi tạm thời giữ access token, UI dùng retryProfile để chỉ tải lại hồ sơ; không gửi lại OTP đã dùng. Nếu endpoint protected trả 401 INVALID_TOKEN/REFRESH_TOKEN_REUSED, interceptor vẫn xóa phiên như trước. Một response Get Me cũ không được ghi user sau khi generation đổi.

Giới hạn: single-flight trong một tab; chưa phối hợp nhiều tab/worker/thiết bị. Không bảo đảm concurrency phân tán. Không có server route guard do token bộ nhớ browser không tồn tại trong SSR. getServerUser chỉ dùng khi server caller đã có token qua transport được thống nhất.

## Đăng ký và khôi phục

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant F as Frontend
    participant A as Backend Auth
    participant M as Email người dùng
    U->>F: Nhập email và dữ liệu đăng ký hoặc reset
    F->>F: Validate đầu vào
    F->>A: POST /auth/register
    A-->>F: Verification token và thời hạn
    F->>F: Giữ flow trong bộ nhớ, chuyển trang xác minh ngay
    F->>A: POST /auth/register/send-code chạy nền
    A->>M: Gửi OTP
    M-->>A: Kết quả gửi
    A-->>F: 204 hoặc lỗi để hiển thị thử lại
    U->>F: Nhập OTP và mật khẩu mới nếu reset
    F->>A: Gửi token opaque kèm dữ liệu xác minh
    alt Xác minh thành công
        A-->>F: Cấp phiên đăng ký hoặc xác nhận reset
        F-->>U: Thành công; reset yêu cầu login lại
    else OTP sai, hết hạn hoặc token đã dùng
        A-->>F: Mã lỗi
        F-->>U: Nhập lại hoặc bắt đầu phiên mới
    end
```

Đăng ký trả token trước khi gửi email. Màn hình verify tự gọi send-code ở nền; lỗi/timeout gửi được hiển thị kèm nút gửi lại và không khóa nhập OTP. SMTP timeout phía backend 120 giây, timeout request gửi mã phía client 130 giây; timeout đăng ký chỉ 30 giây. Flow OTP chỉ trong bộ nhớ: tải lại verify/reset yêu cầu bắt đầu lại. Không đưa email/OTP/verification token vào URL hoặc storage. Access JWT là ngoại lệ theo yêu cầu, được lưu trong localStorage. TTL client chỉ phục vụ UI; backend quyết định hiệu lực thật.

## Kiểm chứng

Chạy npm run typecheck, npm run lint, npm test, npm run build. Test Node dùng Axios adapter giả và controller thật với service giả, không HTTP/email thật. Test hiện có 21 ca, trong đó có kiểm thử timeout email 70 giây, khôi phục access token localStorage, thứ tự refresh/login/logout/reset, queue, OTP sai, tải hồ sơ và Get Me đến muộn. Cookie được mô phỏng; cần kiểm thử với backend/browser thật. Endpoint hồ sơ và reset password chưa có; không xác nhận các luồng đó hoạt động thật.

## Tối giản nội dung UI — 2026-12-07

Đã duyệt chỉnh trực tiếp nội dung hiển thị theo yêu cầu người dùng. Phạm vi và sơ đồ tại [Frontend README](../../../README.md): bỏ chữ trang trí/mô tả lặp, giữ dữ liệu thật, hướng dẫn cần thiết, trạng thái/lỗi và hành động; không đổi logic, API, DB, hook hoặc dependency. Kiểm chứng typecheck/lint/test/build và browser desktop/mobile trong cùng task.

## Redesign xanh biển sáng — 2026-12-07

Thiết kế được người dùng yêu cầu: sky-blue sáng, rounded/tactile controls, sidebar desktop và tab mobile; linh vật chó original trong public/images/mascot-dog.png. Auth có lại mô tả tự nhiên, các trang trong giữ ít chữ và đầy đủ dữ liệu/trạng thái. Phạm vi/sơ đồ/kiểm chứng ở mục Redesign của Frontend README. Thay quy ước trắng/than/đỏ cam cũ bằng styles/learning-theme.css và CSS module tương ứng; không đổi API, DB, scoring, request hoặc auth. Mascot (Next Image) và LearningIcon (SVG) là UI thuần qua props, không có hook/side effect mới.

## Nâng cấp chiều sâu giao diện — 2026-12-08

Tiếp tục yêu cầu trực tiếp của người dùng: thẻ chủ đề hai cột, màu phụ theo tile,
đường chặng uốn nhẹ (mobile thẳng), preview icon 5 trò, cảnh chó xanh/cloud/bệ
đảo bằng LearningScene dùng Mascot hiện có. Shared component chỉ nhận compact và
preload, aria-hidden, không hook/state/dependency hoặc API mới. Auth giữ copy tự
nhiên, navigation và màn chơi dùng cùng bề mặt/nút nổi. Trạng thái và dữ liệu
hiện có giữ nguyên; thiết kế và kiểm chứng ở Frontend README, mục Nâng cấp chiều sâu.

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
