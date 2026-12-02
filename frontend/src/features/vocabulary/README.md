# Feature Từ vựng

## Thiết kế đã duyệt

Tạo trang riêng `/vocabulary`, tách khỏi dashboard. Trang có tiêu đề ở góc trái, form tìm kiếm, bộ lọc Tất cả/N5/N4/Đang học và danh sách chủ đề từ vựng dạng hàng. Giao diện theo biến màu, font và button sẵn có của frontend.

Trạng thái: hai màn `/vocabulary` và `/vocabulary/[topicId]` đã kết nối API backend. Mỗi request tải tối đa 20 chủ đề/chặng theo cursor; cuộn gần cuối tự tải tiếp. Tìm kiếm/lọc chạy ở client trên những chủ đề đã tải. Loading ban đầu dùng `BrandLoadingState`; tải trang sau hiện spinner gọn, lỗi giữ dữ liệu đã có và có nút thử lại. Stage lấy trực tiếp từ API, không tự tạo stage.

## Thiết kế trang chọn chặng — đã duyệt

Trang `/vocabulary/[topicId]` dùng hero nền than rộng bằng danh sách chặng bên dưới, thu gọn typography/min-height/hình minh họa. Hero có level/chủ đề, mô tả, chữ Nhật trang trí và số từ đã thuộc; không hiển thị phần trăm. Bên dưới là danh sách chặng luyện tập tối đa 10 từ, nhấn rõ chặng đang mở và làm mờ chặng khóa. Copy dùng “chặng luyện tập”, không gọi chặng là bài học. Giữ màu cam/than, góc bo và typography hiện có; bố cục xếp dọc ở mobile.

- `screens/vocabulary-topic.tsx` tải topic theo slug và trình bày hero cùng tiến độ.
- `components/vocabulary-practice-path.tsx` hiển thị stage API trực tiếp bằng số từ.
- `schemas/vocabulary.schema.ts` kiểm tra response và là nguồn kiểu API duy nhất bằng `z.infer`; `vocabulary.types.ts` re-export các kiểu đó, chỉ giữ riêng filter UI.
- Sửa `styles/globals.css` và README thiết kế; không thêm custom hook, state, component dùng chung hoặc dependency.

## Kết nối API backend — đã duyệt

Hai màn Vocabulary lấy dữ liệu thật qua Bearer JWT:

| Màn hình | Request | Nội dung |
| --- | --- | --- |
| `/vocabulary` | `GET /vocabulary/topics?cursor=...` | Tối đa 20 chủ đề mỗi trang, `isEnrolled`, `currentStage` và cursor tiếp theo |
| `/vocabulary/[topicId]` | `GET /vocabulary/topics/:slug?cursor=...` | Metadata chủ đề và page `stages` tối đa 20 mục theo `stageNumber` |
| Đăng ký chủ đề | `POST /vocabulary/topics/:slug/enrollment` | Lưu đăng ký bằng JWT; trả trạng thái và chặng hiện tại |

Frontend dùng protected Axios client hiện có để giữ cùng access token, refresh, hủy phiên và cấu hình API. Response được kiểm tra bằng Zod. Không dùng TanStack Query vì chưa có trong dependency; các hook feature-local dùng `useEffect`, `useState`, AbortController và hàm retry. Loading ban đầu giống nhau trên server/client; request chỉ chạy sau mount trong browser đã đăng nhập.

