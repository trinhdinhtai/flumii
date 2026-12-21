# @flumii/dictation-source

Lấy một bài từ dailydictation.com thành bài nghe (Dictation Lesson) trong `content/dictation/`. Chạy từ thư mục gốc của workspace; mỗi bài có một tên `<collection>/<slug>`: `collection` là slug của Dictation Collection (`truyen-ngan`, `toeic`, `ielts`…), `slug` là tên file bài, như `ielts/cam21-test-1-part-1`.

File làm việc nằm trong `.dictation-work/<collection>/<slug>/` (git bỏ qua).

## 1. Tải bài

```sh
pnpm dictation fetch https://dailydictation.com/exercises/ielts-listening/cam21-test-1-part-1.2364/listen-and-type ielts/cam21-test-1-part-1
```

Địa chỉ bài tập hay chỉ mã bài (`2364`) đều được. Lệnh lưu:

- `source.json`: dữ liệu bài từ API của trang.
- `audio/01.mp3`, `02.mp3`…: audio từng câu; file đã có thì không tải lại.
- `draft.json`: bản nháp để điền; đã có thì giữ nguyên, nên chạy lại không mất phần đã điền.

Cần `ffmpeg` trong PATH để đo cao độ giọng từng câu; lệnh in bảng cao độ và giọng đoán (dưới 165 Hz là nam). Không có `ffmpeg` thì bỏ qua bước này.

Trang trả 403 cho yêu cầu không có `User-Agent` của trình duyệt, nên công cụ gửi kèm một cái. Hãy tôn trọng điều khoản của trang: chỉ lấy bài cần dùng.

## 2. Điền bản nháp

Trong `draft.json`:

- `title`, `description`: tên bài và mô tả tiếng Việt; mô tả không quá 120 ký tự và không để lộ câu nào.
- Mỗi câu trong `lines`: `speaker` (người nói), `voice` (`male` hoặc `female`, đã đoán theo `pitch`), `vietnamese`. Có thể sửa `english` nếu nguồn viết sai, và `acceptedSpellings` (lấy từ nguồn, đã bỏ cách viết mà Dictation coi là trùng).
- `pronunciations`: IPA Anh (`uk`) và Mỹ (`us`) cho các từ chưa bài nào có.

Giọng đoán theo cao độ chỉ là gợi ý: hai người cùng giới thì cao độ gần nhau, nên hãy gán người nói theo nội dung hội thoại.

## 3. Dựng file bài

```sh
pnpm dictation build ielts/cam21-test-1-part-1
```

Ghi `content/dictation/ielts/cam21-test-1-part-1.json`, hoặc liệt kê những gì còn thiếu hay sai (câu chưa dịch, từ chưa có IPA, cách viết thay thế có cụm không nằm trong câu…). Chạy `pnpm --filter @flumii/core test dictation-import` để chắc file import được.

## 4. Đưa audio lên R2

```sh
pnpm dictation upload ielts/cam21-test-1-part-1
```

Đưa audio lên `dictation/<collection>/<slug>/NN.mp3`, đúng các key file bài ghi. Cần `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` trong môi trường hoặc `.env` ở gốc; hoặc chỉ file khác bằng `--env <file>` (lặp lại được, file sau thắng). File nào lỗi thì chạy lại.

Sau đó `pnpm db:import-dictation` để đưa bài vào database.
