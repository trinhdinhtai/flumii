# 16. Ngữ pháp trong câu nghe: soạn sẵn, theo danh mục điểm ngữ pháp trong repo

- Trạng thái: Accepted
- Ngày: 2026-12-24

## Bối cảnh

Learner gõ xong một Dictation Line thì có bản dịch, cách đọc và nghĩa từng từ, nhưng không biết câu dùng ngữ pháp gì. Phần Luyện nghe cũng không dẫn tới Grammar Lesson nào.

ADR 0013 không chọn cách gắn ngữ pháp vào Dictation Line để dạy ngữ pháp, vì cách đó không dạy được một điểm từ đầu. Ở đây câu hỏi khác: khi đã có Grammar Lesson, câu nghe có nên chỉ ra điểm ngữ pháp nó dùng không.

Các hướng đã cân nhắc:

- **Chỉ có link tới Grammar Lesson**: ít phải soạn, nhưng Learner phải tự đoán chỗ nào trong câu liên quan.
- **Chỉ có lời giải thích, tên điểm viết tự do**: soạn nhanh, nhưng cùng một điểm mang nhiều tên và không nối được với Grammar Lesson.
- **AI giải thích khi Learner bấm**: không phải soạn trước, nhưng tốn tiền mỗi lần bấm và không ai duyệt lời giải thích.
- **Soạn sẵn, tên điểm lấy từ danh mục chung**: phải soạn cho hàng chục nghìn câu, nhưng duyệt được và nối được hai phần.

## Quyết định

- Dictation Line có **Grammar Highlight** soạn sẵn. Nó bổ sung cho Grammar Lesson, không thay.
- Mỗi Grammar Highlight thuộc một **Grammar Point** trong danh mục chung. Grammar Lesson cũng gắn với Grammar Point, nên link giữa hai phần được suy ra chứ không ghi vào từng câu.
- Một Grammar Lesson dạy một hoặc vài Grammar Point gần nhau. Điều này đổi chỗ ADR 0013 ghi "đúng một điểm ngữ pháp", vì bài như "Câu điều kiện loại 1 và loại 2" vốn đã dạy hai điểm.
- Danh mục Grammar Point nằm trong repo và đổi qua pull request, khác với nội dung dùng chung ở ADR 0002. Danh mục là bộ tên mà file nội dung và script kiểm tra dựa vào, và ít khi đổi.
- Grammar Highlight được soạn theo lô vào file Dictation Lesson. Script điền vào bài đã có trong database, nhưng chỉ cho bài chưa từng được điền và câu có tiếng Anh còn khớp với file. Sau đó Operator sửa trong ứng dụng và database là nguồn chính, như ADR 0002.

## Hệ quả

- Đăng một Grammar Lesson mới và gắn Grammar Point là mọi câu dùng điểm đó tự có link.
- Muốn thêm Grammar Point thì phải sửa repo và deploy, Operator không tự thêm trong ứng dụng được.
- Đổi hay gộp Grammar Point phải chuyển cả Grammar Highlight và Grammar Lesson đang dùng nó.
- Sửa Grammar Highlight trong file sau khi bài đã được điền thì không có tác dụng với database.
- Lời giải thích của một lô chỉ được duyệt theo mẫu, nên có thể còn lỗi. Operator phải sửa được từng mục trong ứng dụng.
