# Feature Từ vựng

## Thiết kế đã duyệt

Tạo trang riêng `/vocabulary`, tách khỏi dashboard. Trang có tiêu đề ở góc trái, form tìm kiếm, bộ lọc Tất cả/N5/N4/Đang học và danh sách chủ đề từ vựng dạng hàng. Giao diện theo biến màu, font và button sẵn có của frontend.

Trạng thái: hai màn `/vocabulary` và `/vocabulary/[topicId]` đã kết nối API backend. Mỗi request tải tối đa 30 chủ đề/chặng theo cursor; frontend bắt đầu tải trang kế khi cuộn tới khoảng mục thứ 20 của lô. Tìm kiếm và lọc chủ đề được áp dụng trên backend trước phân trang. Loading ban đầu dùng `BrandLoadingState`; tải trang sau hiện spinner gọn, lỗi giữ dữ liệu đã có và có nút thử lại. Stage lấy trực tiếp từ API, không tự tạo stage.

## Thiết kế trang chọn chặng — đã duyệt

Trang `/vocabulary/[topicId]` dùng hero nền than, level/chủ đề, mô tả và số từ đã thuộc từ database. Danh sách chặng không giới hạn 10 từ. Sau đăng ký, chặng có từ có link luyện tự do 5 hoạt động; không giả lập lưu/mở khóa từ kết quả chơi. Copy dùng “chặng luyện tập”; giữ màu cam/than, góc bo và bố cục dọc ở mobile.

- `screens/vocabulary-topic.tsx` tải topic theo slug và trình bày hero cùng tiến độ.
- `components/vocabulary-practice-path.tsx` hiển thị stage API trực tiếp bằng số từ.
- `schemas/vocabulary.schema.ts` kiểm tra response và là nguồn kiểu API duy nhất bằng `z.infer`; `vocabulary.types.ts` re-export các kiểu đó, chỉ giữ riêng filter UI.
- Sửa `styles/globals.css` và README thiết kế; không thêm custom hook, state, component dùng chung hoặc dependency.

## Kết nối API backend — đã duyệt

Hai màn Vocabulary lấy dữ liệu thật qua Bearer JWT:

| Màn hình                | Request                                                   | Nội dung                                                                                                    |
| ----------------------- | --------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| `/vocabulary`           | `GET /vocabulary/topics?search=...&filter=...&cursor=...` | Tối đa 30 chủ đề mỗi trang, filter `all`/level/`studying`, `isEnrolled`, `currentStage` và cursor tiếp theo |
| `/vocabulary/[topicId]` | `GET /vocabulary/topics/:slug?cursor=...`                 | Metadata chủ đề và page `stages` tối đa 30 mục theo `stageNumber`                                           |
| Đăng ký chủ đề          | `POST /vocabulary/topics/:slug/enrollment`                | Lưu đăng ký bằng JWT; trả trạng thái và chặng hiện tại                                                      |

Frontend dùng protected Axios client hiện có để giữ cùng access token, refresh, hủy phiên và cấu hình API. Response được kiểm tra bằng Zod. Không dùng TanStack Query vì chưa có trong dependency; các hook feature-local dùng `useEffect`, `useState`, AbortController và hàm retry. Loading ban đầu giống nhau trên server/client; request chỉ chạy sau mount trong browser đã đăng nhập.

- `useVocabularyTopics()` trả `topics`, `hasMore`, `loading`, `error`, `retry`, `loadMore`, `loadingMore`, `loadMoreError`, `retryLoadMore`; nối trang theo cursor, ngăn request đồng thời và hủy request trang kế khi unmount hoặc tải lại trang đầu.
- `useVocabularyTopic(slug)` trả topic cùng `stages.items`, `stages.hasMore`, `loadMoreStages`, `loadingMore`, `loadMoreError`, `retryLoadMore`; khi tải thêm chỉ nối chặng mới, giữ metadata topic.
- `useEnrollVocabularyTopic(slug)` trả `enroll()`, `pending`, `error`; hủy request khi unmount, được dùng riêng trong mỗi dòng chủ đề. Khi API xác nhận enrollment, dòng đó điều hướng đến `/vocabulary/:slug`; backend mở `currentStage.stageNumber = 1` cho đăng ký mới.
- `VocabularyRequestState` là component nội bộ dùng ở cả hai màn, nhận trạng thái, thông báo, biến thể loading và callback thử lại; loading ủy quyền cho component chung `src/components/shared/brand-loading-state.tsx`, còn lỗi có semantics accessibility và nút thử lại request.
- `VocabularyLoadMore` là component feature-local dùng `IntersectionObserver` với vùng đệm 280px để tự tải trang kế; có nút dự phòng, trạng thái chờ `role=status`, lỗi `role=alert` và nút thử lại.
- Search/filter giữ local state và áp dụng trên các chủ đề đã tải. Bộ lọc “Đang học” dùng `isEnrolled`, không suy ra từ số từ đã thuộc; link tiêu đề chủ đề dùng `slug`; nút đăng ký/tiếp tục là sibling độc lập, không lồng button vào link cả dòng.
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
- Màn làm bài nằm trong feature `vocabulary-games`, đọc toàn bộ từ chặng qua API; xem [thiết kế và kiểm chứng](../vocabulary-games/README.md). Tiến độ chơi trong phiên chưa ghi vào tiến độ tài khoản ở hero.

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

