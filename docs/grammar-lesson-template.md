# Mẫu soạn bài ngữ pháp

Đây là quy ước khi soạn một Grammar Lesson, trong trình soạn của Operator hay trong file `content/grammar/<level>/<nn>-<slug>.json` (import bằng `pnpm db:import-grammar`; thêm `--update` để thay phần giải thích của bài đã có bằng bản trong file, kể cả khi Operator đã sửa bài đó, thêm các câu bài tập bài còn thiếu, và đặt lại độ khó, điểm ngữ pháp của các câu đã có theo file). Trong file, `points` ghi mã các điểm ngữ pháp bài dạy, lấy từ danh mục `packages/core/src/grammar-point.ts`; bài đã có mà chưa gắn điểm nào sẽ được gắn khi chạy lại script, không cần `--update`. App không bắt buộc theo mẫu này: tiêu đề `##` vẫn viết tự do, và bài nào không cần một phần thì bỏ phần đó.

## Sáu phần của một bài

| Phần | Trả lời câu hỏi | Viết thế nào |
| --- | --- | --- |
| Định nghĩa | Đây là gì? | Đoạn mở đầu, không có tiêu đề `##`. Một hai câu định nghĩa và công thức chính (`> …`). Giữ ngắn: bảng chọn dạng để ở Cấu trúc. App tự hiện phần này trong thẻ "Định nghĩa". |
| `## Cấu trúc` | Viết và chia thế nào? | Bảng chọn dạng theo chủ ngữ (`- I → **am**`), cách thêm đuôi, rồi khẳng định, phủ định, câu hỏi, viết tắt. Bài không có đủ ba dạng câu thì chia theo mẫu câu, như *wish* về hiện tại và về quá khứ. Mỗi dạng một nhãn đậm (`**Phủ định:**`) rồi các dòng `>`. Bỏ phần này với bài chỉ chọn từ, như mạo từ hay giới từ. |
| `## Cách dùng` | Khi nào dùng? | Mỗi tình huống một câu mẫu: `- nơi chốn → The keys **are** on the table.` Bài chỉ chọn từ thì bảng chọn từ ở đây. Không để cách chia động từ ở phần này. |
| `## Lỗi hay gặp` | Người Việt hay sai ở đâu? | Mỗi lỗi một dòng `✗ câu sai → câu đúng`, dòng ngay dưới là lý do. Ưu tiên lỗi do dịch thẳng từ tiếng Việt. |
| Câu ví dụ | Luyện đọc và nghe | Không viết trong phần giải thích: đây là danh sách `examples`, app tự đặt ở cuối bài. Khoảng 6–8 câu, phủ được các phần trên. |
| Bài tập | Tự kiểm tra | Cũng không viết trong phần giải thích: đây là danh sách `exercises`, app đặt sau câu ví dụ. Xem Bài tập bên dưới. |

Thứ tự là Định nghĩa, Cấu trúc, Cách dùng, Lỗi hay gặp. Bài nào cần thêm một phần riêng thì đặt nó trước Lỗi hay gặp.

## Cú pháp trong phần giải thích

| Viết | Hiện thành |
| --- | --- |
| `**chữ**` | Chữ đậm. Trong câu tiếng Anh, phần đậm được tô nền. |
| Một dòng trống | Sang đoạn mới. |
| `## Tiêu đề` | Một phần mới, có trong mục lục. |
| `- mục` | Danh sách. |
| `- trái → phải` ở mọi dòng (từ 2 dòng) | Bảng cặp. |
| `**Nhãn:**` ở đầu đoạn | Tiêu đề nhỏ của một nhóm. Mọi khối bên dưới, tới nhãn kế tiếp, thuộc nhóm đó. |
| `> câu` | Khối "Ví dụ", mỗi dòng một câu. Trong thẻ Định nghĩa thì là khối "Công thức". |
| `> câu gốc → câu mới` | Câu gốc ở trên, câu mới ở dòng dưới. |
| `✗ câu sai → câu đúng` | Một lỗi hay gặp. Không có `→` thì chỉ hiện câu sai. |
| Dòng thường viết liền ngay dưới `✗` | Lý do của lỗi đó. |

