# Nihongo MCP Server

## MCP tích hợp backend

Backend có MCP tại `/mcp` khi bật `MCP_ENABLED`. Xem
[hướng dẫn chuyển kết nối](../backend/src/module/mcp/README.md). Thư mục này giữ
server độc lập để tương thích cấu hình cũ. Backend chỉ hỗ trợ một OAuth resource
trong mỗi cấu hình hiện tại.

## OAuth Nihongo cho HTTP local

MCP xác minh access token do Nihongo cấp, kiểm tra audience, subject và scope.
Mỗi request tạo một bộ cấp JWT ủy quyền riêng, đổi token qua endpoint OAuth
bằng client bí mật của MCP. API admin nhận JWT gắn với người đã đồng ý.
Stdio tiếp tục hỗ trợ cấu hình tài khoản dịch vụ hoặc JWT hiện có.

```mermaid
sequenceDiagram
    actor U as Quản trị viên
    participant C as Codex
    participant M as MCP
    participant O as OAuth Nihongo
    participant A as API admin
    C->>O: Xin quyền qua trình duyệt
    U->>O: Đăng nhập và đồng ý
    O-->>C: Cấp token MCP
    C->>M: Gọi tool kèm token
    M->>M: Kiểm tra chữ ký và quyền
    alt Hợp lệ
        M->>O: Đổi token bằng client bí mật
        O-->>M: JWT ủy quyền
        M->>A: Gọi API với JWT ủy quyền
        A-->>M: Trả kết quả
        M-->>C: Trả kết quả tool
    else Không hợp lệ
        M-->>C: Từ chối
    end
```

HTTP dùng `NIHONGO_MCP_CLIENT_ID` và `NIHONGO_MCP_CLIENT_SECRET` khớp cấu hình
OAuth backend. `MCP_OIDC_ISSUER` là issuer Nihongo, `MCP_OIDC_JWKS_URL` trỏ
đến `/oauth/jwks`, `MCP_PUBLIC_URL` phải khớp audience và
`MCP_ALLOWED_SUBJECTS` liệt kê ID admin được phép. Giữ secret ở môi trường
server. Kiểm chứng bằng typecheck, build và smoke HTTP.

## Thiết kế và phạm vi đã duyệt

Server TypeScript chạy qua stdio hoặc Streamable HTTP để Codex gọi API Nihongo. Quiz, từ vựng và
ngữ pháp hỗ trợ đọc, tạo và cập nhật nội dung. Chợ chỉ đọc thống kê, sản phẩm,
đơn hàng và nhật ký. Giá, ảnh và file sách được quản lý trong giao diện admin.
MCP không kết nối PostgreSQL. Backend xác minh JWT và role admin cho mỗi request.

HTTP dùng OAuth Nihongo. MCP xác minh chữ ký, issuer, audience, thời hạn,
subject và scope rồi đổi token theo người dùng khi gọi API admin.
Scope `content:read`, `content:write`, `market:read` giới hạn tool theo từng token.
Stdio local vẫn hỗ trợ access token cố định hoặc tài khoản dịch vụ.

```mermaid
sequenceDiagram
    actor U as Người dùng
    participant C as Codex
    participant M as MCP Server
    participant A as Nihongo API
    participant D as PostgreSQL
    U->>C: Yêu cầu nội dung
    C->>M: Gọi tool với tham số
    M->>M: Kiểm tra tham số và gắn JWT
    M->>A: Gọi API admin
    alt JWT và dữ liệu hợp lệ
        A->>D: Đọc hoặc ghi theo nghiệp vụ
        D-->>A: Kết quả
        A-->>M: Trả dữ liệu
        M-->>C: Trả kết quả tool
    else API từ chối hoặc mất kết nối
        A-->>M: Lỗi khi có phản hồi
        M-->>C: Trả lỗi an toàn
    end
    C-->>U: Hiển thị kết quả
```



## Thành phần và cấu hình

