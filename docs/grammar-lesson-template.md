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

Bài tập của bài là một ngân hàng 40 câu; mỗi lượt luyện tập rút 8 câu từ đó, từ dễ tới khó, nên thứ tự câu trong file không quan trọng. Câu tự soạn, không chép từ sách hay trang khác. Chỉ hỏi điều bài đã dạy. Mỗi lỗi hay gặp và mỗi điểm trong `points` đều phải có câu hỏi; bài có nhiều điểm thì chia gần đều.

### Phân bổ độ khó và dạng

| Dạng | Mức 1 | Mức 2 | Mức 3 | Tổng | Có ở lượt đầu |
| --- | --- | --- | --- | --- | --- |
| Trắc nghiệm (`choice`) | 4 | 3 | 1 | 8 | có |
| Điền từ (`gap`) | 4 | 3 | 0 | 7 | có |
| Sắp xếp từ (`order`) | 2 | 3 | 1 | 6 | có |
| Đúng hay sai (`judge`) | 3 | 1 | 1 | 5 | có |
| Ghép vế (`matching`) | 2 | 1 | 0 | 3 | có |
| Sửa lỗi (`correction`) | 0 | 2 | 2 | 4 | không |
| Viết lại câu (`rewrite`) | 0 | 1 | 3 | 4 | không |
| Điền đoạn văn (`cloze`) | 0 | 1 | 2 | 3 | không |
| **Tổng** | **15** | **15** | **10** | **40** | |

Tổng mỗi mức và việc có đủ tám dạng là bắt buộc với mọi bài trong `content/grammar` đã có ngân hàng, có test kiểm tra; bài chưa soạn ngân hàng còn 10 câu cũ thì chưa bị xét. Số câu từng dạng xê dịch một hai câu cũng được, miễn là lượt đầu vẫn rút được 4 câu mức 1 và 4 câu mức 2 với nhiều nhất 2 câu mỗi dạng. Lượt đầu không có câu mức 3 và chỉ có các dạng ghi "có" ở bảng trên. Trong app, bài chỉ đăng được khi có ít nhất 8 câu mức 1 hoặc 2 thuộc các dạng đó.

- **Mức 1:** một câu ngắn, hỏi thẳng quy tắc chính của bài. Nhìn chủ ngữ hay một dấu hiệu là chọn được.
- **Mức 2:** cần nhớ thêm một bước: phủ định, câu hỏi, số nhiều không có -s, mệnh đề đứng sau. Các lỗi hay gặp quen thuộc nằm ở đây.
- **Mức 3:** phải tự viết cả câu, để ý hai chỗ cùng lúc, hoặc phân biệt hai điểm dễ nhầm. Khó ở ngữ pháp, không khó ở từ vựng: từ dùng trong câu không vượt trình độ của bài.

### Cách viết từng dạng trong file

- **Trắc nghiệm** (`choice`): bốn lựa chọn, `answer` là vị trí của lựa chọn đúng, tính từ 0. Lựa chọn sai lấy từ lỗi người Việt hay mắc. Chỉ một lựa chọn được đúng: câu phải có dấu hiệu loại ba lựa chọn kia, như *now*, *tomorrow* hay thì của vế còn lại.
- **Điền từ** (`gap`): đúng một chỗ `___`. Cho từ gốc trong ngoặc khi cần chia, như `(work)`. `answers` ghi mọi đáp án đúng. Dạng viết tắt và dạng đầy đủ là một, nên chỉ cần ghi một trong hai; câu mà đảo vị trí khi viết đầy đủ (`Isn't she` / `Is she not`) thì ghi cả hai. Nếu nhiều thì hay nhiều động từ khuyết thiếu đều hợp thì ghi thêm vào ngoặc, như `(be, phủ định)` hay `(go, will)`. Phần trong ngoặc đơn không tính vào câu khi Learner gõ lại cả câu.
- **Sắp xếp từ** (`order`): `prompt` là nghĩa tiếng Việt. `orders` ghi mọi thứ tự đúng; các mảnh viết thường, trừ I và tên riêng. Dấu cuối câu là dấu chấm, câu hỏi thì ghi `"end": "?"`. Với các mảnh đã có, thử đưa trạng từ chỉ thời gian, mệnh đề if hay hai tên nối bằng *and* sang chỗ khác: thứ tự nào vẫn thành câu đúng thì ghi thêm, hoặc gộp mảnh cho bớt thứ tự (`rains tomorrow`). Không để dấu phẩy trong mảnh, vì nó lộ thứ tự: cho mệnh đề phụ đứng sau trong đề và trong thứ tự đầu tiên.
- **Sửa lỗi** (`correction`): `prompt` là một câu sai, lấy từ lỗi người Việt hay mắc. `answers` ghi mọi câu đúng, câu đầu tiên là câu hiện cho Learner. Learner gõ lại cả câu.
- **Viết lại câu** (`rewrite`): `prompt` là câu gốc, `instruction` là yêu cầu bằng tiếng Việt, `answers` ghi mọi câu đúng. Yêu cầu phải đủ chặt để chỉ có vài cách viết đúng, ví dụ "Bắt đầu bằng If I had và dùng would."; nếu không thì *could*, *might* cũng đúng và phải ghi thêm.

