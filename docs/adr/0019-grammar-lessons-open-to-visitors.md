# 19. Bài ngữ pháp mở cho Khách, luyện tập cần tài khoản

- Trạng thái: Accepted
- Ngày: 2026-12-30

## Bối cảnh

Mọi trang học của Flumii đều đòi đăng nhập, nên Google chỉ nhận được trang đăng nhập khi mở `/ngu-phap` và không bài ngữ pháp nào có thể hiện trên kết quả tìm kiếm. Ta muốn người tìm "ngữ pháp tiếng Anh", hay một điểm hẹp như "câu chẻ", tới được Flumii.

Các hướng đã cân nhắc:

- **Trang giới thiệu riêng cho từng bài, bài đầy đủ vẫn sau đăng nhập**: giữ được lý do để đăng ký, nhưng nội dung mỏng hơn hẳn các trang đang cho đọc miễn phí, và mỗi bài có hai trang phải giữ khớp nhau.
- **Blog riêng về ngữ pháp**: viết tự do cho tìm kiếm, nhưng trùng nội dung với Grammar Lesson và phải soạn hai lần.
- **Mở cả bài tập cho Khách**: hấp dẫn hơn, nhưng Grammar Run, điểm và Grammar Review đều gắn với một Learner.
- **Mở nguyên bài học, giữ bài tập sau đăng nhập**: một nội dung, một địa chỉ cho mọi người.

## Quyết định

- **Visitor** đọc được lộ trình ngữ pháp và toàn bộ giải thích, câu ví dụ, audio của mọi Grammar Lesson đã đăng, ở cùng địa chỉ với Learner.
- Làm Grammar Exercise dưới mọi hình thức (Grammar Run, Grammar Review, Mixed Grammar Run, Placement Test) cần tài khoản. Visitor bấm vào thì đăng nhập rồi quay lại đúng bài.
- Visitor thấy một khung trang gọn, không phải khung của Learner, vì phần lớn link ở đó dẫn tới trang cần đăng nhập.
- Chỉ mở phần ngữ pháp. Từ vựng, luyện nghe và luyện viết vẫn cần đăng nhập, cho tới khi có số liệu tìm kiếm của phần ngữ pháp.

## Hệ quả

- Khó đóng lại: khi Google đã index và nơi khác đã link tới, đòi đăng nhập trở lại là mất thứ hạng và làm hỏng link.
- Địa chỉ của Grammar Lesson đã đăng phải giữ nguyên. Ẩn một bài cũng là gỡ một trang khỏi Google.
- Nội dung Grammar Lesson là công khai: ai cũng đọc và chép được mà không cần tài khoản.
- Trang ngữ pháp phải hiện được khi không có Learner: không tiến độ, không điểm, dùng giọng đọc mặc định.
- Mở trang chỉ giúp Flumii có thể xuất hiện trên Google, không bảo đảm thứ hạng.
