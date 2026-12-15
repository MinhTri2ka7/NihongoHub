# Trò chơi trong chặng từ vựng

Triển khai được duyệt: một chặng chứa toàn bộ từ được quản trị gán qua
`lesson_words`, không giới hạn 10 từ. Frontend đăng ký năm trò bằng `activities`
trong `stage-games.ts`: chọn nghĩa, nghe chọn, ghép nối, kéo vào nghĩa, trí nhớ.
Không thêm dependency. Dữ liệu CSV cá nhân và Quiz không đổi.

## Sửa lỗi sau review — được duyệt 2026-12-07

Một task sửa ba lỗi ở ChoiceGame, không đổi backend/DB hoặc dependency.
Sửa `stage-games.ts`: thêm `createGameChoices(words, word, mode, random?)`,
loại nghĩa nhiễu của từ đồng âm ở mode nghe (chuẩn hóa NFKC/hiragana), khử trùng,
xáo trộn distractor và vị trí đáp án. `ChoiceGame` lưu options trong state, chỉ
tạo khi bắt đầu/chuyển lượt để thứ tự không đổi khi feedback/voice cập nhật.
Sửa `hooks/use-japanese-speech.ts`: thêm `stop()` trả về, vô hiệu callback utterance
cũ trước cancel, reset speaking/error; cleanup hủy giọng khi unmount. ChoiceGame
gọi stop khi chuyển câu hoặc bỏ qua bài nghe. Không thêm hook/shared component mới.
Trường hợp chỉ còn một lựa chọn hiển thị thiếu đáp án nhiễu, không tạo lựa chọn mơ hồ.
Test thêm trong `test/stage-games.test.mjs` và browser diagnostic: đồng âm cả kana
khác cách viết, vị trí đáp án, thứ tự ổn định khi render lại, hủy âm thanh/callback
cũ khi chuyển câu/bỏ qua/unmount. Tiêu chí: không còn ba lỗi review; typecheck,
lint, test, build và browser đủ 5 trò đạt (báo riêng lỗi auth cũ nếu vẫn có).

```mermaid
sequenceDiagram
    actor U as Người học
    participant G as ChoiceGame
    participant M as Tạo lựa chọn
    participant S as useJapaneseSpeech
    participant B as SpeechSynthesis
    G->>M: Từ hiện tại, toàn bộ từ, mode
    M->>M: Loại nghĩa đồng âm nếu nghe, xáo trộn
    M-->>G: Options lưu cho một lượt
    U->>G: Phát cách đọc
    G->>S: play(reading)
    S->>B: Phát utterance mới
    alt Chuyển câu hoặc bỏ qua
        U->>G: Tiếp tục hoặc bỏ qua
        G->>S: stop()
        S->>B: Hủy utterance cũ
        G->>M: Tạo options cho lượt kế nếu có
    else Lỗi phát
        B-->>S: Báo lỗi
        S-->>G: Lỗi an toàn, cho thử lại/bỏ qua
    end
```

Kết quả bản sửa review: 12/12 test stage/core và Vocabulary đạt, gồm 3 test mới;
typecheck/lint/build đạt. Toàn frontend 39/40 đạt, còn lỗi timeout register có sẵn
(30000 khác 70000 ms). Browser API/voice giả lập: 6 kiểm tra hồi quy review đạt
(đồng âm, options ổn định, cancel khi chuyển câu, callback cũ/replay, lỗi/skip,
unmount) và 11 kiểm tra toàn bộ 5 trò/mobile đạt. Không thay backend hoặc database.

Nguồn âm thanh: `window.speechSynthesis.getVoices()` của trình duyệt/thiết bị;
chọn giọng đầu tiên có lang ja/ja-JP, đọc trường reading bằng
SpeechSynthesisUtterance, lang ja-JP, rate 0.85. Không cố định nhà cung cấp hoặc
tên giọng; kết quả phụ thuộc danh sách của trình duyệt. Edge headless trên máy
kiểm thử hiện liệt kê Ayumi, Haruka, Ichiro, Sayaka của Microsoft (localService=true),
Ayumi đầu tiên. Đây không phải xác nhận giọng của mọi phiên trình duyệt người dùng.

Theo yêu cầu âm lượng: hook đặt tường minh `speech.volume = 1` (100%, mức tối đa
của SpeechSynthesisUtterance), giữ rate 0.85. Luồng sơ đồ SpeechSynthesis trên
giữ nguyên, chỉ thêm tham số volume khi phát. API vốn mặc định volume 1, nên thay
đổi này không bảo đảm to hơn trước; âm lượng thực còn phụ thuộc trình duyệt,
Windows và loa. Chỉ sửa hook này và README, không thêm hook/component/dependency.
Kiểm chứng bằng typecheck và lint file hook.