Các dòng cùng loại đứng liền nhau gộp thành một khối. Dấu cách sau `##`, `-`, `>` và `✗` là bắt buộc.

Với dạng viết tắt, tô cả cụm: viết `**I'm**`, `**It's**`, `**I'm not**`, không viết `I**'m**`. Nền tô bắt đầu từ chỗ mở `**`, nên nếu mở ngay trước dấu nháy thì nền che mất chữ đứng trước.

## Bài tập

Bài tập của bài là một ngân hàng câu; mỗi lượt luyện tập rút 8 câu từ đó, từ dễ tới khó, nên thứ tự câu trong file không quan trọng. Nên có 40 câu: 15 câu độ khó 1, 15 câu độ khó 2, 10 câu độ khó 3. Bài chỉ đăng được khi có ít nhất 8 câu độ khó 1 hoặc 2 thuộc các dạng của lượt đầu; trong các dạng dưới đây, Trắc nghiệm, Điền vào chỗ trống, Sắp xếp, Đúng hay sai và Ghép vế thuộc lượt đầu, còn Sửa lỗi, Viết lại câu và Điền đoạn văn chỉ có từ lượt thứ hai. Chỉ hỏi điều bài đã dạy, và có câu cho từng lỗi hay gặp.

- **Trắc nghiệm** (`choice`): bốn lựa chọn, `answer` là vị trí của lựa chọn đúng, tính từ 0. Lựa chọn sai lấy từ lỗi người Việt hay mắc. Chỉ một lựa chọn được đúng.
- **Điền vào chỗ trống** (`gap`): đúng một chỗ `___`. Cho từ gốc trong ngoặc khi cần chia, như `(work)`. `answers` ghi mọi đáp án đúng. Dạng viết tắt và dạng đầy đủ là một, nên chỉ cần ghi một trong hai; câu mà đảo vị trí khi viết đầy đủ (`Isn't she` / `Is she not`) thì ghi cả hai. Phần trong ngoặc đơn không tính vào câu khi Learner gõ lại cả câu.
- **Sắp xếp** (`order`): `prompt` là nghĩa tiếng Việt. `orders` ghi mọi thứ tự đúng; các mảnh viết thường, trừ I và tên riêng.
- **Sửa lỗi** (`correction`): `prompt` là một câu sai, lấy từ lỗi người Việt hay mắc. `answers` ghi mọi câu đúng, câu đầu tiên là câu hiện cho Learner. Learner gõ lại cả câu.
- **Viết lại câu** (`rewrite`): `prompt` là câu gốc, `instruction` là yêu cầu bằng tiếng Việt, `answers` ghi mọi câu đúng. Yêu cầu phải đủ chặt để chỉ có vài cách viết đúng, ví dụ "Bắt đầu bằng If".

Khi chấm hai dạng này, app không tính chữ hoa, dấu phẩy, dấu câu cuối câu, khoảng trắng thừa và dạng viết tắt. Vì vậy câu trong đề phải khác mọi câu đúng ở điểm khác, nếu không thì file bị báo lỗi `prompt-accepted`: lỗi dấu phẩy chỉ hỏi được bằng trắc nghiệm.

Trong `answers` của hai dạng này, viết đầy đủ *is*, *has*, *had*, *would*, không viết *'s*, *'d*: *'s* được hiểu là cả *is* lẫn *has*, nên ghi `She's very tall.` thì `She has very tall.` cũng được tính đúng. Ghi `She is very tall.` thì `She's very tall.` vẫn đúng.

```json
{ "kind": "correction", "prompt": "She very tall.", "answers": ["She is very tall."], "explanation": "Trước tính từ cần có to be." }
{ "kind": "rewrite", "prompt": "Study hard or you will fail.", "instruction": "Bắt đầu bằng If.", "answers": ["If you don't study hard, you will fail."], "explanation": "Điều kiện loại 1: If + hiện tại đơn, will + động từ." }
```

