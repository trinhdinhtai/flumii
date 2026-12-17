# 14. Luyện viết: AI nhận xét, không chấm điểm

- Trạng thái: Accepted
- Ngày: 2026-12-17

## Bối cảnh

Flumii thêm Luyện viết. Đến nay mọi bài tập trong app đều được app chấm chính xác mà không cần AI: Rating do Learner tự chấm, Dictation và Grammar Exercise so với đáp án, Luyện dịch so với Accepted Translation. ADR 0013 từng loại hướng "AI chấm bài Learner tự viết" cho ngữ pháp, vì Learner A1–A2 chưa tự viết được và không có lộ trình.

Các hướng đã cân nhắc:

- **Đặt câu với Word đã học**: gắn với từ vựng, nhưng quá gần Ôn sâu và chỉ luyện từng câu rời.
- **Viết lại câu theo gợi ý tiếng Việt**: quá gần Luyện dịch Việt → Anh.
- **Viết theo đề, AI chấm điểm** (band IELTS hay thang 10): Learner thích có điểm, nhưng điểm AI cho dao động giữa các lần chấm cùng một bài, và dễ bị hiểu như điểm thi thật.
- **Viết theo đề, AI nhận xét không điểm**: chọn hướng này.

## Quyết định

- Learner viết **Writing** theo một **Writing Prompt** do Operator đăng (AI soạn nháp, ADR 0002). Đề có trình độ, và đề A1–B1 có ý gợi ý và từ nên dùng, để Learner trình độ thấp vẫn viết được, khác với lý do ở ADR 0013.
- Gemini chấm mỗi lần nộp và trả **Writing Feedback** bằng tiếng Việt: các chỗ sửa, nhận xét chung và bản viết lại. Không có điểm số.
- Learner được nộp lại trong cùng một Writing; mỗi ngày tối đa 10 lần chấm.

## Hệ quả

- Đây là chỗ đầu tiên kết quả của Learner phụ thuộc vào AI lúc đang học. AI lỗi thì Learner không nhận được nhận xét; lượt đó không tính, bài vẫn giữ.
- Không có điểm nên không so được tiến bộ bằng con số; Learner tự so các Writing cho cùng một đề. Muốn thêm điểm sau này thì cần quyết định mới về độ ổn định của điểm.
- Chi phí AI tăng theo số lần nộp, nên có giới hạn mỗi ngày và giới hạn độ dài bài.
- Luyện viết không tạo Card và không tính vào Studied Day, như Luyện dịch, Dictation và Grammar Lesson.
