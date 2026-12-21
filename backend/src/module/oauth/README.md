# OAuth cho Codex

## MCP tích hợp backend

Khi bật [MCP trong NestJS](../mcp/README.md), token dành cho `OAUTH_RESOURCE` được
xác minh trực tiếp tại MCP. Mỗi request kiểm tra phiên và role admin hiện tại.
Tool kiểm tra scope trước khi gọi service quản trị. Luồng đổi token vẫn phục vụ
MCP HTTP độc lập khi dùng cấu hình resource cũ.

## Task 4 đã duyệt — authorize, consent và discovery

Backend nhận yêu cầu tại `GET /oauth/authorize`, kiểm tra client, redirect URI,
resource, scope, state và PKCE S256. Yêu cầu hợp lệ được lưu bằng mã ngẫu nhiên
trong Redis 5 phút, rồi chuyển trình duyệt đến `OAUTH_CONSENT_URL` kèm mã yêu cầu.
Trang consent sẽ dùng JWT web gọi `POST /oauth/consent/details` và
`POST /oauth/consent` với `requestId` và `approved`. Backend kiểm tra admin hiện
trong PostgreSQL. Khi đồng ý, trả `redirectTo` chứa code và state, khi từ chối
trả URL có `access_denied` và state. Mã yêu cầu chỉ dùng một lần. Frontend consent
sẽ được triển khai ở task riêng. Metadata được công bố tại
`/.well-known/oauth-authorization-server` khi cấu hình consent đã bật.

```mermaid
sequenceDiagram
    actor U as Quản trị viên
    participant C as Codex
    participant O as Backend OAuth
    participant R as Redis
    participant D as PostgreSQL
    participant W as Trang consent
    C->>O: Gửi yêu cầu authorize với PKCE và state
    O->>O: Kiểm tra client, URI, resource và scope
    alt Yêu cầu hợp lệ
        O->>R: Lưu yêu cầu có hạn 5 phút
        O-->>W: Chuyển trình duyệt kèm mã yêu cầu
        U->>W: Xem quyền và xác nhận
        W->>O: Gửi quyết định kèm JWT web
        O->>D: Kiểm tra admin hiện tại
        O->>R: Lấy và xóa yêu cầu nguyên tử
        O-->>W: Trả URL callback đã đăng ký
        W-->>C: Chuyển về callback
    else Yêu cầu sai hoặc hết hạn
        O-->>C: Từ chối an toàn
    end
```

Không chuyển hướng khi URI chưa được xác thực. Chỉ dùng Redis và PostgreSQL hiện
có, không thêm dependency hoặc migration. Kiểm chứng bằng test HTTP, service,
typecheck, lint và build.

Hợp đồng frontend đã triển khai phía backend

- Mở trang `OAUTH_CONSENT_URL?requestId=...` sau khi backend xác thực yêu cầu.
- Gửi JSON `{"requestId":"..."}` đến `POST /oauth/consent/details` với
  Bearer JWT web. Kết quả gồm `clientId`, `resource`, `scopes` và `redirectUri`.
- Gửi JSON `{"requestId":"...","approved":true}` đến `POST /oauth/consent`.
  Frontend điều hướng tới `redirectTo` trong kết quả. Dùng `false` để từ chối.
- Trang frontend cần giữ mã yêu cầu qua bước đăng nhập, hiển thị quyền và yêu cầu
  người dùng xác nhận. Khi mã hết hạn, bắt đầu yêu cầu authorize mới.
- Metadata nằm ở `/.well-known/oauth-authorization-server`. Nếu issuer có
  đường dẫn, đường dẫn đó được nối sau tên endpoint theo RFC 8414. Reverse proxy
  cần ánh xạ các URL công khai tương ứng.

Ngày 2026-12-19, môi trường local đã có khóa OAuth riêng trong `.env.local` và
migration `20261218125535_oauth_sessions` đã áp dụng vào PostgreSQL local.
Callback local của Codex dùng cổng 8765 và đường dẫn theo ID kết nối MCP. Khi đổi URL MCP, cập nhật allowlist theo callback chính xác của kết nối đó. Secret
không được đưa vào frontend hoặc Git.

## Thiết kế đã duyệt

Mục tiêu là cho Codex sử dụng quyền admin Nihongo do người dùng đồng ý cấp.
Task 1 xây nền đăng ký client, metadata và authorization code có PKCE. Chưa mở
luồng OAuth công khai cho tới khi có consent, cấp token và kiểm tra quyền.
Login web hiện tại giữ nguyên. Access token OAuth dự kiến 15 phút, refresh token
xoay vòng với hạn tuyệt đối 15 ngày, authorization code 60 giây.

```mermaid
sequenceDiagram
    participant C as Codex
    participant O as OAuthService
    participant R as Redis
    C->>O: Yêu cầu cấp code sau khi admin đồng ý
    O->>O: Kiểm tra client, redirect URI, scope và challenge
    alt Hợp lệ
        O->>R: Lưu hash code và challenge trong 60 giây
        O-->>C: Trả code
        C->>O: Đổi code kèm verifier
        O->>R: Lấy và xóa code nguyên tử
        O->>O: Kiểm tra PKCE và client
        O-->>C: Trả danh tính và scope cho bước cấp token
    else Không hợp lệ
        O-->>C: Từ chối yêu cầu
    end
```

