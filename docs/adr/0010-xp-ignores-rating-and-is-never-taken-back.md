# 10. XP không phụ thuộc Rating và không bao giờ bị trừ

- Trạng thái: Accepted
- Ngày: 2026-12-14

## Bối cảnh

Flumii thêm **XP** (trên giao diện gọi là "lá") để Learner có phần thưởng sau mỗi lần học và có thứ để so với người khác theo tuần. Lịch ôn của Card do FSRS tính từ **Rating** mà Learner tự chấm (ADR 0001). Nếu Rating ảnh hưởng tới XP, Learner sẽ có lý do để chấm lệch: chấm Quá dễ để được nhiều XP hơn, hoặc được XP nhanh hơn. Khi đó lịch ôn sai và việc học thật bị hỏng. Phần thưởng giữ chân Learner không được đánh đổi bằng chất lượng lịch ôn.

XP còn được quy đổi từ lịch sử trước khi có XP, và sẽ được đem ra so theo tuần. Nội dung có thể mất sau khi Learner đã học nó: Personal Word bị xoá cùng Card, Operator ẩn một Song Lesson khi video không còn phát được.

## Quyết định

- Số XP của một đơn vị học chỉ phụ thuộc vào công sức của đơn vị đó: số Card đã chấm, số Word học qua bài, số câu hay Sentence đã làm. Rating không bao giờ làm đổi số XP.
- Ngoại lệ là nội dung do app chấm, Learner không tự chấm: câu Tự gõ đúng trong Dictation và Grammar Exercise trả lời đúng được thêm XP. Grammar Exercise chỉ được trả lời một lần, nên không đoán lại để lấy XP được.
- XP đã nhận không bao giờ bị trừ, kể cả khi nội dung đã học bị xoá hay ẩn. Chỉ Rating được hoàn tác ngay trong Daily Review là không để lại XP, vì nó chưa từng được tính.

## Hệ quả

- Không cần đối soát XP khi Card hay nội dung mất: Tổng XP chỉ tăng.
- Muốn thưởng thêm cho nhớ tốt (chẳng hạn theo Accuracy), phải làm thành một phần thưởng riêng tách khỏi Rating của từng lượt, không phải đổi cách tính XP.
- Đổi luật này về sau sẽ làm tổng của người cũ và người mới không còn so được với nhau, nên cần một ADR mới và cách quy đổi lại cho mọi Learner.
