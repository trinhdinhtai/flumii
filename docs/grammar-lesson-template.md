# Mẫu soạn bài ngữ pháp

Đây là quy ước khi soạn một Grammar Lesson, trong trình soạn của Operator hay trong file `content/grammar/<level>/<nn>-<slug>.json` (import bằng `pnpm db:import-grammar`). App không bắt buộc theo mẫu này: tiêu đề `##` vẫn viết tự do, và bài nào không cần một phần thì bỏ phần đó.

## Năm phần của một bài

| Phần | Trả lời câu hỏi | Viết thế nào |
| --- | --- | --- |
| Định nghĩa | Đây là gì? | Đoạn mở đầu, không có tiêu đề `##`. Một hai câu định nghĩa và công thức chính (`> …`). Giữ ngắn: bảng chọn dạng để ở Cách dùng. App tự hiện phần này trong thẻ "Định nghĩa". |
| `## Cấu trúc` | Viết câu thế nào? | Khẳng định, phủ định, câu hỏi, viết tắt. Mỗi dạng một nhãn đậm (`**Phủ định:**`) rồi các dòng `>`. Bỏ phần này với bài không đổi dạng câu, như mạo từ hay giới từ. |
| `## Cách dùng` | Chọn dạng nào, khi nào dùng? | Bảng chọn dạng theo chủ ngữ hay theo trường hợp (`- I → **am**`), rồi mỗi tình huống một câu mẫu: `- nơi chốn → The keys **are** on the table.` |
| `## Lỗi hay gặp` | Người Việt hay sai ở đâu? | Mỗi lỗi một dòng `✗ câu sai → câu đúng`, dòng ngay dưới là lý do. Ưu tiên lỗi do dịch thẳng từ tiếng Việt. |
| Câu ví dụ | Luyện đọc và nghe | Không viết trong phần giải thích: đây là danh sách `examples`, app tự đặt ở cuối bài. Khoảng 6–8 câu, phủ được các phần trên. |

Thứ tự là Định nghĩa, Cấu trúc, Cách dùng, Lỗi hay gặp. Bài nào cần thêm một phần riêng thì đặt nó trước Lỗi hay gặp.

## Điểm ngữ pháp bài dạy

Mỗi bài ghi các Grammar Point nó dạy, một hoặc vài điểm gần nhau. Trong trình soạn là ô "Bài này dạy điểm nào"; trong file là `points`, ví dụ `"points": ["first-conditional", "second-conditional"]`. Mã lấy từ danh mục ở `packages/core/src/grammar-point.ts`; script từ chối file không có điểm nào hoặc có mã ngoài danh mục.

Chỉ ghi điểm mà bài có giải thích cách dùng, không ghi điểm chỉ xuất hiện trong câu ví dụ. Bài đã có trong database chỉ nhận `points` từ file khi chưa có điểm nào; sau đó Operator sửa trong ứng dụng.

## Cú pháp trong phần giải thích

| Viết | Hiện thành |
| --- | --- |
| `**chữ**` | Chữ đậm. Trong câu tiếng Anh, phần đậm được tô nền. |
| Một dòng trống | Sang đoạn mới. |
| `## Tiêu đề` | Một phần mới, có số thứ tự và có trong mục lục. |
| `- mục` | Danh sách. |
| `- trái → phải` ở mọi dòng (từ 2 dòng) | Bảng cặp. |
| `> mẫu câu` | Khối mẫu câu. Trong thẻ Định nghĩa thì ghi là "Cấu trúc". |
| `✗ câu sai → câu đúng` | Một lỗi hay gặp. Không có `→` thì chỉ hiện câu sai. |
| Dòng thường viết liền ngay dưới `✗` | Lý do của lỗi đó. |

Các dòng cùng loại đứng liền nhau gộp thành một khối. Dấu cách sau `##`, `-`, `>` và `✗` là bắt buộc.

Với dạng viết tắt, tô cả cụm: viết `**I'm**`, `**It's**`, `**I'm not**`, không viết `I**'m**`. Nền tô bắt đầu từ chỗ mở `**`, nên nếu mở ngay trước dấu nháy thì nền che mất chữ đứng trước.

## Ví dụ

Xem `content/grammar/a1/01-verb-to-be.json`.

```
Động từ **to be** (là, thì, ở) nối chủ ngữ với điều ta nói về nó …

> Chủ ngữ + **am/is/are** + phần bổ nghĩa

## Cấu trúc
**Phủ định:** thêm **not** ngay sau to be.
> I **am not** tired.

## Cách dùng
Chọn dạng của to be theo chủ ngữ:
- I → **am**
- he, she, it và danh từ số ít → **is**
- you, we, they và danh từ số nhiều → **are**

- nơi chốn → The keys **are** on the table.
- tuổi → I **am** twelve.

## Lỗi hay gặp
✗ She very beautiful. → She **is** very beautiful.
Tiếng Anh luôn cần to be trước tính từ.
```
