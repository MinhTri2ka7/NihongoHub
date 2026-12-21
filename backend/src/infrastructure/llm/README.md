# LLM Cloudflare Workers AI

Hạ tầng cung cấp `LlmService.generateText()` để module nghiệp vụ gửi hội thoại đến
Cloudflare Workers AI. Model mặc định là `@cf/deepseek-ai/deepseek-v4.1-flash-1214`.
Task này chỉ cung cấp kết nối, chưa có route HTTP, upload tài liệu hay lưu database.

```mermaid
sequenceDiagram
  participant F as Feature backend
  participant L as LlmService
  participant C as Cloudflare Workers AI
  F->>L: Gửi messages
  L->>L: Kiểm tra cấu hình và đầu vào
  alt Kết nối thành công
    L->>C: POST ai/run/model
    C-->>L: Văn bản kết quả
    L-->>F: Trả text
  else Cấu hình hoặc dịch vụ lỗi
    L-->>F: ServiceUnavailableException
  end
```

## Cấu hình

Đọc qua `envConfig.llm`. `CLOUDFLARE_AI_ENABLED=false` mặc định; khi bật cần
`CLOUDFLARE_ACCOUNT_ID` và `CLOUDFLARE_AI_API_TOKEN` có quyền Workers AI. Có thể
đặt `CLOUDFLARE_AI_MODEL` và `CLOUDFLARE_AI_TIMEOUT_MS` (mặc định 60000).
Token chỉ đặt trong `.env.local` hoặc secret manager. Model 1214 cần Workers Paid
hoặc prepaid AI Gateway credits và có chi phí theo token.

## Sử dụng

Import `LlmModule` vào module nghiệp vụ, inject `LlmService`, gọi
`generateText([{ role: 'user', content: '...' }])` để nhận chuỗi văn bản. Có thể
truyền `maxTokens` và `reasoningEffort` trong options. Không log prompt hoặc token.
Truyền thêm `signal` để hủy yêu cầu từ bên gọi. Timeout vẫn áp dụng độc lập.
Tùy chọn `jsonSchema` gửi JSON Schema qua `response_format`; kết quả đối tượng
được chuyển thành chuỗi JSON cho bên gọi kiểm tra.
Lỗi mạng, timeout và phản hồi không hợp lệ trả 503. Không tự gọi model lúc khởi động.
`LlmFailure` cung cấp lý do đã phân loại và HTTP status nếu Cloudflare trả lỗi.
Module gọi quyết định ghi log cùng request ID. Không đưa body lỗi upstream vào log.

Kiểm tra bằng `npm run typecheck` và `npx vitest run test/src/infrastructure/llm`.
Test dùng fetch giả, không phát sinh phí Cloudflare. API tham khảo
[Workers AI REST](https://developers.cloudflare.com/workers-ai/get-started/rest-api/).
