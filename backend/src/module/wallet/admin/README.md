# Tra cứu ví cho admin

Được duyệt 2026-12-14. Controller → Service → Repository, JWT AuthGuard và
RolesGuard `@Roles('admin')`. GET `/admin/wallet/{wallets,transactions,top-ups}`.
Chỉ đọc; không chỉnh số dư, duyệt nạp hoặc hoàn tiền. Query page/pageSize/search
và status/type có whitelist; chọn ID trước trong subquery, join user sau, count
cùng filter. Select rõ field, không trả credential. Kiểm chứng typecheck/test/lint/
build và test HTTP 401/403/admin/filter/phân trang.