- `useVocabularyTopics()` trả `topics`, `hasMore`, `loading`, `error`, `retry`, `loadMore`, `loadingMore`, `loadMoreError`, `retryLoadMore`; nối trang theo cursor, ngăn request đồng thời và hủy request trang kế khi unmount hoặc tải lại trang đầu.
- `useVocabularyTopic(slug)` trả topic cùng `stages.items`, `stages.hasMore`, `loadMoreStages`, `loadingMore`, `loadMoreError`, `retryLoadMore`; khi tải thêm chỉ nối chặng mới, giữ metadata topic.
- `useEnrollVocabularyTopic(slug)` trả `enroll()`, `pending`, `error`; hủy request khi unmount, được dùng riêng trong mỗi dòng chủ đề. Khi API xác nhận enrollment, dòng đó điều hướng đến `/vocabulary/:slug`; backend mở `currentStage.stageNumber = 1` cho đăng ký mới.
- `VocabularyRequestState` là component nội bộ dùng ở cả hai màn, nhận trạng thái, thông báo, biến thể loading và callback thử lại; loading ủy quyền cho component chung `src/components/shared/brand-loading-state.tsx`, còn lỗi có semantics accessibility và nút thử lại request.
- `VocabularyLoadMore` là component feature-local dùng `IntersectionObserver` với vùng đệm 280px để tự tải trang kế; có nút dự phòng, trạng thái chờ `role=status`, lỗi `role=alert` và nút thử lại.
- Search/filter giữ local state và áp dụng trên danh sách thật. Link tiêu đề chủ đề dùng `slug`; nút đăng ký/tiếp tục là sibling độc lập, không lồng button vào link cả dòng.
- `vocabulary.data.ts` bị xóa. Không giữ topic, số từ, level, stage, glyph hoặc ví dụ giả; card minh họa chỉ suy ra chữ đầu từ tên chủ đề API.
- Chặng hiển thị trực tiếp từ backend với `stageNumber`; thứ tự từ trong chặng lưu ở `word_order`. Không tự dựng chặng từ `wordCount`.
- Error có retry; topic slug trả 404 hiển thị trạng thái không tìm thấy cùng đường quay lại danh sách. Danh sách không có chủ đề và bộ lọc không có kết quả có thông điệp riêng. Nếu response sai schema, thông báo chỉ nêu tối đa ba đường dẫn field từ Zod, không hiển thị giá trị phản hồi.
- Không thêm dependency hoặc trạng thái global; endpoint và migration enrollment thuộc phần backend đã triển khai.

```mermaid
sequenceDiagram
    actor User as Người học
    participant Route as Route Vocabulary
    participant Hook as Custom hook
    participant Service as Vocabulary service
    participant Auth as Axios client có JWT
    participant API as Backend Vocabulary
    participant DB as PostgreSQL
    User->>Route: Mở danh sách hoặc một chủ đề
    Route->>Hook: Tải dữ liệu sau khi mount
    Hook->>Service: Gọi endpoint tương ứng
    Service->>Auth: Gửi GET với signal
    Auth->>API: Gắn Bearer JWT và xử lý refresh session
    API->>DB: Đọc dữ liệu chủ đề/chặng theo user
    DB-->>API: Dữ liệu theo thứ tự hiển thị
    API-->>Auth: DTO chủ đề
    Auth-->>Service: Axios response hoặc lỗi
    Service->>Service: Parse DTO bằng Zod
    Service-->>Hook: Trả data hoặc reject lỗi
    Hook-->>Route: Cập nhật loading/data/error
    Route-->>User: Hiển thị nội dung hoặc thử lại
```

## Phạm vi và dữ liệu

- `src/app/vocabulary/page.tsx` chịu trách nhiệm route và guard đăng nhập.
- `src/app/vocabulary/[topicId]/page.tsx` giữ route động và guard; trang tải chủ đề theo slug qua API.
- `screens/vocabulary.tsx` điều phối state tìm kiếm/bộ lọc và ghép danh sách chủ đề.
- `screens/vocabulary-topic.tsx` trình bày phần mở đầu chủ đề, tiến độ và danh sách chặng luyện tập.
- `components/` chứa form tìm kiếm, bộ lọc, danh sách chủ đề và lộ trình chặng nội bộ feature.
- Menu dùng chung nhiều trang nằm ở `src/components/layout/learning-header.tsx`.
- Chủ đề, level, số từ, mức đã thuộc, tiêu đề chặng và trạng thái đến từ API; ngưỡng đã thuộc do backend tính với `mastery_level >= 4`.
- Tìm kiếm theo tên/mô tả và lọc theo level/trạng thái đã học trên dữ liệu API; không có nội dung chủ đề demo.
- Chưa có màn làm bài hoặc API tải từ của chặng; Task này chỉ kết nối hai màn đọc chủ đề/lộ trình.

```text
src/features/vocabulary/
├── README.md
├── vocabulary.types.ts
├── schemas/
│   └── vocabulary.schema.ts
├── hooks/
│   ├── use-enroll-vocabulary-topic.ts
│   ├── use-vocabulary-topics.ts
│   └── use-vocabulary-topic.ts
├── services/
│   └── vocabulary.service.ts
├── screens/
│   ├── vocabulary.tsx
│   └── vocabulary-topic.tsx
└── components/
    ├── vocabulary-search.tsx
    ├── vocabulary-filters.tsx
    ├── vocabulary-topic-list.tsx
    ├── vocabulary-practice-path.tsx
    ├── vocabulary-load-more.tsx
    └── vocabulary-request-state.tsx
```

