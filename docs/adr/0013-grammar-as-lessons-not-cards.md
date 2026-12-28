# 13. Ngữ pháp là bài học riêng, không vào lịch ôn

- Trạng thái: Accepted; phần ôn lại và các dạng bài tập được thay bởi ADR 0018
- Ngày: 2026-12-15

## Bối cảnh

Flumii thêm phần học ngữ pháp. Cách học chính của app là lặp lại ngắt quãng: Word thành Card và FSRS xếp lịch ôn (ADR 0001). Một lựa chọn tự nhiên là cho ngữ pháp đi cùng đường đó: mỗi điểm ngữ pháp hoặc mỗi câu mẫu thành một thứ giống Card.

Các hướng đã cân nhắc:

- **Ngữ pháp theo lặp lại ngắt quãng**: dùng lại lịch ôn, nhưng một điểm ngữ pháp không phải một cặp hỏi–đáp. Muốn ôn thì cần nhiều câu hỏi khác nhau cho mỗi điểm, và phải trả lời câu hỏi "nhớ một điểm ngữ pháp" nghĩa là gì để chấm Rating.
- **AI chấm ngữ pháp bài Learner tự viết**: không cần soạn nội dung, nhưng Learner A1–A2 chưa tự viết được, và không có lộ trình học.
- **Gắn ngữ pháp vào Passage hay Dictation Line**: tận dụng nội dung sẵn có, nhưng không dạy được điểm ngữ pháp từ đầu.

## Quyết định

- Ngữ pháp là loại nội dung riêng, **Grammar Lesson**: mỗi bài dạy đúng một điểm ngữ pháp ở một trình độ CEFR, gồm giải thích, câu ví dụ và các **Grammar Exercise**. AI soạn nháp, Operator duyệt và đăng (ADR 0002).
- Grammar Lesson không tạo Card và không vào Daily Review. Kết quả được lưu theo **Grammar Run** và điểm, giống Dictation Run.
- Bài đi theo một lộ trình chung theo trình độ, không chia theo Course hay kỳ thi, và không khoá bài.
- Bản đầu chỉ có các dạng bài tập app chấm chính xác được mà không cần AI: trắc nghiệm, điền vào chỗ trống, sắp xếp từ thành câu.

## Hệ quả

- Learner học ngữ pháp xong thì không có gì nhắc ôn lại. Nếu sau này muốn ôn ngữ pháp theo lịch thì cần một quyết định mới về cách chấm và xếp lịch cho điểm ngữ pháp.
- Grammar Lesson không tính vào Studied Day hay Streak, giống Luyện dịch và Dictation.
- Grammar Lesson, Dictation Lesson và Passage có vài phần giống nhau (trình độ, trạng thái nháp/đăng/ẩn, AI soạn nháp). Chấp nhận trùng một ít để các loại thay đổi độc lập, như ADR 0008.