Với câu sai mà sửa được ở nhiều chỗ, ghi đủ các cách sửa: `If I had a car, I will drive you.` sửa thành *would*, *could*, *might*, hay đổi *had* thành *have* đều đúng.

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

`explanation` nói vì sao đáp án đúng, một hai câu tiếng Việt. Nói quy tắc hay dấu hiệu trong câu, không chỉ nhắc lại đáp án.

### Dấu phẩy, dạng viết tắt và cách viết khác

Khi chấm câu tự viết, app không tính chữ hoa, dấu phẩy, dấu câu cuối câu, khoảng trắng thừa và dạng viết tắt.

- **Dấu phẩy:** câu trong đề phải khác mọi câu đúng ở điểm khác dấu phẩy, nếu không thì file bị báo lỗi `prompt-accepted`. Lỗi dấu phẩy, như ở mệnh đề quan hệ, chỉ hỏi được bằng trắc nghiệm.
- **Dạng viết tắt:** *don't* và *do not*, *I'm* và *I am* là một, chỉ cần ghi một dạng. Trong `answers` và `corrections`, viết đầy đủ *is*, *has*, *had*, *would*, không viết *'s*, *'d*: *'s* được hiểu là cả *is* lẫn *has*, nên ghi `She's very tall.` thì `She has very tall.` cũng được tính đúng. Ghi `She is very tall.` thì `She's very tall.` vẫn đúng.
- **Số:** *15* và *fifteen* là hai cách viết khác nhau, nên ghi cả hai.
- **Cách nói thân mật:** cách nào người bản ngữ hay dùng, như *if I was*, thì vẫn ghi vào đáp án, đứng sau cách bài dạy, và nói rõ trong lời giải thích.

Rủi ro lớn nhất là thiếu một đáp án đúng, vì Learner bị chấm sai oan. Soạn xong, tự gõ vài cách viết cho mỗi câu tự viết: còn cách đúng nào chưa có thì ghi thêm hoặc siết yêu cầu.

### Độ khó, điểm ngữ pháp và nạp lại

Mỗi câu còn có hai giá trị, trong file hay trong trình soạn. Trong file thì ghi cả hai cho mọi câu:

- `difficulty`: độ khó 1 (dễ), 2 (vừa) hoặc 3 (khó). Câu mới không ghi thì là 1.
- `point`: mã điểm ngữ pháp của câu, phải là một trong các `points` của bài. Câu mới không ghi thì là điểm đầu tiên của bài.

Khi nạp lại với `--update`, một câu được nhận ra bằng dạng và đề (`prompt`), câu Viết lại thì thêm cả yêu cầu (`instruction`), câu Ghép vế thì thêm cả các vế trái, nên trong một file không được có hai câu trùng hết các phần đó. Câu đã có chỉ được đặt lại hai giá trị trên khi file có ghi; chữ và đáp án của câu giữ nguyên và không câu nào bị xoá, nên đáp án thêm vào file cho câu đã có thì Operator phải tự thêm trong app. Nếu Operator đã sửa đề, sửa yêu cầu, sửa vế trái hay xoá một câu thì câu trong file được coi là câu còn thiếu và được thêm vào. Bài trong app không dạy điểm mà câu trong file ghi thì câu mới không được thêm, câu đã có giữ điểm cũ, và script báo ra.

## Ví dụ

Hai bài mẫu có đủ ngân hàng 40 câu: `content/grammar/a1/01-verb-to-be.json` (một điểm) và `content/grammar/b1/02-conditionals-1-2.json` (hai điểm). Phần giải thích viết như sau:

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