- **Điền đoạn văn** (`cloze`): `prompt` là một đoạn ngắn có từ hai chỗ `___`, từ gốc ghi trong ngoặc ngay sau chỗ trống như ở câu điền. `gaps` ghi, theo thứ tự các chỗ trống, danh sách đáp án đúng của từng chỗ, ví dụ `[["went"], ["didn't buy"]]`; số danh sách phải bằng số chỗ trống. Learner phải điền đúng hết mới được tính là đúng, nên mỗi chỗ chỉ nên có một cách chia hợp lý.
- **Đúng hay sai** (`judge`): `prompt` là câu cần xét, `correct` ghi `true` nếu câu đúng, `false` nếu câu sai. Câu sai phải có `corrections`, ghi mọi cách sửa đúng, cách đầu tiên là câu hiện cho Learner; câu đúng thì không ghi `corrections`. Gặp câu sai, Learner phải chọn Sai và gõ lại cả câu cho đúng mới được tính đúng. Cách sửa viết và chấm như `answers` của dạng Sửa lỗi, nên câu sai cũng phải khác mọi cách sửa ở điểm có chấm. Nên có cả câu đúng lẫn câu sai, để Learner không đoán được.

```json
{ "kind": "judge", "prompt": "They are late.", "correct": true, "explanation": "They đi với are." }
{ "kind": "judge", "prompt": "He tired.", "correct": false, "corrections": ["He is tired."], "explanation": "Trước tính từ cần có to be." }
```

- **Ghép vế** (`matching`): `prompt` là yêu cầu, thường là "Ghép hai vế thành câu đúng.". `pairs` ghi ít nhất 3 cặp, mỗi cặp có vế trái `left` và vế phải `right` đi với nó. App xáo các vế phải. Mỗi vế trái chỉ được ghép đúng với một vế phải: đọc thử từng vế trái với mọi vế phải khác, cặp nào cũng thành câu hợp lý thì phải sửa. Hai vế cùng bên không được giống nhau, kể cả khi chỉ khác dạng viết tắt. Learner phải ghép đúng hết mới được tính là đúng.

```json
{ "kind": "matching", "prompt": "Ghép hai vế thành câu đúng.", "pairs": [{ "left": "If you heat ice,", "right": "it melts." }, { "left": "If it rains tomorrow,", "right": "we will stay home." }, { "left": "If I were you,", "right": "I would see a doctor." }], "explanation": "Loại 0 nói sự thật, loại 1 nói việc có thể xảy ra, loại 2 nói việc không có thật." }
```

`explanation` nói vì sao đáp án đúng, một hai câu tiếng Việt.

Mỗi câu còn có hai giá trị, trong file hay trong trình soạn:

- `difficulty`: độ khó 1 (dễ), 2 (vừa) hoặc 3 (khó). Câu mới không ghi thì là 1.
- `point`: mã điểm ngữ pháp của câu, phải là một trong các `points` của bài. Câu mới không ghi thì là điểm đầu tiên của bài.

Khi nạp lại với `--update`, một câu được nhận ra bằng dạng và đề (`prompt`), câu Viết lại thì thêm cả yêu cầu (`instruction`), câu Ghép vế thì thêm cả các vế trái, nên trong một file không được có hai câu trùng hết các phần đó. Câu đã có chỉ được đặt lại hai giá trị trên khi file có ghi; chữ của câu giữ nguyên và không câu nào bị xoá. Nếu Operator đã sửa đề, sửa yêu cầu, sửa vế trái hay xoá một câu thì câu trong file được coi là câu còn thiếu và được thêm vào. Bài trong app không dạy điểm mà câu trong file ghi thì câu mới không được thêm, câu đã có giữ điểm cũ, và script báo ra.

## Ví dụ

Xem `content/grammar/a1/01-verb-to-be.json`.

```
Động từ **to be** (là, thì, ở) nối chủ ngữ với điều ta nói về nó …

> Chủ ngữ + **am/is/are** + phần bổ nghĩa

## Cấu trúc
**Chọn am, is hay are:** nhìn chủ ngữ.
- I → **am**
- he, she, it và danh từ số ít → **is**
- you, we, they và danh từ số nhiều → **are**

**Phủ định:** thêm **not** ngay sau to be.
> I **am not** tired.

## Cách dùng
- nơi chốn → The keys **are** on the table.
- tuổi → I **am** twelve.

## Lỗi hay gặp
✗ She very beautiful. → She **is** very beautiful.
Tiếng Anh luôn cần to be trước tính từ.
```