| Component                | Props                                                           | Hành vi                                                                                                |
| ------------------------ | --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `VocabularySearch`       | `query`, `onQueryChange`, `onSearch`                            | Form tìm kiếm controlled, label hỗ trợ screen reader                                                   |
| `VocabularyFilters`      | `value`, `onChange`                                             | Lọc Tất cả/N5/N4/Đang học, báo lựa chọn qua `aria-pressed`                                             |
| `VocabularyTopicList`    | `topics`, `onEnrolled`                                          | Hiện dữ liệu API, progress khi có từ; thay nhãn rỗng bằng CTA đăng ký hoặc nút tiếp tục nếu đã đăng ký |
| `VocabularyPracticePath` | `topicName`, `stages`                                           | Hiện stage API theo `stageNumber`, level/status; có trạng thái rỗng và stage chưa có từ                |
| `VocabularyLoadMore`     | `hasMore`, `loading`, `error`, `onLoadMore`, `onRetry`, `label` | Tự tải gần cuối viewport, nút dự phòng, trạng thái tải/lỗi có accessibility                            |
| `VocabularyRequestState` | trạng thái loading/error, biến thể và retry                     | Logo loading có nút tải lại trang hoặc lỗi có retry, semantics `status`/`alert`                        |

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

Kiểm tra `npm run typecheck`, `npm run lint`, `npm test` và `npm run build`; frontend dùng endpoint enrollment backend và link vào màn 5 trò ở các chặng có từ. Test game/service nằm tại `test/stage-games.test.mjs`; browser kiểm tra desktop/mobile và các trạng thái lỗi/rỗng.

## Sửa lỗi render trang chặng — 2026-12-07

Phạm vi: một dòng trong components/vocabulary-practice-path.tsx và README này.
Không thêm/xóa file ứng dụng, dependency, hook hay component dùng chung. Component
nhận topicName từ VocabularyTopic; aria-label dùng đúng prop đó thay biến chưa khai báo.
Mục tiêu: chủ đề có chặng không rơi vào global error boundary; giữ nguyên API/dữ liệu.

```mermaid
sequenceDiagram
    actor User as Người học
    participant Screen as VocabularyTopic
    participant Path as VocabularyPracticePath
    User->>Screen: Mở chủ đề
    Screen->>Path: Truyền topicName và stages từ API
    alt Có chặng
        Path-->>User: Danh sách chặng với nhãn đúng tên chủ đề
    else Danh sách rỗng
        Path-->>User: Thông báo chưa có chặng
    end
```

Đã tái hiện ReferenceError topictopicNttame trên browser với API giả trước sửa.
Kiểm chứng dự kiến: typecheck, lint, build, browser desktop/mobile với có/rỗng chặng.

Kết quả: đã sửa đúng prop topicName; tái kiểm tra browser desktop/mobile với có
chặng, rỗng chặng và danh sách chủ đề đều đạt, không còn ReferenceError. Typecheck,
lint và production build đạt; 2/2 test Vocabulary đạt. Đọc PostgreSQL thật qua
VocabularyService và parse bằng schema frontend: 5 chủ đề, 10 chặng đều hợp lệ,
không thay đổi dữ liệu. Browser QA dùng API giả; kiểm chứng DB là kiểm tra service/schema,
không dùng token hoặc phiên đăng nhập thật.

## Bài tập trong chặng — triển khai được duyệt 2026-12-07

Chặng dùng toàn bộ từ đã gán, không chia lại thành nhóm 10. Backend chỉ trả dữ liệu
qua GET /vocabulary/topics/:slug/stages/:stageId/words, kiểm tra JWT và cặp slug/ID.
Kho public được gắn qua lesson_words; kho CSV cá nhân không đổi. Bỏ cột level trùng
lặp và FK tổng hợp trong lesson_words, dùng FK theo ID, word_order > 0 và unique
thứ tự trong chặng. Không thêm bảng trò chơi, không lưu câu hỏi/đáp án của user.

