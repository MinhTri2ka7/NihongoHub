# SePay payment adapter

## Đề xuất kiến trúc — chưa triển khai

Thư mục này chỉ chuyển đổi giao thức SePay thành sự kiện thanh toán nội bộ. Nó
xác thực raw-body HMAC-SHA256 và timestamp, kiểm tra payload có cấu trúc, rồi trả
event chuẩn hóa cho Wallet module. Adapter không truy vấn database, không cộng ví,
không tra top-up, không chứa quy tắc số tiền hay trạng thái nghiệp vụ.

Wallet module tiếp tục sở hữu `POST /wallet/webhooks/sepay`, top-up, khớp mã/số tiền,
idempotency event trong PostgreSQL, cộng ví và ghi ledger trong transaction.
`infrastructure/database/schema/` sở hữu schema; Redis checkout idempotency thuộc
luồng Market, không thay thế unique constraint hoặc điều kiện số dư tại PostgreSQL.

```mermaid
sequenceDiagram
    participant Sepay as SePay
    participant Controller as Wallet controller
    participant Adapter as SePay adapter
    participant Wallet as Wallet service
    participant DB as PostgreSQL
    Sepay->>Controller: POST webhook + raw body + signature/timestamp
    Controller->>Adapter: Xác minh chữ ký và chuẩn hóa event
    alt Secret thiếu, chữ ký sai hoặc timestamp hết hạn
        Adapter-->>Controller: Lỗi xác thực; không chuyển event
        Controller-->>Sepay: 503 hoặc 401, không ghi ví
    else Event hợp lệ
        Adapter-->>Controller: Transfer event đã xác minh
        Controller->>Wallet: Xử lý top-up theo event
        Wallet->>DB: Dedupe event, kiểm tra mã/tài khoản/số tiền
        alt Giao dịch đúng và chưa xử lý
            Wallet->>DB: Ghi top-up PAID + tăng số dư + ledger trong transaction
            DB-->>Wallet: Commit
            Wallet-->>Controller: Đã nhận hoặc event trùng
            Controller-->>Sepay: HTTP 200 { success: true }
        else Mismatch hoặc lỗi DB
            Wallet-->>Controller: REVIEW_REQUIRED hoặc lỗi
            Controller-->>Sepay: Ack mismatch an toàn hoặc lỗi để retry
        end
    end
```

Files dự kiến: `sepay.module.ts`, `sepay-webhook.service.ts`, `sepay-webhook.dto.ts`
hoặc event type nội bộ; import module từ Wallet. Không thêm dependency.

**Trạng thái: chờ duyệt task trước khi tạo source code.**
