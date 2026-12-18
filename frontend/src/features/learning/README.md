# Lõi học từ dùng chung

Được duyệt cùng task bài tập chặng. `word-mastery.ts` chứa kiểu, quy tắc điểm,
hàng ôn và tạo lựa chọn; không gọi API, không đọc storage, không phụ thuộc feature khác.
Quiz và Vocabulary Games dùng cùng hàm; threshold được caller truyền từ cấu hình.
Điểm mastery/hàng ôn vẫn thuộc state phiên riêng từng feature và không persist. Feature `progress` chỉ lưu tóm tắt thống kê mỗi phiên hoàn tất (thời lượng, lượt trả lời, số đúng); không nhận hoặc khôi phục trạng thái từng từ/câu.

`learning-policy.ts` đọc cấu hình chung và giữ nguyên ENV cũ của Quiz. Games chỉ
dùng masteryThreshold; wordsPerStage/masteredWordsToAdvance vẫn dành riêng Quiz,
không cắt danh sách từ chặng. Hai hook Quiz cũng dùng chung retryCount.
