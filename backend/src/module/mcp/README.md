# MCP Nihongo trong backend

MCP Streamable HTTP phục vụ tại `/mcp` khi bật `MCP_ENABLED`. Tool gọi service quản trị qua dependency injection. Quiz, từ vựng và ngữ pháp hỗ trợ đọc, tạo, cập nhật. Chợ chỉ đọc thống kê, sản phẩm, đơn và nhật ký. Upload, chỉnh giá, ví và nhập CSV tiếp tục qua giao diện admin.

## Luồng xác thực

```mermaid
sequenceDiagram
    actor U as Quản trị viên
    participant C as Codex
    participant O as OAuth Nihongo
    participant M as MCP trong NestJS
    participant S as Service quản trị
    participant D as PostgreSQL
    C->>O: Xin quyền qua trình duyệt
    U->>O: Đăng nhập và đồng ý
    O-->>C: Cấp token cho MCP
    C->>M: Gọi tool kèm token
    M->>M: Xác minh chữ ký, audience và hạn
    M->>D: Kiểm tra phiên và role admin hiện tại
    alt Phiên và scope hợp lệ
        M->>S: Gọi nghiệp vụ với tham số đã kiểm tra
        S->>D: Đọc hoặc ghi
        D-->>S: Trả kết quả
        S-->>M: Trả dữ liệu
        M-->>C: Trả kết quả tool
    else Không hợp lệ
        M-->>C: Từ chối truy cập
    end
```

Codex giữ refresh token và làm mới qua OAuth. MCP kiểm tra scope của từng tool. Không cần client secret để đổi JWT nội bộ. OAuth web và API REST giữ hợp đồng hiện tại.

## Cấu trúc

- `nihongo-mcp.module.ts` cấu hình transport và OAuth.
- `mcp-tools.module.ts` đăng ký các nhóm tool qua module nghiệp vụ.
- `quiz.tools.ts`, `vocabulary.tools.ts`, `grammar.tools.ts`, `market.tools.ts` khai báo tool theo nhóm.
- `*.schemas.ts` mô tả tham số MCP. `validate-mcp-input.ts` kiểm tra DTO admin hiện có trước khi gọi service.
- `OAuthMcpAccessService` xác minh JWT và phiên qua repository OAuth.

Tên 42 tool được giữ theo MCP cũ. Tool cập nhật yêu cầu `expectedUpdatedAt` trong `data`. Tham số phân trang nằm trực tiếp trong arguments. Tham số cha như `topicId`, `stageId` nằm cùng cấp với `id` hoặc `data`.

## Cấu hình và chuyển kết nối

Đặt `MCP_ENABLED=true` và `OAUTH_RESOURCE` bằng chính xác `OAUTH_ISSUER/mcp`. Dùng issuer HTTPS khi triển khai online. Giữ khóa ký, client ID, trang consent và danh sách redirect URI trong cấu hình OAuth hiện có. Không cần `OAUTH_MCP_CLIENT_SECRET` cho MCP tích hợp. Cấu hình này vẫn có thể cần cho MCP cũ.

Ví dụ local khi issuer là `http://127.0.0.1:3000` thì resource là `http://127.0.0.1:3000/mcp`. Khởi động lại backend sau khi đổi cấu hình. Host của endpoint phải khớp host trong resource. Reverse proxy online cần chuyển tiếp Host đúng.

Thêm endpoint mới vào Codex bằng `codex mcp add` với URL trên và client ID OAuth đã đăng ký. Khi đăng nhập, đăng ký chính xác callback Codex yêu cầu trong `OAUTH_REDIRECT_URIS`. Đăng nhập lại để nhận token có audience mới.

Backend hiện chỉ cấu hình một OAuth resource. Đổi resource sẽ khiến MCP HTTP cũ không thể tiếp tục đổi hoặc làm mới token qua backend này. Chuyển kết nối sau khi kiểm chứng endpoint mới. Thư mục `mcp-server/` được giữ để tham khảo và phục hồi cấu hình cũ.

## Kiểm chứng

Trong `backend/` chạy `npm run typecheck`, `npm run test`, `npm run lint` và `npm run build`. Test MCP dùng client và dữ liệu giả lập để kiểm tra đăng ký tool, scope, JWT và metadata. Việc đăng nhập Codex qua trình duyệt cần OAuth, Redis và PostgreSQL hoạt động.