Chỉ gọi hàm cấp code sau khi xác thực admin hiện tại và có sự đồng ý. Mã dùng
một lần, được lưu bằng hash; verifier chỉ có ở Codex. Redis lỗi thì từ chối.
Client và redirect URI phải khớp cấu hình. Metadata sẽ được công bố khi các
endpoint cấp quyền và token đã sẵn sàng.
Endpoint authorize sau này phải yêu cầu `code_challenge_method=S256`.

## Cấu hình và kiểm chứng

`OAUTH_ISSUER`, `OAUTH_RESOURCE`, `OAUTH_CLIENT_ID` và `OAUTH_REDIRECT_URIS` cấu hình issuer,
client Codex và danh sách redirect URI chính xác. Khi chưa cấu hình, không cấp
code. Redis hiện có cần bật để sử dụng code. Không thêm package.

Chạy `npm run typecheck`, `npm test`, `npm run lint` và `npm run build` trong
`backend/`. Test tập trung vào PKCE, hạn, dùng lại code và client/redirect.

## Task 2 — đã triển khai cấp và thu hồi token

Access token OAuth ký RS256, hạn 15 phút, có audience MCP và scope. JWKS công
bố khóa công khai. Refresh token ngẫu nhiên chỉ lưu hash, xoay vòng mỗi lần
dùng và hết hạn tuyệt đối 15 ngày kể từ lúc cấp quyền. Dùng lại token đã xoay
sẽ thu hồi phiên. Mỗi lần refresh kiểm tra lại role admin trong PostgreSQL.

```mermaid
sequenceDiagram
    participant C as Codex
    participant O as OAuth
    participant R as Redis
    participant D as PostgreSQL
    C->>O: Đổi code và verifier
    O->>R: Tiêu thụ code đã kiểm tra
    alt Code hợp lệ và vẫn là admin
        O->>D: Lưu phiên và hash refresh token
        O-->>C: Access token và refresh token
        C->>O: Xin refresh token mới
        O->>D: Khóa phiên, kiểm tra role và xoay token
        O-->>C: Cặp token mới
    else Không hợp lệ
        O-->>C: Từ chối
    end
```

Các API token, revoke và JWKS chỉ dùng cấu hình OAuth đã bật. Trang consent
frontend cần được triển khai riêng. Khóa ký riêng được cấu hình bằng
`OAUTH_SIGNING_PRIVATE_KEY` và `OAUTH_KEY_ID`. Không dùng JWT_SECRET của web.
Migration chỉ được tạo trong repo, cần yêu cầu riêng để chạy trên database.
Reset mật khẩu thu hồi phiên OAuth trong cùng transaction. JWT đã cấp vẫn có
thể được MCP chấp nhận đến khi hết hạn nếu chỉ xác minh chữ ký. Đổi khóa ký hiện
tại sẽ làm token ký bằng khóa cũ không còn xác minh được bằng JWKS mới.

Endpoint `POST /oauth/token` và `POST /oauth/revoke` nhận form URL encoded.
`GET /oauth/jwks` công bố khóa công khai. Authorize và consent của backend
được mô tả ở Task 4. Test HTTP và chữ ký dùng dữ liệu giả lập.

## Task 3 đã duyệt — quyền API admin

MCP xác thực bằng client bí mật riêng khi đổi access token dành cho MCP qua
`POST /oauth/token` với grant token-exchange. Backend kiểm tra chữ ký, audience,
phiên và role hiện tại rồi cấp JWT dành cho API admin tối đa 5 phút. Scope được
giới hạn trong quyền đã cấp. API chỉ chấp nhận JWT ủy quyền ở route có khai báo
scope; JWT web giữ cơ chế hiện tại. Mỗi request ủy quyền kiểm tra lại phiên và
role trong PostgreSQL. Route upload, import, chỉnh giá và ví không cấp cho MCP.

```mermaid
sequenceDiagram
    participant M as MCP
    participant O as OAuth
    participant D as PostgreSQL
    participant A as API admin
    M->>O: Xác thực client và gửi token MCP
    O->>O: Kiểm tra chữ ký và audience
    O->>D: Kiểm tra phiên và role
    alt Phiên hợp lệ
        O-->>M: JWT giới hạn cho API admin
        M->>A: Gọi API kèm JWT ủy quyền
        A->>D: Kiểm tra lại phiên và role
        A->>A: Kiểm tra scope của route
        A-->>M: Kết quả hoặc từ chối
    else Không hợp lệ
        O-->>M: Từ chối
    end
```

`OAUTH_MCP_CLIENT_ID` và `OAUTH_MCP_CLIENT_SECRET` là thông tin client bí mật
riêng cho MCP. Secret dùng chuỗi base64url 32–128 ký tự, lưu trong secret manager.
Khi thiếu cặp này, token exchange bị từ chối. Audience API là issuer cộng
`/oauth/admin-api`. MCP HTTP dùng token exchange theo từng người dùng.
