# Feature Quiz

## Mục đích và hiện trạng

`/quiz` hiển thị quiz public/published hoặc thuộc người dùng bằng cursor pagination, tối đa 30 quiz mỗi request. Search và level filter chạy trên backend trước phân trang; frontend tải tiếp khi cuộn tới khoảng mục thứ 20 của mỗi lô. Không còn quiz hoặc câu hỏi demo trong frontend. Quiz từ vựng lấy danh sách từ; quiz tự soạn lấy nguyên bộ câu hỏi gồm đáp án đúng. Cả hai luồng tự chấm và giữ mastery/hàng ôn trong state tạm frontend; backend không nhận đáp án hay lưu tiến độ. Khi route đổi quiz ID, dữ liệu cũ bị ẩn và screen remount theo ID để khởi tạo session mới.

## Hai luồng bài tập đã triển khai

Cả hai đều là bài tập, nhưng logic được tách riêng trong cùng feature:

1. `vocabulary`: query danh sách từ của bộ được phép đọc; trong cùng một lượt, từng từ được hỏi dạng `Trắc nghiệm` (chọn nghĩa) hoặc `Tự luận` (nhập nghĩa tiếng Việt). Không có bước chọn chế độ cho cả bộ.
2. `custom`: câu hỏi do người soạn tạo trong database, mỗi câu có lựa chọn A/B/C/D và đáp án đúng; chỉ hỗ trợ trắc nghiệm. Backend trả cả bộ đã publish trong một response; frontend mới chấm và cập nhật mastery/retry tạm thời.

```text
src/app/quiz/
├── page.tsx                         # Danh sách, guard và menu chung
└── [quizId]/page.tsx                # Nạp quiz theo ID từ API

src/features/quiz/
├── components/
│   ├── quiz-list.tsx
│   ├── quiz-pagination.tsx
│   ├── vocabulary-multiple-choice.tsx
│   ├── vocabulary-free-response.tsx
│   └── custom-multiple-choice.tsx
├── quiz-mappers.ts                 # Chuyển metadata API thành model dùng trên UI
├── hooks/
│   ├── use-vocabulary-quiz.ts       # Đáp án, mastery, stage và hàng ôn từ
│   └── use-custom-quiz.ts           # Đáp án A–D, mastery, stage và hàng ôn câu hỏi
├── services/
│   ├── vocabulary-quiz.service.ts   # Quiz/từ vocabulary
│   └── custom-quiz.service.ts       # Quiz/câu custom từ database
├── types/
│   └── quiz.types.ts                # Kiểu quiz, question và options
└── screens/
    ├── quizzes.tsx
    ├── vocabulary-quiz.tsx
    ├── custom-quiz.tsx
    └── quiz-route.tsx               # Nạp metadata rồi điều phối screen theo quiz type
```

Không dùng chung hook hay component chứa nghiệp vụ giữa hai luồng. Các screen chỉ dùng lại kiểu khung và CSS toàn cục hiện có. Không thêm dependency.

```mermaid
sequenceDiagram
    actor User as Người học
    participant List as Danh sách Quiz
    participant Route as Route `/quiz/[quizId]`
    participant Vocab as Screen quiz từ vựng
    participant Custom as Screen quiz tự soạn
    participant API as Quiz APIs
    List->>API: GET /vocabulary/quizzes và GET /quizzes
    API-->>List: Metadata quiz public/published hoặc thuộc user
    User->>List: Chọn một quiz khả dụng
    List->>Route: Mở đường dẫn theo ID
    alt Quiz từ vựng
        Route->>Vocab: Render riêng luồng từ vựng
        Vocab->>API: GET /vocabulary/quizzes/{quizId}/words
        API-->>Vocab: Danh sách từ; không có tiến độ
        Vocab->>Vocab: Tạo câu hỏi và chia chặng từ ENV
        Vocab-->>User: Hiện trắc nghiệm hoặc ô tự luận theo câu
        User->>Vocab: Trả lời, kiểm tra và chuyển câu kế tiếp
    else Quiz tự soạn
        Route->>Custom: Render riêng luồng A–D
        Route->>API: GET /quizzes/{quizId}/questions
        API-->>Route: Cả bộ câu và đáp án đúng
        Route->>Custom: Render screen riêng cho quiz A–D
        Custom->>Custom: Chấm, tính mastery và xếp hàng ôn tạm
        Custom-->>User: Chọn A, B, C hoặc D
        User->>Custom: Kiểm tra và chuyển câu
    end
    Vocab-->>User: Hiện kết quả lượt làm
    Custom-->>User: Hiện kết quả lượt làm
```

