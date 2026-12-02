# Redis — Redis client cho backend

## Trạng thái

Thiết kế đã được duyệt: backend dùng Redis chạy cục bộ trong WSL 2 để lưu/đọc key-value. Module hạ tầng export `RedisService` để module nghiệp vụ gọi qua DI. Dịch vụ kết nối khi backend khởi động và đóng client khi shutdown. Không có API HTTP hoặc ghi dữ liệu nghiệp vụ trực tiếp trong hạ tầng.

## Luồng kết nối và thao tác

```mermaid
sequenceDiagram
    participant Feature as Module nghiệp vụ
    participant Service as RedisService
    participant Client as Redis client
    participant Redis as Redis WSL 2
    Feature->>Service: Gọi set/get/delete/exists
    Service->>Client: Thực hiện lệnh Redis
    Client->>Redis: Gửi lệnh qua host/port cấu hình
    alt Redis phản hồi
        Redis-->>Client: Kết quả lệnh
        Client-->>Service: Giá trị hoặc trạng thái
        Service-->>Feature: Trả kết quả
    else Mất kết nối hoặc timeout
        Client-->>Service: Báo lỗi
        Service-->>Feature: Chuyển lỗi kết nối an toàn
    end
```

## Cấu hình và interface

`REDIS_ENABLED`, `REDIS_HOST`, `REDIS_PORT` và `REDIS_PASSWORD` được đọc tại `envConfig`; mặc định dùng `localhost:6379`, tắt kết nối theo mặc định. Khi bật, `RedisModule` tạo client, kết nối lúc khởi động và đóng khi ứng dụng shutdown. Không log URL, mật khẩu hay lỗi thô.

`RedisService` cung cấp `set(key, value, ttlSeconds?)`, `get(key)`, `delete(key)` và `exists(key)`. Giá trị lưu dạng chuỗi; `exists` trả boolean. Module nghiệp vụ inject service từ `RedisModule`. Ví dụ:

Auth có thêm `consumeOnce(key, ttlMilliseconds)`: lệnh `SET NX PX` nguyên tử trả `true` đúng một lần; TTL dương tính bằng thời gian token còn hiệu lực. Dùng để blacklist jti sau khi OTP hợp lệ, không lưu secret/token thô.

```typescript
await this.redis.set('sample:key', JSON.stringify({ value: 'hello' }));
const value = await this.redis.get('sample:key');
const present = await this.redis.exists('sample:key');
await this.redis.delete('sample:key');
```

Dùng package `redis` (node-redis) làm client vì backend chưa có client Redis; không thêm dependency Nest wrapper. Kiểm chứng dự kiến: typecheck, test, lint, format check và build. Kiểm tra Redis thật cần bật service và cấu hình môi trường riêng.
