# 12. Ảnh đại diện thu nhỏ trên trình duyệt và lưu trên R2

- Trạng thái: Accepted
- Ngày: 2026-12-15

## Bối cảnh

Learner muốn đặt ảnh đại diện của mình trên **Profile**. Hiện ảnh chỉ đến từ tài khoản Google, nên ai đăng nhập bằng email thì không có ảnh. Flumii đã lưu audio trên một bucket Cloudflare R2 công khai (ADR 0006), nên ảnh đại diện dùng chung nơi đó, không thêm hạ tầng mới.

Ảnh đại diện rất nhỏ. Nó chỉ hiện tối đa khoảng 72px, nên một ô vuông 256px đã đủ nét trên màn hình mật độ cao, và nặng khoảng 10–30 KB.

## Quyết định

- Trình duyệt cắt ảnh Learner chọn thành ô vuông ở giữa, thu về 256×256 và nén thành WebP (hoặc JPEG nếu trình duyệt không nén được WebP) trước khi gửi lên.
- Server không tin trình duyệt: nó chỉ nhận WebP, JPEG hoặc PNG, nhận diện bằng các byte đầu của tệp chứ không bằng tên hay content-type, và từ chối tệp lớn hơn 200 KB.
- Ảnh được lưu trên R2 ở `avatars/<learner id>/<id ngẫu nhiên>`. Mỗi lần tải là một khoá mới, nên trình duyệt và CDN giữ ảnh mãi trong cache mà vẫn thấy ảnh mới ngay. `user.image` là URL công khai của ảnh. Ảnh cũ của Learner bị xoá khỏi R2 khi họ đổi hoặc gỡ ảnh.
- Gỡ ảnh thì Learner quay về chữ cái đầu của tên, kể cả khi trước đó họ có ảnh từ Google.
- Môi trường thiếu cấu hình R2 thì không có nút tải ảnh, giống như Word không có audio.

## Hệ quả

- Ai có link ảnh trên R2 cũng mở được ảnh, kể cả khi chưa đăng nhập. Ảnh đại diện vốn hiện cho mọi Learner, nên chấp nhận được. Tên khoá chứa id ngẫu nhiên nên không đoán được.
- Môi trường dev không có khoá R2 thì không thử được việc tải ảnh. Muốn thử thì cần một bucket R2 riêng cho dev, không dùng bucket production.
- Ảnh từ Google vẫn giữ nguyên cho tới khi Learner tự tải ảnh khác hoặc gỡ ảnh.