## Hook và component

- `useVocabularyQuiz(words)`: quản lý câu hỏi, đáp án, điểm/trạng thái từng từ, hàng ôn và chặng trong component state. Dùng trong `VocabularyQuiz`; kết quả hoàn tất chỉ gửi thống kê tổng hợp qua feature `progress`.
- `useCustomQuiz(questions)`: quản lý lựa chọn A–D, kết quả từng câu, điểm và kết thúc/làm lại. Dùng trong `CustomQuiz`.
- `VocabularyMultipleChoice`, `VocabularyFreeResponse`, `CustomMultipleChoice`: nhận câu hiện tại và callback điều khiển từ hook của screen tương ứng. Đây là component riêng của feature, không phải component dùng chung giữa feature.
- Component dùng chung ngoài feature: không thêm.

## Dữ liệu và giới hạn

Quiz vocabulary lấy danh sách từ thật từ backend. `useVocabularyQuiz` giữ điểm từng từ (khởi tạo 50, đúng +15, sai lần đầu -20, sai tiếp -25; kẹp 0–100), trạng thái `LEARNING`/`MASTERED`, hàng đợi ôn và chặng trong React state. Sai tạo 2 lần ôn, sai liên tiếp tạo 3 lần; chặng mới mở khi đạt số từ thành thạo cấu hình; từ `LEARNING` các chặng trước vẫn nằm trong hàng ôn. Số câu ban đầu không giới hạn tổng lượt hỏi. Rời trang hoặc tải lại sẽ xóa tiến độ tạm. Câu trắc nghiệm và nhập nghĩa xen kẽ. Nếu bộ có ít nghĩa phân biệt, câu trắc nghiệm hiển thị số lựa chọn khả dụng.

Các biến frontend: `NEXT_PUBLIC_LEARNING_WORDS_PER_STAGE`, `NEXT_PUBLIC_LEARNING_MASTERY_THRESHOLD`, `NEXT_PUBLIC_LEARNING_MASTERED_WORDS_TO_ADVANCE`. Giá trị mẫu lần lượt là 10, 80, 10; thuật toán còn lại là hằng nội bộ trong `learning-policy.ts`.

Quiz custom từ API liệt kê quiz public/published hoặc thuộc user; câu hỏi trả về theo thứ tự `question_order, id`, kèm đáp án đúng. `useCustomQuiz` áp dụng cùng thuật toán điểm 50 ban đầu, +15 đúng, -20 lần sai đầu/-25 sai liên tiếp; ngưỡng mastery và stage ENV dùng chung với vocabulary. Sai xếp lại 2/3 lượt; câu MASTERED không còn xuất hiện. Frontend không gửi câu trả lời hoặc tiến độ lên backend. Dữ liệu quiz và câu hỏi chỉ lấy từ database.

## Kiểm chứng

Chạy typecheck, lint và build trong `frontend/`; mở danh sách quiz và quiz ID đã publish để xác nhận dữ liệu API. Fixture trong test chỉ phục vụ kiểm thử, không được ghép vào giao diện sản phẩm.

## Upload CSV — task giao diện được yêu cầu ngày 2026-12-07

Phạm vi: thêm form tạo quiz riêng và upload CSV tại `/quiz`, hướng dẫn format,
file mẫu tải xuống, phản hồi loading/error/success và làm mới danh sách.
Không sửa backend, auth hay dependency; chưa chạy migration thay người dùng.

```text
src/features/quiz/
├── components/quiz-upload-panel.tsx          # Thêm: form, hướng dẫn và kết quả
├── components/quiz-upload.module.css         # Thêm: CSS scoped, desktop/mobile
├── hooks/use-quiz-upload.ts                  # Thêm: tạo quiz rồi import, giữ ID khi lỗi
├── services/quiz-upload.service.ts           # Thêm: protected client được inject, FormData
├── schemas/quiz-upload.schema.ts             # Thêm: validate tên/file, response và mẫu CSV
└── screens/quizzes.tsx                      # Sửa: mở form, refresh danh sách sau thành công
public/templates/vocabulary.csv              # Thêm: mẫu UTF-8 BOM theo backend
test/quiz-upload.test.mjs                     # Thêm: adapter giả, format và lỗi
```

