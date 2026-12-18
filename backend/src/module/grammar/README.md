# Grammar API

## HTTP contract tests — added 2026-12-12

Cover bearer authentication, server-side filter/cursor forwarding, malformed UUID
rejection, published-topic not-found behavior, ordered lesson sections and the four
question subtype payload contract through an isolated Nest application. No live
database is used; repository concurrency/query-plan checks need an isolated database.

## Trạng thái hiện tại

Feature có chủ đề → chặng → mẫu ngữ pháp; bài lý thuyết gồm các section JSONB. Bốn dạng câu tập là `CHOOSE_PATTERN`, `REORDER_SENTENCE`, `DIALOGUE_GAP` và `REWRITE_SENTENCE`. API yêu cầu JWT. Tiến độ mastery/retry chỉ giữ trong phiên frontend; khi hoàn tất, Progress API chỉ lưu số lượt, số đúng và thời lượng tổng hợp, không lưu đáp án hay mastery.

| Endpoint                                                    | Chức năng                                                            |
| ----------------------------------------------------------- | -------------------------------------------------------------------- |
| `GET /grammar/topics?category=&level=&search=&cursor=`      | Liệt kê 30 topic đã publish mỗi trang, lọc server-side và trả cursor |
| `GET /grammar/topics/:slug`                                 | Trả topic, stages, points và số câu published theo loại              |
| `GET /grammar/topics/:slug/stages/:stageId/points/:pointId` | Trả metadata mẫu cùng sections lý thuyết theo thứ tự                 |
| `GET /grammar/topics/:slug/stages/:stageId/questions`       | Trả toàn bộ câu hỏi published của chặng cùng dữ liệu đáp án subtype  |

Danh sách dùng keyset cursor theo `order_index, id`; tìm kiếm theo tiêu đề/mô tả/category, lọc chính xác theo category và JLPT level được áp dụng trước limit. Mỗi response trả tối đa 30 topic, toàn bộ category distinct và `nextCursor`; cursor được ràng buộc với toàn bộ bộ lọc.

Search substring `ILIKE` được hỗ trợ bằng GIN trigram indexes trên title, description và category. Các index được tạo trong migration `20261211083105_pg_trgm_search_indexes`.

Không có API CRUD nội dung, ghi tiến độ hoặc API riêng lọc câu hỏi theo section. `grammar_questions.section_id` đã có trong schema để gắn câu vào phần; frontend hiện luyện tập qua endpoint câu hỏi của cả chặng.

## Cấu trúc module và thứ tự xử lý

```text
grammar.controller.ts  → Route, JWT guard, tham số và Swagger
grammar.service.ts     → Điều phối use case, kiểm tra tài nguyên, dựng response
grammar.repository.ts  → Truy vấn topic/chặng, point/section và câu hỏi
dto/                   → Response DTO cho bài lý thuyết
```

Các function trong controller, service và repository được gom theo nhóm: chủ đề/chặng, bài lý thuyết, bài tập. Repository chọn rõ field, sắp xếp ổn định; Service chuyển tài nguyên không tồn tại thành `NotFoundException`.

```mermaid
sequenceDiagram
    actor User as Người học
    participant FE as Frontend Grammar
    participant API as Grammar Controller
    participant Service as Grammar Service
    participant Repo as Grammar Repository
    participant DB as PostgreSQL
    User->>FE: Mở một chủ đề
    FE->>API: GET topic detail kèm JWT
    API->>Service: Lấy topic theo slug
    Service->>Repo: Tìm topic và stages
    Repo->>DB: Đọc topic, chặng, points và số câu
    DB-->>Repo: Dữ liệu theo thứ tự
    Repo-->>Service: Topic detail
    Service-->>API: Topic cùng stages/points
    API-->>FE: 200 topic detail
    User->>FE: Chọn mẫu ngữ pháp
    FE->>API: GET point lesson kèm JWT
    API->>Service: Truyền slug, stageId, pointId
    Service->>Repo: Kiểm tra point thuộc đúng đường dẫn
    Repo->>DB: Đọc point và sections JSONB
    DB-->>Repo: Metadata cùng sections theo thứ tự
    Repo-->>Service: Dữ liệu đã chọn field
    Service-->>API: Bài lý thuyết
    API-->>FE: 200 bài lý thuyết
```

## Schema và migration

Curriculum dùng `grammar_topics` → `grammar_stages` → `grammar_points`. Lý thuyết được lưu trong `grammar_point_sections` (`theory_content JSONB`) với các block `text`, `pattern`, `example`. Câu hỏi/đáp án tiếp tục nằm ở `grammar_questions`, `grammar_choice_options`, `grammar_reorder_items`, `grammar_rewrite_answers`; không nhúng bản sao câu hỏi vào JSONB.

Migration `20261208021822_grammar_curriculum` tạo curriculum/câu hỏi. Migration `20261210095244_grammar_lesson_sections` thêm bảng section và cột nullable `grammar_questions.section_id`; migration `20261211044450_grammar_topic_category` thêm category có index và gán nhãn hai topic demo. Cả ba migration đã áp dụng trên PostgreSQL local. Chưa có section nào, vì vậy câu hỏi hiện chưa gắn section; trang bài vẫn dùng pattern/explanation có sẵn trên point.

## Số câu ở tổng quan chặng

`GET /grammar/topics/:slug` trả `questionCount` và `questionTypeCounts` cho mỗi stage. Chỉ câu `published` được tính. Repository tổng hợp theo stage/type, không query từng stage riêng.

## Dữ liệu demo local

Script `npm run db:seed:grammar-demo` thêm dữ liệu N5 để xem qua API/UI: 2 chủ đề, 4 chặng, 4 mẫu ngữ pháp và 16 câu hỏi (đủ bốn loại hiện hỗ trợ). Script dùng ID cố định, upsert trong transaction và chỉ chạy khi được gọi thủ công; không chạy lúc khởi động hoặc qua migration. Reset riêng dữ liệu demo bằng `npm run db:seed:grammar-demo:reset`, xóa hai topic có slug `ngu-phap-n5-cau-co-ban` và `ngu-phap-n5-dong-tu-the` cùng dữ liệu con. Xem [script seed](../../../scripts/seed-grammar-demo.mjs).

## Kiểm chứng gần nhất

Backend `npm run typecheck`, `npm run lint` và `npm run build` đã đạt sau khi thêm API đọc bài. Chưa chạy test tự động hoặc HTTP có JWT. Lần thử khởi động local bị chặn vì backend bật Redis nhưng Windows không kết nối được Redis trong WSL qua `localhost:6379`; không thay đổi env.

## Admin nội dung học tập — 2026-12-15

Đã triển khai Quiz + Từ vựng + Ngữ pháp trong một đợt: frontend form/xem trước,
API admin kiểm tra role JWT, phân trang SELECT ID trước JOIN, transaction và
expectedUpdatedAt. Xem [báo cáo triển khai và review](../../../../docs/testing/ADMIN_LEARNING_REPORT.md).
Hai migration learning 20261214175736_absent_phil_sheldon và
20261214180602_tired_reptil mới được kiểm chứng trên PostgreSQL riêng, chưa áp
dụng database ứng dụng; cần migration và restart build mới trước khi sử dụng.
