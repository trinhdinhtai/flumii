# Quy ước soạn Grammar Highlight

Đây là cách chọn câu và viết lời giải thích khi soạn Grammar Highlight cho bài nghe, trong file `content/dictation/<bộ>/<bài>.json` hay trong trình soạn. Lý do thiết kế nằm ở ADR 0016. Học theo giọng của các bài mẫu ở cuối trang.

Soạn bằng cách đọc cả bài rồi đọc từng câu trong ngữ cảnh. Không dò mẫu chữ rồi điền cùng một lời cho mọi câu: "to" có lúc là chỉ mục đích, có lúc là giới từ, và chỉ ngữ cảnh mới cho biết.

## Cách ghi

```json
"english": "I think it would have taken me ages to prepare examples,",
"grammarHighlights": [
  {
    "point": "third-conditional",
    "phrases": ["would have taken"],
    "explanation": "Giả định về chuyện đã qua: nếu tự làm mẫu thì đã mất rất lâu. Vế “if” không nói ra nhưng vẫn hiểu được."
  }
]
```

- `point`: mã trong `packages/core/src/grammar-point.ts`. Điểm cần mà chưa có thì thêm vào danh mục, trong commit riêng. Trước khi thêm, xem có điểm nào đã nói được ý đó chưa.
- `phrases`: chép đúng chữ trong câu, chỉ lấy phần dùng điểm đó. Cấu trúc tách rời thì ghi từng phần theo thứ tự: `["so busy that"]`, nhưng `["That's", "isn't it"]`.

Script kiểm tra: nhiều nhất 2 mục mỗi câu, mỗi điểm nhiều nhất 2 lần mỗi bài, `phrases` là từ trọn vẹn đúng thứ tự.

## Chọn câu

- **Vừa trình độ của bài.** Bài A1 có thể giải thích "doesn't like"; bài B2 thì không. Điểm dễ hơn trình độ bài chỉ đáng chọn khi câu dùng nó theo cách lạ hay dễ hiểu nhầm, như "have been treated" trong bài B2.
- **Ưu tiên chỗ người Việt hay sai**: "bored" hay "boring", "used to do" hay "be used to doing", "when she returns" chứ không "will return".
- **Điểm lặp lại thì chọn câu rõ nhất**, không phải câu đầu tiên. Lấy lần thứ hai chỉ khi nó cho thấy một mặt khác của điểm đó.
- **Mật độ**: khoảng một mục cho 3 đến 8 câu. Bài ngắn dưới 20 câu thì dày hơn được, tới một mục cho 2 câu. Rải khắp bài, trừ những đoạn chỉ có chào hỏi, đọc địa chỉ hay câu quá đơn giản. Câu không có gì đáng học thì bỏ qua, không cố cho đủ.
- **Bỏ qua** câu chào, câu một hai từ, thành ngữ và từ vựng: đó không phải ngữ pháp.

## Hai điểm gần nhau

- Kể lại lời nói hay ý nghĩ ở quá khứ, động từ lùi thì ("said he would", "asked me where … was"): `reported-speech`. Câu hỏi nằm trong câu khác ("do you know when", "I wondered where"): `indirect-questions`.
- Đoán điều đang đúng hoặc đã xảy ra ("might be", "must have done"): `modals-of-deduction`. Điều có thể xảy ra sau này ("it might rain"): `might`.
- "To" + động từ trả lời câu hỏi để làm gì: `purpose-clauses`. "To" + động từ hay V-ing do từ đứng trước đòi hỏi ("refuse to", "avoid doing"): `gerund-infinitive`.

## Viết giải thích

- **Nói vì sao chính câu này dùng điểm đó**, bắt đầu từ chuyện trong bài: ai, đang làm gì, lúc nào. Không định nghĩa điểm ngữ pháp: đó là việc của Grammar Lesson. Thử che câu tiếng Anh đi: nếu lời giải thích dán được vào câu nào khác thì viết lại.
- **Một hai dòng**: hai câu ngắn, ba câu khi cần, khoảng 80–130 ký tự.
- **Nêu một lỗi dễ mắc nếu có**: "không phải “will return”". Chỉ một lỗi, và phải chắc là sai thật. Tránh “phải”, “luôn”, “chỉ” khi quy tắc còn ngoại lệ: sau “despite” là danh từ, nhưng V-ing cũng được. Đừng gọi là sai một cách nói mà tiếng Anh Anh hoặc Anh Mỹ vẫn dùng.
- **Không trích chữ của câu sau.** Learner đọc lời giải thích khi chưa nghe câu sau, nên trích ra là lộ đáp án. Nhắc câu trước thì được. Cũng đừng kể trước nội dung câu sau bằng tiếng Việt.
- **Lời nói thường, ít thuật ngữ.** Dùng được: chủ ngữ, động từ, danh từ, tính từ, giới từ, tên thì, bị động, quá khứ phân từ, V-ing, "to" + động từ, nguyên dạng. Từ khác thì diễn đạt lại.
- **Gọi nhân vật theo bản dịch của bài**: "chị Laws", "Grace", "bạn nhỏ". Không xưng hô với người học.
- **Tiếng Anh đặt trong ngoặc kép cong** “…”, nghĩa tiếng Việt đi kèm không cần ngoặc. App hiện chữ thường, nên không dùng `**` hay `*`.

| Chưa được | Được |
| --- | --- |
| Hiện tại hoàn thành diễn tả hành động đã xảy ra và còn liên quan tới hiện tại. | Khách đã đặt bánh và đơn vẫn còn đó, nên Emily dùng hiện tại hoàn thành. |
| “Bored” là tính từ đuôi -ed. | Con cá là bên thấy chán nên dùng “bored”. Nói “boring” thì thành con cá làm người khác chán. |

## Nạp và sửa

`pnpm db:import-dictation` chỉ điền cho bài chưa từng được điền. Sửa file sau đó không đổi gì trong database, nên phải đọc lại cả lô trước khi nạp lên máy chủ đang chạy.

## Bài mẫu

- A1: `short-stories/15-halloween-night`
- A2: `toeic/practice-1-conversation-3`
- B1: `ielts/cam10-test-1-part-1`
- B2: `ielts/cam18-test-4-part-3`
- C1: `ielts/cam19-test-3-part-4`
