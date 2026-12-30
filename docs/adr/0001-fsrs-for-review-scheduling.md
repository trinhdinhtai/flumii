# 1. FSRS cho lịch ôn tập

- Trạng thái: Accepted
- Ngày: 2026-11-27

## Bối cảnh

Flumii xếp lịch ôn Card theo lặp lại ngắt quãng. Hai lựa chọn chính: SM-2 (thuật toán cổ điển của Anki, đơn giản) và FSRS (mô hình độ nhớ hiện đại, có thư viện TypeScript `ts-fsrs`).

## Quyết định

Dùng FSRS qua `ts-fsrs`. Learner tự chấm bằng 4 mức (Quên rồi / Mơ hồ / Đã nhớ / Quá dễ; trước 2026-12-01 là Quên / Khó / Được / Dễ), ánh xạ thẳng sang Again / Hard / Good / Easy của FSRS.

## Hệ quả

- Lịch ôn chính xác hơn SM-2, Learner cần ít lượt ôn hơn cho cùng độ nhớ.
- Trạng thái Card lưu theo mô hình FSRS (stability, difficulty, …) và lịch sử từng lượt ôn được giữ lại. Đổi thuật toán về sau cần chuyển đổi dữ liệu, nên quyết định này khó đảo ngược.
- Giữ lịch sử lượt ôn cho phép tối ưu tham số FSRS theo dữ liệu thật sau này.
- Từ 2026-12-30, bật fuzz của `ts-fsrs`: ngày ôn FSRS tính ra được xê dịch vài ngày, để các Card học cùng lúc và chấm giống nhau không dồn vào một ngày. Độ lệch sinh từ mã Card và số lượt ôn, nên số ngày trên nút luôn khớp ngày hẹn và hoàn tác rồi chấm lại không ra ngày khác. Các mức chờ cố định của lần ôn đầu không bị xê dịch.
