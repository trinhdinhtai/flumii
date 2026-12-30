# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

**Learner:** người Việt học từ vựng tiếng Anh, trình độ A1 đến C1, với nhiều mục đích: đời sống, công việc, thi IELTS/TOEIC, học thuật. Công việc là một mục đích trong số đó, không phải trọng tâm duy nhất (đã xác nhận).

**Operator:** người soạn, duyệt và đăng nội dung dùng chung (Library Word, Course, Curated Deck, Passage) ở khu `/quan-ly`.

## Product Purpose

Giúp Learner nhớ lâu từ vựng tiếng Anh bằng lặp lại ngắt quãng: học Word mới từ Curated Deck hoặc Word List, rồi ôn các Card đến hạn mỗi ngày. Thành công là Learner quay lại đều đặn (Studied Day, Streak) và Card lên dần các Mastery Tier tới "đã thuộc".

## Positioning

Chưa xác nhận. Các ứng viên có trong code nhưng người dùng chưa chọn cái nào là điểm khác biệt: lịch ôn FSRS (ADR 0001), giải thích bằng tiếng Việt cho từng nghĩa, Luyện dịch Passage, nội dung do Operator soạn và duyệt.

## Operating Context

- Learner: Học từ mới (Learn Session: Học / Biết rồi / Bỏ qua, Học nhanh với Flashcard hoặc Ghi nhớ sâu), Ôn tập hằng ngày (Ôn nhanh lật thẻ, Ôn sâu gõ lại hoặc nghe rồi viết, tự chấm Quên rồi / Mơ hồ / Đã nhớ / Quá dễ), Luyện lại, Luyện dịch, Tiến độ, Cài đặt.
- Operator: quản lý khoá học, bộ từ, thư viện từ, bài đọc (có sinh bài đọc bằng AI).
- Đăng nhập bằng Google hoặc magic link qua email.
- Thiết bị chính (điện thoại hay máy tính): chưa xác nhận. Có issue PWA (#15).

## Capabilities and Constraints

- Thuật ngữ nghiệp vụ theo `GLOSSARY.md`; quyết định kiến trúc trong `docs/adr/`.
- Mọi thứ người dùng thấy đều bằng tiếng Việt, kể cả trang Operator, aria-label và URL (slug không dấu như `/hoc/on-tap`). Tên glossary tiếng Anh chỉ dùng trong code và tài liệu.
- Course có thang trình độ riêng (CEFR, band IELTS, mức điểm TOEIC). Curated Deck gọi theo Vocabulary Topic, không có tiêu đề riêng (ADR 0004, 0005).
- New Word Limit cố định 200 Word mỗi ngày. Word List tối đa 20 danh sách ngoài "Đã lưu".
- Mỗi Word là một nghĩa, có IPA và audio giọng Anh lẫn giọng Mỹ; Learner chọn Giọng đọc trong Cài đặt.
- UI dựng bằng shadcn/ui (base-ui), không dùng control gốc của trình duyệt.

## Brand Commitments

- Tên: Flumii. Có `public/logo.svg` và `public/mascot.svg`; chưa xác nhận đây là tài sản cố định phải giữ.
- Trang chủ hứa "Bắt đầu học miễn phí"; chưa xác nhận là cam kết lâu dài.

## Evidence on Hand

- Course TOEIC (`content/courses/toeic.json`) và các Curated Deck A1 đến C1 theo Vocabulary Topic (`content/decks/toeic/`).
- Chưa có lời chứng thực, số liệu người dùng, khách hàng hay báo chí. Không được bịa.

## Product Principles

1. Ôn đúng lúc sắp quên: Learner chỉ cần làm phần hôm nay, app lo phần lịch.
2. Tiếng Việt trước: giải thích, giao diện và lỗi đều nói tiếng Việt dễ hiểu với người A1.
3. Một Word là một nghĩa, một Card mỗi Word: tiến độ không bị nhân đôi hay rối.
4. Nội dung dùng chung phải qua Operator duyệt.
