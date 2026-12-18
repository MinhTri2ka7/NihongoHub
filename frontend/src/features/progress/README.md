# Feature Progress

## Phạm vi

Feature ghi nhận thống kê tổng hợp cho các phiên học hoàn tất và cung cấp dữ
liệu Dashboard. Chỉ lưu loại hoạt động, thời lượng, lượt trả lời, lượt đúng và
thời điểm hoàn tất. Không lưu câu trả lời, mastery, review queue hoặc trạng thái
mở chặng. Client chấm như trước; số liệu do client báo chỉ phục vụ thống kê.

## Cấu trúc

- `schemas/progress.schema.ts`: kiểm tra response API bằng Zod.
- `services/progress.service.ts`: ghi phiên và tải overview qua protected API.
- `hooks/use-learning-session.ts`: đo thời lượng trong phiên, gửi khi hoàn tất,
  giữ khóa idempotency khi retry và tạo khóa mới khi bắt đầu luyện lại.
- `components/progress-save-status.tsx`: trạng thái đang lưu/đã lưu cho màn kết quả; khi lỗi thì không hiện thông báo trên giao diện.

Dashboard hiện không gọi `GET /progress/overview` và không render thống kê. API
overview vẫn sẵn sàng để dùng lại khi UI thống kê được khôi phục. Các màn Vocabulary
Games, Vocabulary Quiz, Custom Quiz và Grammar gửi `POST /progress/sessions` khi
đạt màn hoàn tất.

```mermaid
sequenceDiagram
    actor U as Người học
    participant UI as Màn học
    participant H as Progress hook
    participant API as Backend Progress API
    U->>UI: Hoàn tất phiên
    UI->>H: Gửi bộ đếm tổng hợp và thời lượng
    H->>API: POST /progress/sessions với session ID
    alt Lưu thành công
        API-->>H: Đã ghi hoặc đã ghi trước đó
        H-->>UI: Hiện trạng thái đã lưu
    else Mất kết nối
        API-->>H: Lỗi an toàn
        H-->>UI: Không hiện thông báo lỗi
    end
```
