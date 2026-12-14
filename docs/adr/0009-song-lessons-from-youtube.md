# 9. Bài hát: Dictation Lesson nhúng video YouTube, chấp nhận rủi ro bản quyền lời

- Trạng thái: Accepted
- Ngày: 2026-12-14

## Bối cảnh

Flumii thêm bộ "Học qua bài hát": Learner nghe từng dòng lời của bài hát có thật rồi gõ lại. Bài hát không đọc bằng TTS được, nên ADR 0008 (AI soạn, Google TTS đọc, không có video) không áp dụng cho bộ này. ADR 0008 đã ghi rằng thêm giọng thật hay video thì phải xem lại quyết định.

Nguồn âm thanh đã cân nhắc:

- **Nhúng YouTube (MV chính thức)**: bài nổi tiếng, nhạc phát qua trình phát của YouTube nên Flumii không lưu file nhạc. Nhưng lời bài hát vẫn lưu trong app làm đáp án, và video có thể bị gỡ hay chặn nhúng.
- **Bài hát gốc do AI sáng tác và hát**: không vướng bản quyền, lưu trên R2 như audio hiện có, nhưng không phải bài Learner biết và thích, lại thêm một dịch vụ trả phí.
- **Chỉ bài hết bản quyền** (nhạc thiếu nhi, dân ca): an toàn nhưng nguồn quá hẹp.

## Quyết định

- **Song Lesson** là một Dictation Lesson trong bộ Học qua bài hát, dùng lại Dictation Run, trạng thái câu, Line Note, Accepted Spelling và cách chấm. Không tạo loại nội dung riêng.
- Âm thanh là video YouTube nhúng bằng trình phát chính thức, luôn hiện trên trang (điều khoản YouTube không cho ẩn trình phát). Mỗi Dictation Line là một dòng lời, ứng với đoạn video từ mốc bắt đầu của nó tới mốc bắt đầu của dòng sau.
- Operator chép lời và bấm đánh dấu mốc theo nhạc. AI chỉ dịch và thêm IPA, không viết lời.
- **Chấp nhận có ý thức rủi ro bản quyền lời bài hát**: lời được lưu và hiện làm đáp án. Đây là đánh đổi của chủ sản phẩm để có bài hát Learner thực sự muốn học.
- Bài tự ẩn khi YouTube báo video không tồn tại hay không cho nhúng (mã lỗi 100, 101, 150). Lỗi mạng hay lỗi khác chỉ báo cho Learner đó, để một người không làm ẩn bài của mọi người.

ADR 0008 vẫn đúng cho mọi bộ khác.

## Hệ quả

- Quy tắc "bài chỉ đăng được khi mọi câu có audio giọng Anh và giọng Mỹ" có ngoại lệ: Song Lesson đăng được khi mọi dòng có mốc thời gian.
- Câu hát không có người nói, không có audio riêng; tuỳ chọn giọng Anh/Mỹ ẩn đi ở bài hát. Tốc độ và tự lặp câu vẫn dùng được qua trình phát YouTube.
- Dòng có lời trùng một dòng trước (điệp khúc) không phải gõ và không tính vào việc hoàn thành bài.
- Nếu chủ quyền lời bài hát yêu cầu gỡ, Operator ẩn hay xoá bài đó. Muốn giảm rủi ro hơn nữa thì phải xem lại quyết định này.
