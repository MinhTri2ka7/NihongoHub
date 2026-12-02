# Feature Quiz

## Mục đích và hiện trạng

`/quiz` chỉ hiển thị quiz từ vựng và quiz tự soạn đã publish từ API, có tìm kiếm, lọc và phân trang 5 mục. Không còn quiz hoặc câu hỏi demo trong frontend. Metadata vocabulary chứa `levels[]` để quiz pha nhiều level được hiển thị/lọc đúng. Quiz từ vựng lấy danh sách từ; quiz tự soạn lấy nguyên bộ câu hỏi gồm đáp án đúng. Cả hai luồng tự chấm và giữ mastery/hàng ôn trong state tạm frontend; backend không nhận đáp án hay lưu tiến độ. Khi route đổi quiz ID, dữ liệu cũ bị ẩn và screen remount theo ID để khởi tạo session mới.

## Hai luồng bài tập đã triển khai

Cả hai đều là bài tập, nhưng logic được tách riêng trong cùng feature:

1. `vocabulary`: query danh sách từ của bộ đã publish; trong cùng một lượt, từng từ được hỏi dạng `Trắc nghiệm` (chọn nghĩa) hoặc `Tự luận` (nhập nghĩa tiếng Việt). Không có bước chọn chế độ cho cả bộ.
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
    API-->>List: Metadata quiz đã publish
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

- `useVocabularyQuiz(words)`: quản lý câu hỏi, đáp án, điểm/trạng thái từng từ, hàng ôn và chặng trong component state; không persist hoặc gọi API ghi. Dùng trong `VocabularyQuiz`.
- `useCustomQuiz(questions)`: quản lý lựa chọn A–D, kết quả từng câu, điểm và kết thúc/làm lại. Dùng trong `CustomQuiz`.
- `VocabularyMultipleChoice`, `VocabularyFreeResponse`, `CustomMultipleChoice`: nhận câu hiện tại và callback điều khiển từ hook của screen tương ứng. Đây là component riêng của feature, không phải component dùng chung giữa feature.
- Component dùng chung ngoài feature: không thêm.

## Dữ liệu và giới hạn

Quiz vocabulary lấy danh sách từ thật từ backend. `useVocabularyQuiz` giữ điểm từng từ (khởi tạo 50, đúng +15, sai lần đầu -20, sai tiếp -25; kẹp 0–100), trạng thái `LEARNING`/`MASTERED`, hàng đợi ôn và chặng trong React state. Sai tạo 2 lần ôn, sai liên tiếp tạo 3 lần; chặng mới mở khi đạt số từ thành thạo cấu hình; từ `LEARNING` các chặng trước vẫn nằm trong hàng ôn. Số câu ban đầu không giới hạn tổng lượt hỏi. Rời trang hoặc tải lại sẽ xóa tiến độ tạm. Câu trắc nghiệm và nhập nghĩa xen kẽ. Nếu bộ có ít nghĩa phân biệt, câu trắc nghiệm hiển thị số lựa chọn khả dụng.

Các biến frontend: `NEXT_PUBLIC_LEARNING_WORDS_PER_STAGE`, `NEXT_PUBLIC_LEARNING_MASTERY_THRESHOLD`, `NEXT_PUBLIC_LEARNING_MASTERED_WORDS_TO_ADVANCE`. Giá trị mẫu lần lượt là 10, 80, 10; thuật toán còn lại là hằng nội bộ trong `learning-policy.ts`.

Quiz custom từ API chỉ liệt kê quiz published; câu hỏi trả về theo thứ tự `question_order, id`, kèm đáp án đúng. `useCustomQuiz` áp dụng cùng thuật toán điểm 50 ban đầu, +15 đúng, -20 lần sai đầu/-25 sai liên tiếp; ngưỡng mastery và stage ENV dùng chung với vocabulary. Sai xếp lại 2/3 lượt; câu MASTERED không còn xuất hiện. Frontend không gửi câu trả lời hoặc tiến độ lên backend. Dữ liệu quiz và câu hỏi chỉ lấy từ database.

## Kiểm chứng

Chạy typecheck, lint và build trong `frontend/`; mở danh sách quiz và quiz ID đã publish để xác nhận dữ liệu API. Fixture trong test chỉ phục vụ kiểm thử, không được ghép vào giao diện sản phẩm.
