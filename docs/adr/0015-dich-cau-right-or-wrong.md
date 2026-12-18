# 15. Dịch câu: đúng hay sai, so đáp án mẫu trước rồi mới hỏi AI

- Trạng thái: Accepted
- Ngày: 2026-12-18
- Thay một phần ADR 0014, chỉ cho Writing Type Dịch câu

## Bối cảnh

ADR 0014 bỏ điểm số khỏi Luyện viết, vì điểm AI cho dao động giữa các lần chấm cùng một bài và dễ bị hiểu như điểm thi thật. Từ đó Dịch câu đổi cách học: Learner thấy một câu tiếng Việt, viết câu tiếng Anh, và luyện lần lượt các câu của một chủ đề (GLOSSARY, Writing Type). Mỗi câu ngắn và có nghĩa rõ, nên "dịch đúng chưa" là câu hỏi Learner muốn được trả lời sau từng câu, và tiến độ "đã viết N câu" không nói được điều đó.

Các hướng đã cân nhắc:

- **Chỉ so đáp án mẫu**, như Luyện dịch so với Accepted Translation: ổn định và không tốn AI, nhưng câu dịch đúng nghĩa mà khác chữ bị chấm sai, và Operator phải soạn rất nhiều đáp án.
- **Chỉ hỏi AI**: chấp nhận mọi cách dịch đúng, nhưng tốn một lần gọi AI cho cả những câu khớp đáp án, và kết quả có thể dao động.
- **So đáp án mẫu trước, không khớp mới hỏi AI**: chọn hướng này.

## Quyết định

- Một lần nộp câu Dịch câu có kết quả **Đúng** hoặc **Sai**.
- App so câu của Learner với các đáp án mẫu của đề, sau khi bỏ khác biệt về hoa thường, khoảng trắng và dấu câu cuối. Khớp một đáp án thì Đúng, không gọi AI.
- Không khớp thì Gemini quyết Đúng hay Sai: Đúng khi câu giữ đúng nghĩa câu tiếng Việt và không có lỗi ngữ pháp, kể cả khi khác chữ đáp án. Kết quả đi kèm Writing Feedback như ADR 0014.
- Câu tiếng Anh của đề là đáp án mẫu đầu tiên; Operator thêm được các cách dịch khác.
- Kết quả hai mức, không phải điểm số: Dịch đoạn, TOEIC Writing và IELTS Writing vẫn chỉ có nhận xét, không có Đúng/Sai hay điểm.

## Hệ quả

- Tiến độ Dịch câu đếm được số câu Đúng trên tổng số câu, ngoài số câu đã viết.
- Kết quả từ AI vẫn có thể khác giữa hai lần chấm cùng một câu; hai mức thì ít dao động hơn điểm số, và câu khớp đáp án luôn ra cùng một kết quả.
- Câu khớp đáp án không tốn lượt chấm AI trong ngày; câu không khớp thì tốn như một lần nộp.
- Đề Dịch câu cần thêm chỗ lưu các đáp án mẫu khác, ở ticket nộp bài hoặc ticket soạn đề.
