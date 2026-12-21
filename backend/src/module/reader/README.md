# Giải thích văn bản khi đọc sách

## Phạm vi đã duyệt

`POST /reader/explain` nhận đoạn tiếng Nhật người học chọn và trả bản dịch tiếng
Việt, giải thích ngữ pháp và ví dụ. API yêu cầu access JWT. Không lưu văn bản,
không tải PDF và không ghi prompt vào log. Nội dung gửi Cloudflare Workers AI
qua `LlmService` hiện có.

Reader dùng mức suy luận `low`, tối đa 1536 token, tối đa 3 ý ngữ pháp ngắn và
1 ví dụ để giảm thời gian chờ.

Reader gửi JSON Schema có mô tả từng trường qua `response_format` đến LLM.
Cloudflare có thể trả đối tượng JSON hoặc chuỗi JSON; LLM chuẩn hóa thành chuỗi
để Reader kiểm tra cấu trúc trước khi trả API. Kết quả không hợp lệ vẫn trả 503.
Khả năng thực thi schema phụ thuộc model và phản hồi Cloudflare.

Khi người học đóng bảng AI hoặc rời trang, frontend hủy request. Nếu kết nối
HTTP bị ngắt trước khi trả kết quả, API hủy yêu cầu đang chờ tới Cloudflare.
Cloudflare có thể đã xử lý và tính phí phần công việc trước khi nhận tín hiệu hủy.

Lỗi được ghi tại Reader với `request_id`, `reason`, `duration_ms` và
`upstream_status` nếu có. Các lý do gồm `llm_disabled`,
`upstream_http_error`, `timeout`, `network_error`, `invalid_upstream_response`,
`invalid_ai_json` và `cancelled`. Reader lưu từng lỗi dưới dạng JSONL vào
`REQUEST_LOG_DIR/reader-errors-YYYY-MM-DD.jsonl` theo ngày UTC, mặc định là
`logs/` tương đối với thư mục chạy backend. Mỗi dòng có `timestamp`, `event`,
`request_id`, `reason`, `duration_ms` và `upstream_status` nếu có. Không cần
CloudWatch. Không ghi văn bản, kết quả AI hay thông tin xác thực. Lỗi ghi file
được báo ở console và không làm thay đổi phản hồi API. API tiếp tục trả 503 chung.

```mermaid
sequenceDiagram
    participant F as Frontend
    participant R as Reader
    participant L as LLM
    participant C as Cloudflare
    F->>R: Gửi văn bản
    R->>L: Gọi AI
    L->>C: Gửi yêu cầu
    C-->>L: Trả kết quả hoặc lỗi
    L-->>R: Trả kết quả hoặc lý do lỗi đã phân loại
    alt Lỗi dịch vụ hoặc JSON
        R->>R: Ghi lý do cùng request_id
        R-->>F: Trả 503
    else Hợp lệ
        R-->>F: Trả giải thích
    end
```

## Hợp đồng

Body `{ "text": "私は学生です。" }` với 1–4000 ký tự không rỗng. Kết quả
`{ "translation": "Tôi là học sinh.", "grammar": ["は đánh dấu chủ đề."],
"examples": [{ "japanese": "私は先生です。", "translation": "Tôi là giáo viên." }] }`.
Reader không đếm lượt qua Redis. JWT sai trả 401, dữ liệu sai 400, dịch vụ AI lỗi 503.

```mermaid
sequenceDiagram
    actor U as Người học
    participant F as Frontend
    participant A as Reader API
    participant L as Cloudflare AI
    U->>F: Bấm Hỏi AI cho đoạn đã chọn
    F->>A: Gửi JWT và văn bản
    A->>A: Kiểm tra JWT và dữ liệu
    alt Hợp lệ
        A->>L: Yêu cầu dịch, giải thích và ví dụ
        L-->>A: Trả JSON
        A->>A: Kiểm tra kết quả
        A-->>F: Trả nội dung hoặc lỗi dịch vụ
    else JWT hoặc dữ liệu sai
        A-->>F: Trả lỗi xác thực hoặc validation
    end
    F-->>U: Hiển thị kết quả hoặc lỗi
```

## Kiểm chứng

Chạy typecheck, lint, format:check và test module Reader. Test dùng LLM giả,
không phát sinh phí. Cần cấu hình Cloudflare AI để dùng thật.