Frontend dựng 5 trò cố định bằng config: chọn nghĩa, nghe chọn, ghép nối, kéo vào
nghĩa và tìm cặp trí nhớ. Cùng danh sách từ cho toàn bộ trò; nhóm 5 cặp trên màn hình
chỉ để dễ chơi, không tạo chặng mới. Dùng chung lõi điểm/ôn sai với Quiz, threshold
theo ENV; progress trong phiên, không ghi user_lesson_progress hay user_word_progress.
Các chặng có từ được mở để luyện tự do sau khi đăng ký chủ đề; không dùng trạng thái
khóa cũ như bằng chứng một tiến độ bền vững chưa có API ghi. Khi rời trang sẽ mất lượt.

```mermaid
sequenceDiagram
    actor User as Người học
    participant UI as Trang bài tập chặng
    participant API as Vocabulary API
    participant DB as PostgreSQL
    User->>UI: Mở chặng có từ
    UI->>API: GET từ theo slug và stageId kèm JWT
    API->>DB: Kiểm tra chặng và đọc lesson_words theo thứ tự
    alt Có chặng đúng chủ đề
        DB-->>API: Metadata và toàn bộ từ public đã gán
        API-->>UI: stageId, title, wordCount, items
        UI->>UI: Dựng 5 trò, chấm và xếp ôn lại từ sai
        UI-->>User: Phản hồi và tổng kết trong phiên
    else ID không hợp lệ hoặc không có chặng
        API-->>UI: 400 hoặc 404 an toàn
    end
```

File backend sửa: lesson-words schema, DTO topic, repository/service/controller,
relations tương ứng và migration. Frontend thêm feature vocabulary-games (README,
screen, game components, hook tải data, hook phiên học, speech hook, model/service/schema
và CSS module); route app/vocabulary/[topicId]/stages/[stageId]. Sửa link ở danh sách
chặng, bỏ giới hạn Zod max(10); thêm core chung features/learning dùng lại từ Quiz.
Không thêm dependency, không đổi auth hoặc CSV. Kiểm tra typecheck/test/lint/build,
PostgreSQL transaction rollback và browser chơi đủ 5 trò, thiếu audio, mobile/keyboard.

## Tối giản nội dung UI — 2026-12-07

Đã duyệt chỉnh trực tiếp nội dung hiển thị theo yêu cầu người dùng. Phạm vi và sơ đồ tại [Frontend README](../../../README.md): bỏ chữ trang trí/mô tả lặp, giữ dữ liệu thật, hướng dẫn cần thiết, trạng thái/lỗi và hành động; không đổi logic, API, DB, hook hoặc dependency. Kiểm chứng typecheck/lint/test/build và browser desktop/mobile trong cùng task.

## Redesign xanh biển sáng — 2026-12-07

Thiết kế được người dùng yêu cầu: sky-blue sáng, rounded/tactile controls, sidebar desktop và tab mobile; linh vật chó original trong public/images/mascot-dog.png. Auth có lại mô tả tự nhiên, các trang trong giữ ít chữ và đầy đủ dữ liệu/trạng thái. Phạm vi/sơ đồ/kiểm chứng ở mục Redesign của Frontend README. Thay quy ước trắng/than/đỏ cam cũ bằng styles/learning-theme.css và CSS module tương ứng; không đổi API, DB, scoring, request hoặc auth. Mascot (Next Image) và LearningIcon (SVG) là UI thuần qua props, không có hook/side effect mới.

## Nâng cấp chiều sâu giao diện — 2026-12-08

Tiếp tục yêu cầu trực tiếp của người dùng: thẻ chủ đề hai cột, màu phụ theo tile,
đường chặng uốn nhẹ (mobile thẳng), preview icon 5 trò, cảnh chó xanh/cloud/bệ
đảo bằng LearningScene dùng Mascot hiện có. Shared component chỉ nhận compact và
preload, aria-hidden, không hook/state/dependency hoặc API mới. Auth giữ copy tự
nhiên, navigation và màn chơi dùng cùng bề mặt/nút nổi. Trạng thái và dữ liệu
hiện có giữ nguyên; thiết kế và kiểm chứng ở Frontend README, mục Nâng cấp chiều sâu.

## Căn đều thẻ chủ đề — 2026-12-08

Sửa riêng styles/learning-theme.css: list item và article chia sẻ ba hàng bằng
CSS subgrid (thông tin, tiến độ, hành động); icon/copy căn đầu, nút căn đầu hàng
hành động. Các thẻ cùng hàng có tiến độ/nút ngang nhau kể cả khác enrollment,
tên dài, thiếu từ hoặc xuất hiện lỗi đăng ký. Giữ đầy đủ nội dung, không cố định
chiều cao text hoặc cắt tên. Không đổi component/hook/API/dependency.
Browser đạt 4 viewport 1440/1024/768/390px, 18 so sánh cặp trước/sau lỗi inline,
không chồng chữ, tràn ngang hoặc lỗi JavaScript.