## State, hook và component

- State cục bộ: `query` và `filter` (`all`, `N5`, `N4`, `studying`) nằm trong `Vocabulary`.
- `useVocabularyTopics()` và `useVocabularyTopic(slug)` quản lý request, abort khi unmount/thay slug và retry; không ghi dữ liệu vào global store.
- Hai hook nối trang bằng `nextCursor`, khử mục trùng theo ID; lỗi tải thêm giữ dữ liệu đã có. Chặng dùng response detail để lấy metadata chủ đề cùng page stages.
- `useEnrollVocabularyTopic(slug)` điều phối mutation đăng ký, trạng thái pending/error và hủy request khi row unmount.
- `VocabularyRequestState` là component feature-local dùng chung hai màn, hỗ trợ loading có thương hiệu, lỗi/thử lại và thông báo screen reader.
- Mỗi trang Vocabulary có file riêng, tên file không thêm hậu tố `screen`. Không thêm Zustand state hoặc dependency. Không có component shared ngoài feature mới.
- Component nội bộ của feature không được đưa vào `src/components/`.

| Component | Props | Hành vi |
| --- | --- | --- |
| `VocabularySearch` | `query`, `onQueryChange`, `onSearch` | Form tìm kiếm controlled, label hỗ trợ screen reader |
| `VocabularyFilters` | `value`, `onChange` | Lọc Tất cả/N5/N4/Đang học, báo lựa chọn qua `aria-pressed` |
| `VocabularyTopicList` | `topics`, `onEnrolled` | Hiện dữ liệu API, progress khi có từ; thay nhãn rỗng bằng CTA đăng ký hoặc nút tiếp tục nếu đã đăng ký |
| `VocabularyPracticePath` | `topicName`, `stages` | Hiện stage API theo `stageNumber`, level/status; có trạng thái rỗng và stage chưa có từ |
| `VocabularyLoadMore` | `hasMore`, `loading`, `error`, `onLoadMore`, `onRetry`, `label` | Tự tải gần cuối viewport, nút dự phòng, trạng thái tải/lỗi có accessibility |
| `VocabularyRequestState` | trạng thái loading/error, biến thể và retry | Logo loading có nút tải lại trang hoặc lỗi có retry, semantics `status`/`alert` |

## Luồng

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant Route as Route `/vocabulary`
    participant Guard as Guard đăng nhập
    participant Page as Trang từ vựng
    participant TopicPage as Lộ trình chủ đề
    User->>Route: Mở trang từ dashboard hoặc URL
    Route->>Guard: Kiểm tra phiên đăng nhập
    alt Đã đăng nhập
        Guard-->>Route: Cho render trang
        Route->>Page: Tải GET /vocabulary/topics bằng JWT
        Page-->>User: Hiển thị dữ liệu API hoặc trạng thái tải/lỗi/rỗng
        User->>Page: Nhập từ khóa hoặc chọn bộ lọc
        Page->>Page: Lọc danh sách tại trình duyệt
        Page-->>User: Hiển thị số từ đã thuộc trên mỗi bộ
        User->>Page: Chọn một chủ đề
        Page->>TopicPage: Mở `/vocabulary/:topicId`
        TopicPage-->>User: Hiển thị các chặng luyện tập từ API
        TopicPage-->>User: Hiển thị số từ đã thuộc/tổng số từ
        User->>Page: Nhấn Đăng ký học ở một chủ đề chưa đăng ký
        Page->>Page: POST enrollment với JWT
        Page->>TopicPage: Điều hướng sau khi backend xác nhận, chặng 1 đang mở
    else Chưa đăng nhập
        Guard-->>User: Chuyển đến `/login`
    end
```

## Kiểm chứng

Kiểm tra `npm run typecheck` và `npm run lint`; frontend dùng endpoint enrollment backend, trạng thái pending/error có trong từng dòng. Trang chủ đề đang mở chặng 1 sau đăng ký; nội dung từ trong chặng chưa có API nên màn học từ thực tế chưa được triển khai.
