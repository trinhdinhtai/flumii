# 18. Ngữ pháp ôn theo từng câu sai, với các mốc ngày cố định

- Trạng thái: Accepted
- Ngày: 2026-12-28

## Bối cảnh

ADR 0013 để ngữ pháp ngoài lịch ôn, vì chưa rõ "nhớ một điểm ngữ pháp" nghĩa là gì để chấm Rating. Hệ quả là Learner học xong thì không có gì nhắc ôn lại. Nay mỗi Grammar Lesson có một ngân hàng câu bài tập và mỗi lượt rút 8 câu, nên app biết chính xác Learner sai câu nào.

Các hướng đã cân nhắc:

- **Lịch ôn cho Grammar Point**: sát với điều cần nhớ hơn, nhưng phải tự định nghĩa thế nào là nhớ một điểm khi mỗi lần hỏi một câu khác nhau.
- **Biến câu sai thành Card, xếp lịch bằng FSRS**: dùng lại Daily Review, nhưng FSRS cần Rating bốn mức do Learner tự chấm, còn câu ngữ pháp do app chấm và chỉ có đúng hoặc sai. Câu ngữ pháp cũng sẽ lẫn vào Daily Review và Streak, vốn là của từ vựng.
- **Lịch riêng cho từng câu sai, mốc cố định**: đơn giản và giải thích được cho Learner, nhưng không thích ứng với từng người.

## Quyết định

- Đơn vị ôn là **Grammar Exercise** đã trả lời sai, không phải Grammar Point. Câu chưa sai lần nào thì không có lịch.
- Câu quay lại sau 1, 3, 7 rồi 16 ngày. Đúng cả bốn lần là đã thuộc; sai thì về mốc 1 ngày. Không dùng FSRS.
- Grammar Review là màn riêng trong mục Ngữ pháp. Nó không tạo Card, không vào Daily Review, không tính Studied Day hay Streak.
- Ngữ pháp có tám dạng câu, gồm cả sửa lỗi và viết lại câu, vẫn chấm không cần AI: mỗi câu có danh sách đáp án được chấp nhận.

## Hệ quả

- Learner có thể nhớ chính câu đó thay vì nhớ quy tắc. Ôn tập trộn và các lượt rút câu khác bù một phần.
- Câu tự viết phải ra đề đủ chặt để chỉ có vài cách viết đúng. Đáp án đúng mà thiếu trong danh sách sẽ bị chấm sai, tới khi Operator thêm vào.
- Lịch ôn gắn với từng câu, nên sửa ngân hàng phải giữ nguyên danh tính của câu; thay cả danh sách câu như trước sẽ làm mất lịch của Learner.
