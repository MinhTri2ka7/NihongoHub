# Auth frontend

## Admin navigation và profile role — 2026-12-14

User schema đọc role user/admin tùy chọn để tương thích response cũ. Store giữ
role trong whitelist profile; thiếu role không được render admin. LogoutButton
thêm prop showAdminLink (mặc định true), hiện liên kết /admin khi user.role=admin;
shell admin tắt liên kết trùng và giữ logout trên cả desktop/mobile. Trong header
học, nút đăng xuất luôn nằm cạnh avatar; avatar admin mở menu chỉ chứa link Quản trị.
Menu mở lên trên ở sidebar desktop và mở xuống dưới trên header mobile. Không lưu
role client làm bằng chứng phân quyền API; không thay auth queue hoặc token storage.

## Reset mật khẩu — đã triển khai theo yêu cầu 2026-12-14

Trang quên mật khẩu chỉ tạo verification flow rồi chuyển sang `/reset-password`;
trang reset tự gửi OTP ở nền, hiển thị trạng thái và nút “Gửi lại mã” có đếm
ngược cooldown 30 giây. OTP và token chỉ ở bộ nhớ tab; reload thì bắt đầu yêu cầu
mới. Khi API xác nhận reset thành công, xóa flow và yêu cầu đăng nhập lại.

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant Screen as Frontend auth screens
    participant Session as Auth session memory
    participant API as Backend Auth
    User->>Screen: Gửi email reset
    Screen->>API: POST /auth/password-reset/request
    API-->>Screen: Token opaque và TTL, phản hồi chung
    Screen->>Session: Giữ token trong bộ nhớ tab
    Screen-->>User: Chuyển sang trang mật khẩu mới
    Screen->>API: POST /auth/password-reset/send-code
    API-->>Screen: Phản hồi không tiết lộ tài khoản
    opt Người dùng chưa nhận email và hết cooldown
        User->>Screen: Chọn Gửi lại mã
        Screen->>API: Gửi lại token opaque
    end
    User->>Screen: Nhập OTP và mật khẩu mới
    Screen->>API: POST /auth/password-reset/confirm
    API-->>Screen: HTTP 204 hoặc lỗi
    Screen-->>User: Thành công thì về đăng nhập
```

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
- `services/auth.service.ts`: tách login, register, verifyRegister, requestPasswordReset, sendPasswordResetCode, confirmPasswordReset, logout, refresh, getMe; Zod kiểm tra payload/response, không import React/store.
- `services/auth-client.ts`: wiring browser, client public/protected và cập nhật global store; không dùng làm phiên server.
- `getProtectedApiClient()` cung cấp protected Axios client có Bearer/refresh hiện hữu cho service feature cần API đăng nhập; không dùng làm singleton phiên phía server.
- `services/auth-controller.ts`: điều phối action và hàng đợi cookie, khôi phục phiên, tách chấp nhận credential khỏi tải hồ sơ; không phụ thuộc React hoặc singleton store.
- `services/auth-session.ts`: giữ access token/generation/refresh trong closure, đồng bộ access token vào `localStorage` phía browser; không persist token ở Zustand hoặc server. Verification flow vẫn chỉ ở bộ nhớ.
- `services/auth-errors.ts`: map mã lỗi sang tiếng Việt; không render raw message/stack API. 429 hiển thị Retry-After dạng giây nếu có, không tự gửi lại.
- HTTP client mặc định chờ 30 giây; gửi OTP đăng ký/reset dùng timeout 130 giây để phù hợp Resend timeout backend tối đa 120 giây. Register hiển thị lỗi gửi; reset giữ phản hồi chung để không tiết lộ tài khoản và cho gửi lại sau cooldown.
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
| POST /auth/password-reset/request | email | HTTP 202; verificationToken, expiresIn giây; cùng schema cho mọi email |
| POST /auth/password-reset/send-code | verificationToken | HTTP 204; gửi OTP nền, cooldown 30 giây, có thể gọi lại |
| POST /auth/password-reset/confirm | verificationToken, otp, newPassword | HTTP 204; hash mật khẩu và thu hồi mọi phiên |
| POST /auth/refresh | Không body, browser gửi cookie | accessToken, tokenType Bearer, expiresIn giây |
| POST /auth/logout | Không body, browser gửi cookie | HTTP 204 |
| GET /users/me | Authorization Bearer | id, email; displayName nullable/tùy chọn; strip field khác |

Frontend và backend cùng giới hạn mật khẩu mới 8–128 ký tự Unicode (tối đa 1024 byte UTF-8), email tối đa 254 ký tự, OTP đúng 6 chữ số và giữ số 0 đầu. `expiresIn` do token mã hóa backend quyết định. OTP và mật khẩu mới được gửi cùng request reset confirm; không có API kiểm tra OTP riêng.

Backend API mặc định ở `http://localhost:3000`; frontend dev dùng `http://localhost:3001`. Backend đã triển khai hash/verify, email OTP, TTL/chống replay, cấp cookie, CORS allowlist với credentials, `GET /users/me` và ba API reset. Client dùng withCredentials ở login/verify/refresh/logout/reset confirm. Migration `credential_version` đã tạo nhưng chưa áp dụng database.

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
    alt Đăng ký
        F->>A: POST /auth/register
        A-->>F: Verification token và thời hạn
        F->>F: Giữ flow trong bộ nhớ, chuyển trang xác minh
        F->>A: POST /auth/register/send-code chạy nền
        A->>M: Gửi OTP
        A-->>F: 204 hoặc lỗi gửi để thử lại
        F->>A: POST /auth/register/verify với token và OTP
        alt OTP đúng
            A-->>F: Access JWT và refresh cookie
        else OTP sai/hết hạn/replay
            A-->>F: Mã lỗi an toàn
        end
    else Quên mật khẩu
        F->>A: POST /auth/password-reset/request
        A-->>F: Cùng schema token và thời hạn cho mọi email
        F->>F: Giữ flow trong bộ nhớ, mở trang mật khẩu mới
        F->>A: POST /auth/password-reset/send-code
        A->>M: Gửi OTP nền nếu token gắn user hợp lệ
        A-->>F: 204 chung
        opt Hết cooldown 30 giây
            U->>F: Chọn Gửi lại mã
            F->>A: Gọi lại send-code
        end
        U->>F: Nhập OTP và mật khẩu mới
        F->>A: POST /auth/password-reset/confirm
        alt Đổi mật khẩu thành công
            A-->>F: 204, mọi phiên bị thu hồi
            F-->>U: Yêu cầu đăng nhập lại
        else OTP sai/hết hạn/token cũ
            A-->>F: Mã lỗi an toàn
        end
    end
```

Đăng ký trả token trước khi gửi email; màn verify tự gọi send-code ở nền và hiển thị lỗi gửi cùng nút thử lại. Reset cũng chuyển trang trước; trang mật khẩu mới tự gọi send-code, hiển thị trạng thái trung tính và nút “Gửi lại mã” khóa 30 giây. Resend request có thể mất đến timeout provider; UI vẫn cho nhập OTP. Flow OTP chỉ trong bộ nhớ: tải lại verify/reset yêu cầu bắt đầu lại. Không đưa email/OTP/verification token vào URL hoặc storage. Access JWT là ngoại lệ theo yêu cầu, được lưu trong localStorage. TTL client chỉ phục vụ UI; backend quyết định hiệu lực thật.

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
