# 11. Thời gian học đo thật trên màn học, chỉ khi Learner đang thao tác

- Trạng thái: Accepted
- Ngày: 2026-12-15

## Bối cảnh

**Profile** cần hiện **Thời gian học**: Learner đã bỏ ra bao lâu để học trên Flumii. Dữ liệu sẵn có không đủ để biết con số này: `review_log` chỉ ghi lúc chấm, `dictation_run` có lúc bắt đầu và kết thúc nhưng chỉ cho Luyện chính tả, và lượt bỏ dở thì không có lúc kết thúc. Nếu ước tính bằng cách gom các hoạt động gần nhau thì có số cho cả lịch sử, nhưng đó chỉ là số đoán, và mọi khoảng nghỉ giữa hai lần chấm sẽ bị đoán sai.

## Quyết định

- Thời gian học được đo thật trên trình duyệt, và chỉ trên các màn học toàn màn hình: Ôn tập, Học từ mới, Luyện lại, học Word List, Luyện dịch và Luyện chính tả. Các trang duyệt như danh sách bộ từ hay Hồ sơ không tính.
- Một giây chỉ được tính khi tab đang hiện **và** Learner có thao tác (chuột, bàn phím, chạm) trong 60 giây gần nhất. Để màn học mở rồi bỏ đi thì không tính.
- Trình duyệt gửi số giây đã đếm khoảng 30 giây một lần, và gửi nốt khi rời trang. Server cộng số giây vào ngày hôm nay của Learner, theo múi giờ của Learner.
- Server không tin số giây trình duyệt gửi: mỗi lần chỉ nhận tối đa 60 giây, và không bao giờ nhiều hơn thời gian thật đã trôi qua kể từ lần ghi trước của ngày đó.
- Thời gian học bắt đầu từ ngày tính năng ra mắt. Lịch sử trước đó không được ước tính bù.

## Hệ quả

- Learner cũ thấy Thời gian học bắt đầu từ 0, dù đã học nhiều. Đây là cái giá phải trả để có số thật.
- Đóng tab đột ngột có thể mất tối đa khoảng 30 giây chưa gửi.
- Một màn học mới phải tự gắn bộ đếm, nếu không thời gian ở đó sẽ không được tính.
- Số giây được lưu theo ngày, nên sau này có thể hiện thời gian học hôm nay hay tuần này mà không cần đổi dữ liệu.