`src/tools/` đăng ký tool và tham số theo từng nhóm. `services/` gọi API
với timeout. `security/` quản lý phiên đăng nhập Nihongo. `config/` kiểm tra
cấu hình. `server.ts` đăng ký tool, `index.ts` chạy stdio và
`transport/http.ts` chạy HTTP. Với cập nhật, truyền `expectedUpdatedAt` từ lần đọc gần nhất.
Mỗi request ghi là một thao tác API riêng, không có transaction xuyên nhiều tool.

Node.js 22 trở lên. Chạy `npm ci`, sao chép `.env.example` thành `.env` và
chạy `npm run build`. Giữ `.env` ở máy local hoặc dùng secret manager khi
deploy. Log khởi động ghi stderr.

## Kết nối Codex trên Windows

Thêm vào `~/.codex/config.toml` và khởi động lại Codex. Ví dụ dùng đường dẫn
thực tế của repo `D:\nihongo`.

```toml
[mcp_servers.nihongo]
command = "node"
args = ["--env-file=D:/nihongo/mcp-server/.env", "D:/nihongo/mcp-server/dist/index.js"]
```

Backend phải đang chạy. Để tự làm mới JWT, cấu hình
`NIHONGO_SERVICE_EMAIL`, `NIHONGO_SERVICE_PASSWORD` và `NIHONGO_AUTH_ORIGIN`.
Origin phải nằm trong danh sách frontend được backend cho phép. Dùng tài khoản
admin riêng cho MCP. Với stdio, có thể để trống cả ba và dùng
`NIHONGO_ACCESS_TOKEN` cố định. Token cố định hết hạn cần cập nhật và kết nối lại.

## HTTP local

Cấu hình `MCP_PUBLIC_URL` trùng `OAUTH_RESOURCE` của backend.
Dùng issuer Nihongo, JWKS tại `/oauth/jwks`, ID admin được phép và cặp
client bí mật MCP khớp backend. Không đưa secret vào Git.

```powershell
npm run build
node --env-file=.env dist/transport/http.js
```

Với callback cố định local, đăng ký URI chính xác trong `OAUTH_REDIRECT_URIS`
của backend. Có thể dùng `codex -c mcp_oauth_callback_port=8765 mcp login
nihongo-local --scopes content:read,content:write,market:read` khi server đã
được thêm vào Codex. Cổng phải khớp URI đã đăng ký.

## Deploy online

Dùng HTTPS cho issuer và MCP, lưu client secret trong secret manager. Cấu hình
reverse proxy chuyển tiếp đúng Host và hỗ trợ streaming HTTP. Đăng ký callback
thực tế của client và giới hạn danh sách subject được phép.

## Tool

Mỗi nội dung có tool `list_`, `get_`, `create_`, `update_`. Các tên nội dung gồm
`quiz`, `vocabulary_word`, `vocabulary_topic`, `vocabulary_stage`, `grammar_topic`,
`grammar_stage`, `grammar_point`, `grammar_section` và `grammar_question`.
Các tool con nhận ID của đối tượng cha. Ví dụ `create_grammar_stage` nhận
`topicId` và `data`. Quiz nhận toàn bộ `questions` hoặc `wordIds` trong một lần.

`update_quiz` thay toàn bộ nội dung được gửi. Đọc `get_quiz` trước, giữ ID câu
hỏi hiện có và truyền `expectedUpdatedAt` để tránh mất nội dung hoặc ghi đè.
Các cập nhật khác cũng cần `expectedUpdatedAt` trong `data`.

Chợ có `market_overview`, `market_list_products`, `market_get_product`,
`market_list_orders`, `market_get_order`, `market_audit_logs`. Chợ chỉ đọc.
Upload ảnh, file và chỉnh giá thực hiện trong admin.

## Kiểm chứng

Chạy `npm run typecheck`, `npm run build` và `npm run smoke`. Smoke chạy client
stdio và HTTP với API, JWKS giả lập để kiểm tra tool, scope, xác thực và refresh. Các thao
tác ghi thật cần JWT admin và backend đang chạy. Khi mất
phản hồi lúc ghi, đọc lại dữ liệu trước khi thử lại để tránh tạo trùng.
