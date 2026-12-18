# Redis — Redis client cho backend

## Checkout idempotency — đã triển khai

Redis giữ key theo user + UUID idempotency key trong 5 phút bằng `SET NX PX`.
Checkout thành công giữ key đến hết TTL; lỗi trước transaction hoặc rollback đã xác định giải phóng key bằng Lua
compare-token. Không lưu key hoặc response đơn trong PostgreSQL/Redis để khôi phục.
Request trùng trong TTL nhận 409. Redis không khả dụng thì checkout fail closed.
Số dư vẫn được trừ bằng conditional `UPDATE ... WHERE balance_vnd >= amount
RETURNING` trong transaction cùng đơn, kho và ledger.

API `acquireLock`/`extendLock`/`releaseLock` dùng thao tác nguyên tử; không dùng `exists()` rồi
`set()` vì hai request có thể cùng vượt qua check. Khi Redis tắt hoặc lỗi, checkout
bị từ chối an toàn thay vì bỏ qua chống lặp.

### Nhóm hàm trong `RedisService`

- Lệnh key/value cơ bản: `set`, `get`, `delete`, `exists`.
- Thao tác một lần và bộ đếm TTL: `consumeOnce`, `incrementWithExpiry`.
- Vòng đời khóa có token: `acquireLock`, `extendLock`, `releaseLock`.
- Đóng kết nối khi ứng dụng shutdown: `onApplicationShutdown`.

Các nhóm mô tả cách dùng; `RedisService` vẫn chỉ là adapter hạ tầng, không chứa
quy tắc riêng của Market hay Auth.

**Trạng thái: đã triển khai trong `RedisService`; không thêm dependency.**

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

`RedisService` cung cấp `set(key, value, ttlSeconds?)`, `get(key)`, `delete(key)`, `exists(key)`, `consumeOnce(key, ttlMilliseconds)`, `incrementWithExpiry(key, ttlMilliseconds)`, `acquireLock(key, token, ttlMilliseconds)`, `extendLock(key, token, ttlMilliseconds)` và `releaseLock(key, token)`. Lock dùng `SET NX PX`; extend/release dùng Lua compare-token, tránh request cũ thay đổi khóa mới. Giá trị lưu dạng chuỗi; `exists` trả boolean. Module nghiệp vụ inject service từ `RedisModule`.

Auth có thêm `consumeOnce(key, ttlMilliseconds)`: lệnh `SET NX PX` nguyên tử trả `true` đúng một lần; TTL dương tính bằng thời gian token còn hiệu lực. Dùng để blacklist jti sau khi OTP hợp lệ, không lưu secret/token thô.

Auth gọi `consumeOnce` riêng cho `jti` và fingerprint SHA-256 của secret OTP đã xác minh, cả hai với TTL còn lại của verification token. Redis chỉ lưu fingerprint, không lưu secret thô. Mỗi key được đặt nguyên tử bằng `SET NX PX`; nếu Redis lỗi, luồng xác minh dừng an toàn.

Reset mật khẩu dùng `incrementWithExpiry` để tăng số lần OTP sai bằng Lua `INCR` nguyên tử và đặt TTL ở lần đầu. TTL bằng thời gian còn lại của verification token; không lưu OTP hoặc secret vào Redis.

```typescript
await this.redis.set('sample:key', JSON.stringify({ value: 'hello' }));
const value = await this.redis.get('sample:key');
const present = await this.redis.exists('sample:key');
await this.redis.delete('sample:key');
```

Dùng package `redis` (node-redis) làm client vì backend chưa có client Redis; không thêm dependency Nest wrapper. Kiểm chứng dự kiến: typecheck, test, lint, format check và build. Kiểm tra Redis thật cần bật service và cấu hình môi trường riêng.
