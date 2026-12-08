# Lõi học từ dùng chung

Được duyệt cùng task bài tập chặng. `word-mastery.ts` chứa kiểu, quy tắc điểm,
hàng ôn và tạo lựa chọn; không gọi API, không đọc storage, không phụ thuộc feature khác.
Quiz và Vocabulary Games dùng cùng hàm; threshold được caller truyền từ cấu hình.
State phiên thuộc hook riêng từng feature, không tạo progress singleton hay persist giả.

`learning-policy.ts` đọc cấu hình chung và giữ nguyên ENV cũ của Quiz. Games chỉ
dùng masteryThreshold; wordsPerStage/masteredWordsToAdvance vẫn dành riêng Quiz,
không cắt danh sách từ chặng. Hai hook Quiz cũng dùng chung retryCount.