```mermaid
sequenceDiagram
    actor U as Người học
    participant S as StageGames
    participant H as useStageWords
    participant A as Vocabulary API
    participant B as Trình duyệt
    U->>S: Mở chặng
    S->>H: slug và stageId
    H->>A: GET từ với protected Axios và AbortSignal
    alt Có dữ liệu hợp lệ
        A-->>H: stageId, title, wordCount, items
        H-->>S: Toàn bộ từ
        loop Năm hoạt động và ôn từ yếu
            U->>S: Trả lời hoặc ghép cặp
            S->>S: Chấm bằng lõi word-mastery, xếp ôn 2/3 lượt
            opt Nghe chọn
                S->>B: Phát giọng ja-JP
                B-->>U: Âm thanh hoặc thông báo không hỗ trợ
            end
            S-->>U: Phản hồi và điểm phiên
        end
    else Lỗi hoặc rỗng
        A-->>H: Lỗi an toàn hoặc items rỗng
        H-->>U: Thử lại hoặc quay về chủ đề
    end
```

File thêm: `stage-games.ts` (catalogue, schema, request factory),
`hooks/use-stage-words.ts` (tải và retry, abort khi unmount),
`hooks/use-japanese-speech.ts` (voiceschanged, phát/hủy giọng Nhật),
`hooks/use-stage-session.ts` (điểm, kết quả hoạt động, ôn sai trong phiên),
`components/choice-game.tsx` (chọn/nghe/kéo với nút thay thế bàn phím),
`components/pair-game.tsx` (ghép nối/trí nhớ, nhóm 5 cặp hiển thị),
`screens/stage-games.tsx` và `stage-games.module.css` (desktop sidebar/mobile strip).
Route mới nằm ở `app/vocabulary/[topicId]/stages/[stageId]/page.tsx` với DashboardGuard.
Sửa VocabularyPracticePath để mở luyện tự do các chặng có từ sau đăng ký.
Component mới chỉ dùng nội bộ feature, không có shared UI mới.

Hook phiên nhận danh sách từ, trả answer, progress, reviewQueue, completeActivity;
mastery/hàng ôn không persist. Khi hoàn tất chặng, feature progress gửi thống kê
tổng hợp lượt trả lời/đúng và thời lượng; không gửi từng đáp án. Mọi trò duyệt hết danh sách, lượt sai cần ôn lại
2 lần (3 khi sai liên tiếp); cuối chặng ôn thêm tới ngưỡng mastery từ learningPolicy.
Điểm dùng chung với Quiz: bắt đầu 50, đúng +15, sai -20/-25, giới hạn 0–100.
Không giọng Nhật thì có nút bỏ qua hoạt động nghe, tổng kết ghi rõ đã bỏ qua.
Trí nhớ/ghép nối xử lý nghĩa trùng như đáp án tương đương.
Nút và phản hồi có accessible labels/live regions; kéo thả có click thay thế.

Kiểm chứng: Node test cho scoring, queue, response/count >10; typecheck, lint,
build; browser desktop/mobile, từng trò, retry, audio fallback, lỗi/rỗng và
PostgreSQL đọc toàn bộ từ đúng chặng. Chưa có API lưu hoàn thành/mở khóa, rời trang
sẽ mất phiên; UI phải nói rõ giới hạn này, không báo đã lưu.

## Kết quả kiểm chứng 2026-12-07

- Typecheck, lint và production build đạt. 7 test mới của stage/core và 2 test
  Vocabulary đạt. Toàn frontend 36/37 đạt; lỗi cũ auth.test.mjs kỳ vọng timeout
  register 70000 ms trong khi source hiện có là 30000 ms, không sửa ngoài task.
- Browser API giả: 11 kiểm tra đạt với 12 từ, đủ 5 trò và nhóm cuối 2 cặp,
  sai 2/3 lượt, ôn từ yếu, keyboard Enter, drag/drop thực, reset, lỗi/rỗng/retry,
  thiếu giọng Nhật và mobile 390px không tràn ngang; không lỗi JavaScript.
- Browser API thật: tài khoản kiểm thử tạm, enrollment thật, mở chặng Chào hỏi
  đầu tiên và trả lời đúng đủ 4 từ của hoạt động đầu. Tài khoản/phiên/enrollment
  kiểm thử đã xóa sau chạy; không dùng tài khoản người dùng hoặc gửi email.
- PostgreSQL thật: chặng tạm gán 42 từ, API service/schema frontend nhận đủ,
  sai topic trả 404, count trên topic đúng; rollback xóa toàn bộ dữ liệu tạm.
- 42 từ public giữ nguyên; local gán 19 từ vào 5 chặng phù hợp. 23 từ chưa gán
  vẫn truy cập được qua bộ Quiz public. Chưa có giao diện quản trị gán từ.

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

## Trau chuốt nút primary — 2026-12-08

Dùng action tokens riêng trong learning-theme.css: nền #087bc1, chữ trắng
(tương phản 4.55:1), hover #076cab, cạnh đáy #065c94 3px và highlight mảnh.
Đồng bộ nút chung, search, mở chặng và primary của Games; giữ secondary và trạng
thái disabled/pending/focus/reduced-motion. Không đổi component/handler/API.
Build đạt; 8 kiểm tra browser đạt: màu/viền, hover, active, focus bàn phím,
disabled, mobile/secondary và reduced-motion; không lỗi JavaScript.