Không xóa file. Tái sử dụng Button từ `components/ui/button.tsx` (pending, disabled,
aria-busy); không thêm component dùng chung. QuizUploadPanel là component riêng
feature, disclosure bằng details/summary hỗ trợ bàn phím, label/describedby cho input,
role alert/status cho lỗi/kết quả. Trạng thái empty là chưa chọn file, không dùng dữ liệu demo.

Hook mới `useQuizUpload(onUploaded)` giữ phase, quizId, error và result. Submit nhận
title và File; dùng AbortController và cleanup khi unmount, chặn submit đồng thời bằng
ref. Sau khi tạo quiz đã có ID, import lỗi giữ ID và khóa tên để retry không tạo quiz
thứ hai. Không tự retry lỗi mạng; UI cung cấp link kiểm tra quiz và nhắc tránh import trùng.
Không lưu token/file ở storage. Callback chỉ refresh danh sách, không gửi lại file.

Contract: POST /vocabulary/quizzes `{title}` trả 201 private/draft;
POST /vocabulary/quizzes/{id}/import multipart field file, trả `{quizId,importedCount}`.
Dùng protected Axios client hiện có; không set Content-Type multipart thủ công.
CSV header cố định `word,reading,meaning,example,level`, 1 MiB, 500 từ/file;
word/reading/meaning bắt buộc, example/level cho trống. Backend là nơi validate CSV cuối cùng.

```mermaid
sequenceDiagram
    actor User as Người dùng
    participant Panel as Form upload Quiz
    participant Hook as useQuizUpload
    participant API as Backend
    User->>Panel: Nhập tên, tải mẫu và chọn CSV
    Panel->>Hook: Submit tên và File
    Hook->>Hook: Kiểm tra tên, đuôi và kích thước file
    opt Chưa có quizId từ lần thử trước
        Hook->>API: POST tạo quiz private/draft kèm JWT
        API-->>Hook: ID quiz mới
        Hook->>Hook: Giữ quizId trong state
    end
    Hook->>API: POST FormData import CSV vào quiz
    alt Import thành công
        API-->>Hook: Số từ đã lưu
        Hook-->>Panel: Thành công, link bắt đầu học
        Panel->>API: Tải lại danh sách quiz
    else CSV lỗi hoặc mất kết nối
        API-->>Hook: Lỗi an toàn hoặc chưa xác nhận kết quả
        Hook-->>Panel: Thông báo, giữ ID để kiểm tra và thử lại
    end
```

Kiểm chứng: typecheck, lint, Node test runner và Next production build; kiểm tra
desktop/mobile, format hiển thị/tải mẫu, validation và trạng thái API. Browser dùng
dữ liệu giả khi backend/migration chưa sẵn sàng; không coi đó là kiểm chứng DB thật.

### Kết quả kiểm chứng giao diện upload

- 7/7 test upload mới đạt; lint riêng các file Quiz thay đổi đạt.
- Browser headless với API giả: desktop 1440×1100, mobile 390×844, không tràn ngang
  hoặc lỗi JavaScript; file mẫu download khớp ví dụ; chặn xlsx; retry sau 400 và
  lỗi mạng dùng cùng quizId, không tạo quiz lặp; thành công refresh danh sách.
- Toàn frontend: 29/30 test đạt. Test auth có sẵn ở HEAD vẫn kỳ vọng timeout
  70 giây, khác source hiện có (register 30 giây, password reset 130 giây).
- Typecheck/lint/build toàn dự án bị lỗi có sẵn trong vocabulary-practice-path.tsx:
  topictopicNttame chưa khai báo (topicName không được dùng). Build đã compile
  thành công phần giao diện trước khi dừng ở typecheck. Chưa sửa ngoài feature Quiz.
- Chưa kiểm chứng upload với backend/database thật. Backend cần áp dụng migration
  user_vocabulary_quiz_upload trước khi dùng API mới. Không tự chạy migration.

### Lõi điểm dùng chung với trò chơi chặng — 2026-12-07

`learning-policy.ts` giữ public exports cũ và gọi lõi `features/learning/`:
score/status, tạo lựa chọn và cấu hình ENV không đổi. Hai hook Quiz dùng chung
retryCount (2/3 lượt) với Games; quy tắc chia chặng của Quiz vẫn giữ riêng,
Games dùng toàn bộ từ chặng từ database. Không thêm API ghi tiến độ hoặc dependency.
Kiểm chứng lõi chung nằm tại `test/stage-games.test.mjs`; lỗi auth timeout cũ
vẫn được ghi nhận riêng. Lỗi render vocabulary-practice-path đã được sửa ở task sau
upload; typecheck/lint/build hiện đạt.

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
